"""Audit the Groundnut dataset and publish split/class counts."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from dataset_utils import (
    CLASS_NAMES,
    DatasetMappingError,
    class_counts,
    load_dataset_records,
    remove_exact_duplicate_conflicts,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-root", type=Path, required=True, help="Folder containing extracted JPG/PNG images")
    parser.add_argument("--metadata", type=Path, required=True, help="Path to Mendeley Metadata.xlsx")
    parser.add_argument("--output", type=Path, default=Path("dataset_summary.json"))
    return parser


def main() -> None:
    args = build_parser().parse_args()
    mapping_diagnostics: dict = {}
    mapping_error = None
    try:
        mapped = load_dataset_records(
            args.dataset_root, args.metadata, diagnostics=mapping_diagnostics
        )
    except DatasetMappingError as error:
        mapped = []
        mapping_error = str(error)

    if mapped:
        cleaned, excluded = remove_exact_duplicate_conflicts(mapped)
    else:
        cleaned = []
        excluded = {
            "exact_duplicate_groups": 0,
            "conflicting_duplicate_files_excluded": 0,
            "conflicting_duplicate_groups": [],
            "same_class_duplicate_files_excluded": 0,
            "same_class_duplicate_groups": [],
            "unreadable_files_excluded": 0,
            "unreadable_files": [],
        }
    summary = {
        "dataset": "Mendeley Data 22p2vcbxfk version 3",
        "supported_crop": "groundnut",
        "class_names": CLASS_NAMES,
        "audit_status": "failed" if mapping_error else "completed",
        "mapping_error": mapping_error,
        "metadata_record_count": mapping_diagnostics.get("metadata_record_count", 0),
        "mapped_image_count": mapping_diagnostics.get("mapped_record_count", len(mapped)),
        "retained_image_count": len(cleaned),
        "counts_before_duplicate_filter": mapping_diagnostics.get(
            "counts_before_duplicate_filter", class_counts(mapped)
        ),
        "excluded": {**mapping_diagnostics, **excluded},
        "mapping_issues": {
            "invalid_metadata_records": mapping_diagnostics.get("invalid_metadata_records", []),
            "missing_records": mapping_diagnostics.get("missing_records", []),
            "ambiguous_records": mapping_diagnostics.get("ambiguous_records", []),
            "disambiguated_records": mapping_diagnostics.get("disambiguated_records", []),
            "path_conflicts": mapping_diagnostics.get("path_conflicts", []),
            "corrupt_records": mapping_diagnostics.get("corrupt_records", []),
        },
        "counts_after_duplicate_filter": class_counts(cleaned),
        "limitations": [
            "The metadata does not publish original-photo/group IDs.",
            "Augmented sibling images may be present across published Train and Test partitions; this cannot be audited from the available metadata.",
            "The held-out metrics must not be described as independent field performance.",
            "nutrition_deficiency is a non-pest condition and must not trigger pesticide advice.",
        ],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    if mapping_error:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
