"""Train a Groundnut leaf-condition classifier using MobileNetV2."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import random
import sys

import numpy as np

from dataset_utils import CLASS_NAMES, class_counts, load_dataset_records, remove_exact_duplicate_conflicts

MODEL_VERSION = "groundnut-mobilenetv2-v1"
IMAGE_SIZE = 224


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-root", type=Path, required=True, help="Extracted image folder")
    parser.add_argument("--metadata", type=Path, required=True, help="Mendeley Metadata.xlsx")
    parser.add_argument("--models-dir", type=Path, default=Path("models"))
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--validation-fraction", type=float, default=0.15)
    parser.add_argument("--seed", type=int, default=42)
    return parser


def stratified_train_validation(records, fraction: float, seed: int):
    rng = random.Random(seed)
    train_records = [record for record in records if record.split == "train"]
    fit_records, validation_records = [], []
    for class_name in CLASS_NAMES:
        class_records = [record for record in train_records if record.class_name == class_name]
        rng.shuffle(class_records)
        if len(class_records) < 2:
            raise ValueError(
                f"Class {class_name!r} needs at least two training images to create a validation split."
            )
        validation_count = max(1, round(len(class_records) * fraction))
        validation_records.extend(class_records[:validation_count])
        fit_records.extend(class_records[validation_count:])
    rng.shuffle(fit_records)
    rng.shuffle(validation_records)
    return fit_records, validation_records


def make_tf_dataset(tf, records, batch_size: int, training: bool, seed: int):
    paths = np.asarray([str(record.path) for record in records], dtype=str)
    labels = np.asarray([record.label for record in records], dtype=np.int32)
    dataset = tf.data.Dataset.from_tensor_slices((paths, labels))

    def load_image(path, label):
        contents = tf.io.read_file(path)
        image = tf.io.decode_image(contents, channels=3, expand_animations=False)
        image.set_shape((None, None, 3))
        image = tf.image.resize(image, (IMAGE_SIZE, IMAGE_SIZE))
        image = tf.keras.applications.mobilenet_v2.preprocess_input(image)
        return image, label

    if training:
        dataset = dataset.shuffle(len(records), seed=seed, reshuffle_each_iteration=True)
    dataset = dataset.map(load_image, num_parallel_calls=tf.data.AUTOTUNE)
    dataset = dataset.batch(batch_size).prefetch(tf.data.AUTOTUNE)
    return dataset


def build_model(tf, class_count: int):
    inputs = tf.keras.Input(shape=(IMAGE_SIZE, IMAGE_SIZE, 3), name="leaf_image")
    augmentation = tf.keras.Sequential(
        [
            tf.keras.layers.RandomFlip("horizontal_and_vertical"),
            tf.keras.layers.RandomRotation(0.06),
        ],
        name="light_augmentation",
    )
    x = augmentation(inputs)
    base = tf.keras.applications.MobileNetV2(
        input_shape=(IMAGE_SIZE, IMAGE_SIZE, 3),
        include_top=False,
        weights="imagenet",
    )
    base.trainable = False
    x = base(x, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.25)(x)
    outputs = tf.keras.layers.Dense(class_count, activation="softmax", name="class_probabilities")(x)
    model = tf.keras.Model(inputs, outputs, name="agricare_groundnut_mobilenetv2")
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model


def main() -> None:
    args = build_parser().parse_args()
    if args.epochs < 1 or args.batch_size < 1:
        raise SystemExit("--epochs and --batch-size must be positive integers.")
    if not 0.05 <= args.validation_fraction <= 0.4:
        raise SystemExit("--validation-fraction must be between 0.05 and 0.4.")

    random.seed(args.seed)
    np.random.seed(args.seed)
    try:
        import tensorflow as tf
    except ImportError as error:
        raise SystemExit(
            "TensorFlow is not installed. Use Python 3.13 and install requirements-ml.txt."
        ) from error

    mapping_diagnostics: dict[str, int] = {}
    mapped = load_dataset_records(args.dataset_root, args.metadata, diagnostics=mapping_diagnostics)
    cleaned, excluded = remove_exact_duplicate_conflicts(mapped)
    fit_records, validation_records = stratified_train_validation(
        cleaned, args.validation_fraction, args.seed
    )
    test_records = [record for record in cleaned if record.split == "test"]
    if not test_records:
        raise SystemExit("No held-out Test images remain after duplicate filtering.")

    train_ds = make_tf_dataset(tf, fit_records, args.batch_size, True, args.seed)
    validation_ds = make_tf_dataset(tf, validation_records, args.batch_size, False, args.seed)
    model = build_model(tf, len(CLASS_NAMES))
    args.models_dir.mkdir(parents=True, exist_ok=True)
    model_path = args.models_dir / "groundnut_mobilenetv2.keras"
    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy", patience=4, restore_best_weights=True
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.3, patience=2, min_lr=1e-6
        ),
    ]
    history = model.fit(
        train_ds,
        validation_data=validation_ds,
        epochs=args.epochs,
        callbacks=callbacks,
        verbose=1,
    )
    model.save(model_path)

    config = {
        "model_version": MODEL_VERSION,
        "architecture": "MobileNetV2 with ImageNet weights and frozen feature extractor",
        "image_size": IMAGE_SIZE,
        "class_names": CLASS_NAMES,
        "dataset": "Mendeley Data 22p2vcbxfk version 3",
        "published_split_policy": "Use the workbook Train sheet for fitting/validation and the published Test sheet only for evaluation.",
        "counts_before_filter": class_counts(mapped),
        "counts_after_filter": class_counts(cleaned),
        "fit_images": len(fit_records),
        "validation_images": len(validation_records),
        "published_test_images": len(test_records),
        "excluded_exact_duplicates": excluded,
        "unreadable_metadata_images_excluded": mapping_diagnostics.get("unreadable_images_excluded", 0),
        "epochs_requested": args.epochs,
        "epochs_completed": len(history.history.get("loss", [])),
        "batch_size": args.batch_size,
        "seed": args.seed,
        "validation_fraction_of_train_partition": args.validation_fraction,
        "limitations": [
            "The workbook does not provide source-photo/group IDs.",
            "Augmented sibling images may cross the published Train/Test partitions; independent field accuracy cannot be claimed.",
            "A Groundnut leaf image alone cannot confirm a diagnosis or determine a pesticide application.",
        ],
    }
    (args.models_dir / "class_names.json").write_text(
        json.dumps(CLASS_NAMES, indent=2), encoding="utf-8"
    )
    (args.models_dir / "training_config.json").write_text(
        json.dumps(config, indent=2), encoding="utf-8"
    )
    print(f"Saved trained model: {model_path.resolve()}")
    print("Run training/evaluate_groundnut.py against the published Test split next.")


if __name__ == "__main__":
    main()
