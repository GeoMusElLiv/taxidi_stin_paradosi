"""Opaque song ids for the site's addresses, kept stable in the private ids.json."""
import json
import secrets
from pathlib import Path


def stable_ids(kodikoi: list[str], ids_path: Path) -> dict[str, str]:
    """Return {Kodikos: id}. A known Kodikos keeps its id; a new one gets 12 random URL-safe characters."""
    ids: dict[str, str] = json.loads(ids_path.read_text(encoding="utf-8")) if ids_path.exists() else {}
    used = set(ids.values())
    for kodikos in kodikoi:
        if kodikos in ids:
            continue
        new = secrets.token_urlsafe(9)
        while new in used or new.isdigit():
            new = secrets.token_urlsafe(9)
        ids[kodikos] = new
        used.add(new)
    ids_path.parent.mkdir(parents=True, exist_ok=True)
    partial = ids_path.with_name(ids_path.name + ".tmp")
    partial.write_text(json.dumps(ids, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    partial.replace(ids_path)  # a failed write never leaves a broken ids.json behind
    return ids
