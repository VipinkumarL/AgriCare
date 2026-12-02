"""Evaluate the saved Groundnut model on the dataset's published Test split."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

from dataset_utils import CLASS_NAMES, load_dataset_records, remove_exact_duplicate_conflicts
from train_groundnut import IMAGE_SIZE, make_tf_dataset


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-root", type=Path, required=True)
    parser.add_argument("--metadata", type=Path, required=True)
    parser.add_argument("--models-dir", type=Path, default=Path("models"))
    parser.add_argument("--batch-size", type=int, default=24)
    parser.add_argument("--output", type=Path, default=Path("reports/groundnut_evaluation.json"))
    return parser


def _metrics(y_true: np.ndarray, y_pred: np.ndarray):
    matrix = np.zeros((len(CLASS_NAMES), len(CLASS_NAMES)), dtype=int)
    for actual, predicted in zip(y_true, y_pred):
        matrix[int(actual), int(predicted)] += 1
    per_class = {}
    precisions, recalls, f1s = [], [], []
    for index, class_name in enumerate(CLASS_NAMES):
        tp = int(matrix[index, index])
        fp = int(matrix[:, index].sum() - tp)
        fn = int(matrix[index, :].sum() - tp)
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        per_class[class_name] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "support": int(matrix[index, :].sum()),
        }
        precisions.append(precision)
        recalls.append(recall)
        f1s.append(f1)
    accuracy = float(np.trace(matrix) / matrix.sum()) if matrix.sum() else 0.0
    return {
        "accuracy": round(accuracy, 4),
        "macro_precision": round(float(np.mean(precisions)), 4),
        "macro_recall": round(float(np.mean(recalls)), 4),
        "macro_f1_score": round(float(np.mean(f1s)), 4),
        "per_class": per_class,
        "confusion_matrix": matrix.tolist(),
    }


def main() -> None:
    args = build_parser().parse_args()
    try:
        import tensorflow as tf
    except ImportError as error:
        raise SystemExit("TensorFlow is not installed. Install requirements-ml.txt first.") from error

    model_path = args.models_dir / "groundnut_mobilenetv2.keras"
    labels_path = args.models_dir / "class_names.json"
    config_path = args.models_dir / "training_config.json"
    if not model_path.is_file() or not labels_path.is_file() or not config_path.is_file():
        raise FileNotFoundError(
            "A trained model, models/class_names.json, and models/training_config.json are required."
        )
    saved_classes = json.loads(labels_path.read_text(encoding="utf-8"))
    if saved_classes != CLASS_NAMES:
        raise ValueError(f"Saved class order does not match the required order: {saved_classes}")
    training_config = json.loads(config_path.read_text(encoding="utf-8"))
    model_version = training_config.get("model_version")
    if not isinstance(model_version, str) or not model_version.strip():
        raise ValueError("Training configuration has no valid model_version.")

    records = load_dataset_records(args.dataset_root, args.metadata)
    cleaned, excluded = remove_exact_duplicate_conflicts(records)
    test_records = [record for record in cleaned if record.split == "test"]
    if not test_records:
        raise ValueError("No published Test images remain after duplicate filtering.")

    model = tf.keras.models.load_model(model_path)
    test_ds = make_tf_dataset(tf, test_records, args.batch_size, False, seed=42)
    loss, accuracy = model.evaluate(test_ds, verbose=1)
    probabilities = model.predict(test_ds, verbose=1)
    y_true = np.asarray([record.label for record in test_records], dtype=np.int32)
    y_pred = np.argmax(probabilities, axis=1)
    report = {
        "model_version": model_version,
        "dataset": "Mendeley Data 22p2vcbxfk version 3",
        "evaluation_partition": "Published Test sheet after exact-duplicate filtering",
        "test_images": len(test_records),
        "loss": round(float(loss), 6),
        "accuracy_reported_by_keras": round(float(accuracy), 6),
        **_metrics(y_true, y_pred),
        "excluded_exact_duplicates": excluded,
        "interpretation_limitations": [
            "No original-photo/group ID is present in the workbook, so augmented sibling-image overlap cannot be ruled out.",
            "These metrics are not independent field-performance estimates and should not be presented as such.",
            "Results are limited to the six Groundnut dataset classes and do not constitute a confirmed diagnosis.",
        ],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
