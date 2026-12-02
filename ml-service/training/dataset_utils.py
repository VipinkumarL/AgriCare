"""Utilities for the Mendeley Groundnut image dataset.

The workbook contains a Train sheet with headers and a headerless Test sheet.
No original-photo/group ID is published, so augmented-image group leakage cannot
be ruled out. Exact byte duplicates are filtered before training/evaluation.
"""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
import hashlib
from pathlib import Path
import re
from typing import Any, Iterable

from openpyxl import load_workbook

CLASS_NAMES = [
    "healthy",
    "early_leaf_spot",
    "late_leaf_spot",
    "nutrition_deficiency",
    "rust",
    "early_rust",
]

LABEL_ALIASES = {
    "healthy": "healthy",
    "healthy_leaf": "healthy",
    "early_leaf_spot": "early_leaf_spot",
    "early_leafspot": "early_leaf_spot",
    "late_leaf_spot": "late_leaf_spot",
    "late_leafspot": "late_leaf_spot",
    "nutrition_deficiency": "nutrition_deficiency",
    "nutrient_deficiency": "nutrition_deficiency",
    "rust": "rust",
    "early_rust": "early_rust",
}
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}


@dataclass(frozen=True)
class DatasetRecord:
    path: Path
    class_name: str
    split: str
    file_id: str

    @property
    def label(self) -> int:
        return CLASS_NAMES.index(self.class_name)


def normalize_label(value: object) -> str:
    text = str(value or "").strip().casefold()
    text = re.sub(r"[^a-z0-9]+", "_", text).strip("_")
    if text not in LABEL_ALIASES:
        raise ValueError(f"Unsupported Groundnut class label: {value!r}")
    return LABEL_ALIASES[text]


def _normalise_id(value: object) -> str:
    text = str(value or "").strip().replace("\\", "/").casefold()
    text = text.split("?")[0].split("#")[0].strip(" /")
    basename = text.rsplit("/", 1)[-1]
    if basename == ".jpg":
        return basename
    path = Path(basename)
    stem = path.stem if path.suffix else basename
    return re.sub(r"\s+", " ", stem).strip()


def _image_index(dataset_root: Path) -> tuple[dict[str, list[Path]], dict[str, list[Path]]]:
    by_name: dict[str, list[Path]] = defaultdict(list)
    by_stem: dict[str, list[Path]] = defaultdict(list)
    for path in dataset_root.rglob("*"):
        if not path.is_file() or (
            path.suffix.lower() not in IMAGE_EXTENSIONS and path.name.casefold() != ".jpg"
        ):
            continue
        by_name[path.name.casefold()].append(path)
        stem = _normalise_id(path.name)
        if stem:
            by_stem[stem].append(path)
    return by_name, by_stem


def _header_index(header: Iterable[object], candidates: set[str], fallback: int) -> int:
    normalized = [re.sub(r"[^a-z0-9]+", "", str(value or "").casefold()) for value in header]
    for index, value in enumerate(normalized):
        if value in candidates:
            return index
    return fallback


def _records_from_sheet(
    rows,
    split: str,
    has_header: bool,
    invalid_records: list[dict[str, Any]] | None = None,
) -> list[tuple[str, str, str]]:
    values = list(rows)
    if not values:
        return []
    if has_header:
        header = list(values[0])
        start = 1
        file_index = _header_index(
            header,
            {"fileid", "filename", "file", "imageid", "imagename", "imagefile"},
            1,
        )
        class_index = _header_index(
            header,
            {"diseasesname", "diseasename", "disease", "class", "label", "category"},
            2,
        )
    else:
        first = [str(v or "").strip().casefold() for v in values[0]]
        looks_like_header = any("file" in v or "disease" in v or v == "label" for v in first)
        start = 1 if looks_like_header else 0
        file_index, class_index = 1, 2
    result: list[tuple[str, str, str]] = []
    for row_number, row in enumerate(values[start:], start=start + 1):
        row = list(row)
        if not any(value is not None and str(value).strip() for value in row):
            continue
        if len(row) <= max(file_index, class_index):
            if invalid_records is not None:
                invalid_records.append({
                    "sheet": split,
                    "row": row_number,
                    "record": row,
                    "reason": "Metadata row does not contain both file ID and class label.",
                })
            continue
        file_id = str(row[file_index] or "").strip()
        label_value = row[class_index]
        if not file_id or not str(label_value or "").strip():
            if invalid_records is not None:
                invalid_records.append({
                    "sheet": split,
                    "row": row_number,
                    "file_id": file_id or None,
                    "class_label": str(label_value or "").strip() or None,
                    "reason": "Metadata row is missing its file ID or class label.",
                })
            continue
        try:
            class_name = normalize_label(label_value)
        except ValueError as error:
            if invalid_records is not None:
                invalid_records.append({
                    "sheet": split,
                    "row": row_number,
                    "file_id": file_id,
                    "class_label": str(label_value),
                    "reason": str(error),
                })
            continue
        result.append((file_id, class_name, split))
    return result


def normalize_path_split(path: Path, root: Path) -> str | None:
    try:
        parts = [part.casefold() for part in path.relative_to(root).parts]
    except ValueError:
        return None
    split_parts = [part for part in parts if part in {"train", "test"}]
    return split_parts[-1] if split_parts else None


def normalize_path_class(path: Path, root: Path) -> str | None:
    try:
        parts = [re.sub(r"[^a-z0-9]+", "_", part.casefold()).strip("_") for part in path.relative_to(root).parts]
    except ValueError:
        return None
    for part in parts:
        candidates = [part, re.sub(r"_\d+$", "", part)]
        for candidate in candidates:
            if candidate in LABEL_ALIASES:
                return LABEL_ALIASES[candidate]
    return None


class DatasetMappingError(ValueError):
    """Raised when metadata records cannot be uniquely matched to dataset images."""


def load_dataset_records(
    dataset_root: Path, metadata_path: Path, diagnostics: dict[str, Any] | None = None
) -> list[DatasetRecord]:
    """Match workbook records by filename, then disambiguate by published split/class."""
    dataset_root = Path(dataset_root)
    metadata_path = Path(metadata_path)
    if not dataset_root.is_dir():
        raise FileNotFoundError(f"Dataset image folder not found: {dataset_root}")
    if not metadata_path.is_file():
        raise FileNotFoundError(f"Metadata workbook not found: {metadata_path}")

    workbook = load_workbook(metadata_path, read_only=True, data_only=True)
    sheet_by_lower = {sheet.title.casefold(): sheet for sheet in workbook.worksheets}
    if "train" not in sheet_by_lower or "test" not in sheet_by_lower:
        workbook.close()
        raise ValueError("Metadata.xlsx must contain Train and Test worksheets.")

    train_rows = list(sheet_by_lower["train"].iter_rows(values_only=True))
    test_rows = list(sheet_by_lower["test"].iter_rows(values_only=True))
    workbook.close()
    invalid_metadata: list[dict[str, Any]] = []
    pairs = _records_from_sheet(
        train_rows, "train", has_header=True, invalid_records=invalid_metadata
    )
    pairs.extend(
        _records_from_sheet(
            test_rows, "test", has_header=False, invalid_records=invalid_metadata
        )
    )
    if not pairs:
        raise ValueError("No usable image rows were found in Metadata.xlsx.")

    by_name, by_stem = _image_index(dataset_root)
    records: list[DatasetRecord] = []
    missing: list[dict[str, Any]] = []
    ambiguous: list[dict[str, Any]] = []
    disambiguated: list[dict[str, Any]] = []
    path_conflicts: list[dict[str, Any]] = []
    corrupt: list[dict[str, Any]] = []
    for file_id, class_name, split in pairs:
        filename = file_id.replace("\\", "/").rsplit("/", 1)[-1].casefold()
        candidates = list(by_name.get(filename, []))
        if not candidates:
            stem = _normalise_id(file_id)
            candidates = list(by_stem.get(stem, [])) if stem else []
        candidates = sorted(set(candidates), key=lambda path: str(path).casefold())
        if not candidates:
            missing.append({
                "file_id": file_id,
                "class_name": class_name,
                "split": split,
                "reason": "No image filename or stem match exists.",
            })
            continue

        compatible = [
            candidate for candidate in candidates
            if normalize_path_split(candidate, dataset_root) in {None, split}
            and normalize_path_class(candidate, dataset_root) in {None, class_name}
        ]
        if candidates and not compatible:
            path_conflicts.append({
                "file_id": file_id,
                "class_name": class_name,
                "split": split,
                "candidates": [
                    {
                        "path": str(candidate.relative_to(dataset_root)),
                        "class_name": normalize_path_class(candidate, dataset_root),
                        "split": normalize_path_split(candidate, dataset_root),
                    }
                    for candidate in candidates
                ],
                "reason": "All filename matches conflict with the published class or split.",
            })
            continue
        if len(compatible) > 1:
            ambiguous.append({
                "file_id": file_id,
                "class_name": class_name,
                "split": split,
                "candidates": [
                    {
                        "path": str(candidate.relative_to(dataset_root)),
                        "class_name": normalize_path_class(candidate, dataset_root),
                        "split": normalize_path_split(candidate, dataset_root),
                    }
                    for candidate in compatible
                ],
                "reason": "Multiple candidates remain after class and split matching.",
            })
            continue
        candidate = compatible[0]
        if len(candidates) > 1:
            matched_by = []
            if normalize_path_class(candidate, dataset_root) == class_name:
                matched_by.append("class")
            if normalize_path_split(candidate, dataset_root) == split:
                matched_by.append("split")
            disambiguated.append({
                "file_id": file_id,
                "class_name": class_name,
                "split": split,
                "candidates": [
                    {
                        "path": str(item.relative_to(dataset_root)),
                        "class_name": normalize_path_class(item, dataset_root),
                        "split": normalize_path_split(item, dataset_root),
                    }
                    for item in candidates
                ],
                "selected_path": str(candidate.relative_to(dataset_root)),
                "matched_by": matched_by,
            })
        try:
            from PIL import Image, UnidentifiedImageError
            with Image.open(candidate) as image:
                if image.format not in {"JPEG", "PNG"}:
                    corrupt.append({
                        "file_id": file_id,
                        "path": str(candidate.relative_to(dataset_root)),
                        "class_name": class_name,
                        "split": split,
                        "reason": f"Unsupported decoded image format: {image.format}.",
                    })
                    continue
                image.verify()
        except (OSError, UnidentifiedImageError):
            corrupt.append({
                "file_id": file_id,
                "path": str(candidate.relative_to(dataset_root)),
                "class_name": class_name,
                "split": split,
                "reason": "Image failed Pillow decoding or verification.",
            })
            continue
        records.append(DatasetRecord(candidate, class_name, split, file_id))

    if diagnostics is not None:
        diagnostics.update({
            "metadata_record_count": len(pairs),
            "mapped_record_count": len(records),
            "invalid_metadata_records": invalid_metadata,
            "missing_records": missing,
            "ambiguous_records": ambiguous,
            "disambiguated_records": disambiguated,
            "path_conflicts": path_conflicts,
            "corrupt_records": corrupt,
            "unreadable_images_excluded": len(corrupt),
            "counts_before_duplicate_filter": class_counts(records),
        })
    if missing or ambiguous or path_conflicts or invalid_metadata:
        details = (
            f"{len(missing)} missing, {len(ambiguous)} ambiguous, "
            f"{len(path_conflicts)} class/split conflicts, "
            f"{len(invalid_metadata)} invalid metadata rows."
        )
        raise DatasetMappingError(
            f"Could not map every metadata record uniquely: {details}"
        )
    if not any(record.split == "train" for record in records):
        raise ValueError("No training images were mapped from Metadata.xlsx.")
    if not any(record.split == "test" for record in records):
        raise ValueError("No test images were mapped from Metadata.xlsx.")
    return records


def remove_exact_duplicate_conflicts(
    records: Iterable[DatasetRecord],
) -> tuple[list[DatasetRecord], dict[str, Any]]:
    """Remove conflicting duplicate bytes and keep one same-label copy.

    If an exact duplicate appears in both published partitions, keep its training
    copy and exclude the test copy to prevent direct train/test duplication.
    """
    groups: dict[str, list[DatasetRecord]] = defaultdict(list)
    unreadable: list[dict[str, str]] = []
    for record in records:
        try:
            digest = hashlib.sha256(record.path.read_bytes()).hexdigest()
        except OSError:
            unreadable.append({
                "path": str(record.path),
                "file_id": record.file_id,
                "class_name": record.class_name,
                "split": record.split,
            })
            continue
        groups[digest].append(record)

    retained: list[DatasetRecord] = []
    conflicting: list[dict[str, Any]] = []
    duplicates: list[dict[str, Any]] = []
    for digest, group in groups.items():
        labels = {record.class_name for record in group}
        if len(labels) > 1:
            conflicting.append({
                "sha256": digest,
                "records": [
                    {
                        "path": str(record.path),
                        "file_id": record.file_id,
                        "class_name": record.class_name,
                        "split": record.split,
                    }
                    for record in group
                ],
            })
            continue
        chosen = sorted(group, key=lambda item: (item.split != "train", str(item.path).casefold()))[0]
        retained.append(chosen)
        if len(group) > 1:
            duplicates.append({
                "sha256": digest,
                "retained": {
                    "path": str(chosen.path),
                    "file_id": chosen.file_id,
                    "class_name": chosen.class_name,
                    "split": chosen.split,
                },
                "excluded": [
                    {
                        "path": str(record.path),
                        "file_id": record.file_id,
                        "class_name": record.class_name,
                        "split": record.split,
                    }
                    for record in group if record != chosen
                ],
            })

    retained.sort(key=lambda record: (record.split, record.class_name, str(record.path).casefold()))
    return retained, {
        "exact_duplicate_groups": len(duplicates) + len(conflicting),
        "conflicting_duplicate_files_excluded": sum(
            len(group["records"]) for group in conflicting
        ),
        "conflicting_duplicate_groups": conflicting,
        "same_class_duplicate_files_excluded": sum(
            len(group["excluded"]) for group in duplicates
        ),
        "same_class_duplicate_groups": duplicates,
        "unreadable_files_excluded": len(unreadable),
        "unreadable_files": unreadable,
    }


def class_counts(records: Iterable[DatasetRecord]) -> dict[str, dict[str, int]]:
    counts = {split: {name: 0 for name in CLASS_NAMES} for split in ("train", "test")}
    for record in records:
        counts[record.split][record.class_name] += 1
    return counts
