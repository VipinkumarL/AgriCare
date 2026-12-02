from pathlib import Path

from openpyxl import Workbook

from training.dataset_utils import (
    CLASS_NAMES,
    DatasetRecord,
    DatasetMappingError,
    class_counts,
    load_dataset_records,
    normalize_label,
    remove_exact_duplicate_conflicts,
)


def test_normalize_label_maps_known_class_aliases():
    assert normalize_label("Early Leaf Spot") == "early_leaf_spot"
    assert normalize_label("Nutrition deficiency") == "nutrition_deficiency"


def test_normalize_label_rejects_unknown_class():
    try:
        normalize_label("unknown disease")
    except ValueError as error:
        assert "Unsupported Groundnut class" in str(error)
    else:
        raise AssertionError("Unknown class must not be silently accepted")


def test_load_dataset_records_supports_headered_train_and_headerless_test(tmp_path):
    image_root = tmp_path / "images"
    image_root.mkdir()
    from PIL import Image
    Image.new("RGB", (16, 16), "green").save(image_root / "train001.jpg")
    Image.new("RGB", (16, 16), "brown").save(image_root / "test001.jpg")

    workbook = Workbook()
    train = workbook.active
    train.title = "Train"
    train.append(["S.No", "File Id", "Diseases Name", "Train/Test"])
    train.append([1, "train001.jpg", "healthy", "Train"])
    test = workbook.create_sheet("Test")
    test.append([1, "test001.jpg", "early leaf spot", "Test"])
    metadata = tmp_path / "Metadata.xlsx"
    workbook.save(metadata)

    records = load_dataset_records(image_root, metadata)
    assert len(records) == 2
    assert {(record.split, record.class_name) for record in records} == {
        ("train", "healthy"),
        ("test", "early_leaf_spot"),
    }


def test_duplicate_filter_excludes_cross_class_and_keeps_train_copy(tmp_path):
    a = tmp_path / "a.jpg"
    b = tmp_path / "b.jpg"
    c = tmp_path / "c.jpg"
    d = tmp_path / "d.jpg"
    a.write_bytes(b"same bytes")
    b.write_bytes(b"same bytes")
    c.write_bytes(b"conflicting bytes")
    d.write_bytes(b"conflicting bytes")
    records = [
        DatasetRecord(a, "healthy", "train", "a"),
        DatasetRecord(b, "healthy", "test", "b"),
        DatasetRecord(c, "rust", "train", "c"),
        DatasetRecord(d, "late_leaf_spot", "test", "d"),
    ]
    retained, stats = remove_exact_duplicate_conflicts(records)
    assert retained == [records[0]]
    assert stats["same_class_duplicate_files_excluded"] == 1
    assert stats["conflicting_duplicate_files_excluded"] == 2
    assert stats["unreadable_files_excluded"] == 0
    assert stats["same_class_duplicate_groups"][0]["sha256"]
    assert stats["conflicting_duplicate_groups"][0]["sha256"]


def test_class_counts_returns_all_six_classes():
    record = DatasetRecord(Path("leaf.jpg"), CLASS_NAMES[0], "train", "leaf")
    counts = class_counts([record])
    assert list(counts["train"]) == CLASS_NAMES
    assert counts["train"]["healthy"] == 1
    assert counts["test"]["healthy"] == 0


def test_unreadable_metadata_image_is_skipped_and_counted(tmp_path):
    from PIL import Image
    image_root = tmp_path / "images"
    image_root.mkdir()
    Image.new("RGB", (16, 16), "green").save(image_root / "valid_train.jpg")
    Image.new("RGB", (16, 16), "brown").save(image_root / "valid_test.jpg")
    (image_root / "broken.jpg").write_bytes(b"not a real JPEG")

    workbook = Workbook()
    train = workbook.active
    train.title = "Train"
    train.append(["S.No", "File Id", "Diseases Name", "Train/Test"])
    train.append([1, "valid_train.jpg", "healthy", "Train"])
    train.append([2, "broken.jpg", "rust", "Train"])
    test = workbook.create_sheet("Test")
    test.append([1, "valid_test.jpg", "early rust", "Test"])
    metadata = tmp_path / "Metadata.xlsx"
    workbook.save(metadata)

    diagnostics = {}
    records = load_dataset_records(image_root, metadata, diagnostics=diagnostics)
    assert len(records) == 2
    assert diagnostics["unreadable_images_excluded"] == 1
    assert diagnostics["corrupt_records"][0]["file_id"] == "broken.jpg"


def _write_split_workbook(path, train_records, test_records):
    workbook = Workbook()
    train = workbook.active
    train.title = "Train"
    train.append(["S.No", "File Id", "Diseases Name", "Train/Test"])
    for index, (file_id, class_name) in enumerate(train_records, start=1):
        train.append([index, file_id, class_name, "Train"])
    test = workbook.create_sheet("Test")
    for index, (file_id, class_name) in enumerate(test_records, start=1):
        test.append([index, file_id, class_name, "Test"])
    workbook.save(path)


def _write_leaf(path, color):
    from PIL import Image

    path.parent.mkdir(parents=True, exist_ok=True)
    Image.new("RGB", (16, 16), color).save(path, format="JPEG")


def test_duplicate_filenames_in_class_directories_match_published_class(tmp_path):
    image_root = tmp_path / "images"
    early_spot = image_root / "Groundnut_Leaf_dataset" / "train" / "early_leaf_spot_1" / "27.jpg"
    healthy = image_root / "Groundnut_Leaf_dataset" / "train" / "healthy_leaf_1" / "27.jpg"
    test_image = image_root / "Groundnut_Leaf_dataset" / "test" / "rust_1" / "test.jpg"
    _write_leaf(early_spot, "brown")
    _write_leaf(healthy, "green")
    _write_leaf(test_image, "red")
    metadata = tmp_path / "Metadata.xlsx"
    _write_split_workbook(
        metadata,
        [("27.jpg", "Early Leaf Spot"), ("27.jpg", "Healthy")],
        [("test.jpg", "Rust")],
    )

    diagnostics = {}
    records = load_dataset_records(image_root, metadata, diagnostics=diagnostics)

    assert {record.class_name: record.path for record in records if record.split == "train"} == {
        "early_leaf_spot": early_spot,
        "healthy": healthy,
    }
    disambiguated = diagnostics["disambiguated_records"]
    assert len(disambiguated) == 2
    assert all(len(item["candidates"]) == 2 for item in disambiguated)
    assert all("class" in item["matched_by"] for item in disambiguated)


def test_duplicate_filenames_match_published_train_test_assignment(tmp_path):
    image_root = tmp_path / "images"
    train_path = image_root / "Groundnut_Leaf_dataset" / "train" / "early_leaf_spot_1" / "dr_3_8007.jpg"
    test_path = image_root / "Groundnut_Leaf_dataset" / "test" / "early_leaf_spot_1" / "dr_3_8007.jpg"
    _write_leaf(train_path, "brown")
    _write_leaf(test_path, "green")
    metadata = tmp_path / "Metadata.xlsx"
    _write_split_workbook(
        metadata,
        [("dr_3_8007.jpg", "Early Leaf Spot")],
        [("dr_3_8007.jpg", "Early Leaf Spot")],
    )

    records = load_dataset_records(image_root, metadata)

    assert {(record.split, record.path) for record in records} == {
        ("train", train_path),
        ("test", test_path),
    }


def test_duplicate_filenames_use_both_class_and_split_constraints(tmp_path):
    image_root = tmp_path / "images"
    paths = {
        ("train", "early_leaf_spot"): image_root / "Groundnut_Leaf_dataset" / "train" / "early_leaf_spot_1" / "dr_2_1378.jpg",
        ("test", "rust"): image_root / "Groundnut_Leaf_dataset" / "test" / "rust_1" / "dr_2_1378.jpg",
    }
    _write_leaf(paths[("train", "early_leaf_spot")], "brown")
    _write_leaf(paths[("test", "rust")], "red")
    metadata = tmp_path / "Metadata.xlsx"
    _write_split_workbook(
        metadata,
        [("dr_2_1378.jpg", "Early Leaf Spot")],
        [("dr_2_1378.jpg", "Rust")],
    )

    records = load_dataset_records(image_root, metadata)

    assert {(record.split, record.class_name, record.path) for record in records} == {
        ("train", "early_leaf_spot", paths[("train", "early_leaf_spot")]),
        ("test", "rust", paths[("test", "rust")]),
    }


def test_dot_jpg_identifier_matches_verified_jpeg_file(tmp_path):
    image_root = tmp_path / "images"
    dot_jpg = image_root / "Groundnut_Leaf_dataset" / "train" / "early_rust_1" / ".jpg"
    test_image = image_root / "Groundnut_Leaf_dataset" / "test" / "rust_1" / "test.jpg"
    _write_leaf(dot_jpg, "orange")
    _write_leaf(test_image, "red")
    metadata = tmp_path / "Metadata.xlsx"
    _write_split_workbook(metadata, [(".jpg", "Early Rust")], [("test.jpg", "Rust")])

    records = load_dataset_records(image_root, metadata)

    assert len(records) == 2
    assert next(record for record in records if record.file_id == ".jpg").path == dot_jpg
    assert next(record for record in records if record.file_id == ".jpg").class_name == "early_rust"


def test_unresolved_duplicate_filename_is_reported_with_all_candidates(tmp_path):
    image_root = tmp_path / "images"
    first = image_root / "unknown_a" / "same.jpg"
    second = image_root / "unknown_b" / "same.jpg"
    _write_leaf(first, "brown")
    _write_leaf(second, "green")
    metadata = tmp_path / "Metadata.xlsx"
    _write_split_workbook(metadata, [("same.jpg", "Early Leaf Spot")], [])
    diagnostics = {}

    try:
        load_dataset_records(image_root, metadata, diagnostics=diagnostics)
    except DatasetMappingError as error:
        assert "1 ambiguous" in str(error)
    else:
        raise AssertionError("Unresolved duplicate filenames must not be randomly selected")

    assert {item["path"] for item in diagnostics["ambiguous_records"][0]["candidates"]} == {
        str(first.relative_to(image_root)),
        str(second.relative_to(image_root)),
    }
