"""Issues found while reading the private data, and the report the team reads in Excel."""
import csv
from dataclasses import dataclass
from pathlib import Path
from typing import Literal


@dataclass(frozen=True)
class Issue:
    level: Literal["error", "warning"]
    ref: str
    column: str
    message: str


def has_errors(issues: list[Issue]) -> bool:
    return any(issue.level == "error" for issue in issues)


def write_report(issues: list[Issue], path: Path) -> None:
    """Write the issues as CSV in UTF-8 with BOM, so that Excel shows the Greek text."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(["level", "ref", "column", "message"])
        for issue in issues:
            writer.writerow([issue.level, issue.ref, issue.column, issue.message])
