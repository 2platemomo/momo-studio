"""Create a local inventory from an already verified, materialized model snapshot."""
import argparse
import hashlib
import json
from pathlib import Path
from server.qwen.provider import REVISIONS

parser = argparse.ArgumentParser()
for mode in REVISIONS:
    parser.add_argument("--" + mode, type=Path)
parser.add_argument("--output", required=True, type=Path)
args = parser.parse_args()
manifest = {}
for mode, (name, revision) in REVISIONS.items():
    directory = getattr(args, mode)
    if not directory:
        continue
    root = directory.resolve(strict=True)
    output = args.output.resolve()
    if output == root or output.is_relative_to(root):
        raise ValueError("Manifest must be outside model directory")
    files = {}
    for path in root.rglob("*"):
        if path.is_symlink():
            raise ValueError("Materialize and verify snapshot files first")
        if not path.is_file():
            continue
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        files[path.relative_to(root).as_posix()] = digest.hexdigest()
    if not files:
        raise ValueError("Empty model directory")
    manifest[mode] = {"name": name, "revision": revision, "path": str(root), "files": files}
if not manifest:
    raise ValueError("Supply at least one local model directory")
args.output.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
