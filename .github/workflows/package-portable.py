#!/usr/bin/env python3
"""Package the Windows executable without touching any user data."""
import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


def package(executable: Path, readme: Path, output: Path) -> None:
    if not executable.is_file() or executable.stat().st_size == 0:
        raise ValueError(f"Missing or empty executable: {executable}")
    if not readme.is_file():
        raise ValueError(f"Missing portable README: {readme}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
        archive.write(executable, "lazy-poe2.exe")
        archive.write(readme, "README.txt")
        archive.writestr("portable.txt", "")
    with ZipFile(output) as archive:
        if set(archive.namelist()) != {"lazy-poe2.exe", "README.txt", "portable.txt"}:
            raise ValueError("Unexpected ZIP contents")
        if archive.testzip() is not None:
            raise ValueError("ZIP integrity check failed")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("executable", type=Path)
    parser.add_argument("readme", type=Path)
    parser.add_argument("output_dir", type=Path)
    parser.add_argument("--config", type=Path, default=Path("src-tauri/tauri.conf.json"))
    args = parser.parse_args()
    version = json.loads(args.config.read_text(encoding="utf-8"))["version"]
    if not isinstance(version, str) or not version or any(c not in "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-" for c in version):
        raise ValueError("Invalid application version")
    output = args.output_dir / f"LazyPoe2.DE_{version}_x64-portable.zip"
    package(args.executable, args.readme, output)
    print(output)


if __name__ == "__main__":
    main()
