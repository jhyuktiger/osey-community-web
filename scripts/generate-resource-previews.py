#!/usr/bin/env python3
"""Render archived PDF covers into the local private archive.

Requires system Poppler (pdfinfo/pdftoppm) and Pillow with WebP support.
Run with the Codex bundled Python if the system Python has no Pillow.
"""

from hashlib import sha256
from pathlib import Path
import json
import re
import shutil
import subprocess
import tempfile

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "private-reports" / "source-archive" / "2026-11-12"
ARCHIVED_SOURCES = (
    ("odyssey-v5", "odyssey-v5.pdf", (960, 540),
     "066279b84102c8a54f03a60a18e3de86bd64a2cb8725f65a6a7c205847c9a7a2"),
    ("account-guide", "account-guide.pdf", (680, 880),
     "d3343e65d364aeecb6a040961d888dfcfa5f9cebca9131af3f46fdc3a1c5f5c3"),
    ("headquarters-qa", "odyssey-headquarters-qa-2026-10.pdf", (679, 960),
     "f9dd88a4a356dd38359b38412d8ae7d7b66691a45167c22f9eac0071627b3df2"),
)


def digest(path: Path) -> str:
    return sha256(path.read_bytes()).hexdigest()


def main() -> None:
    for tool in ("pdfinfo", "pdftoppm"):
        if not shutil.which(tool):
            raise RuntimeError(f"Required Poppler tool is unavailable: {tool}")
    output = ARCHIVE / "previews-regenerated"
    output.mkdir(parents=True, exist_ok=True)
    manifest = []
    with tempfile.TemporaryDirectory(prefix="odyssey-resource-previews-") as temporary:
        for resource_id, filename, dimensions, expected_hash in ARCHIVED_SOURCES:
            source = ARCHIVE / "sources" / filename
            original_hash = digest(source)
            if original_hash != expected_hash:
                raise ValueError(f"Input does not match the archived source: {filename}")
            info = subprocess.check_output(
                ["pdfinfo", "-f", "1", "-l", "1", str(source)], text=True
            )
            page_count = int(re.search(r"^Pages:\s+(\d+)", info, re.MULTILINE).group(1))
            page_size = re.search(
                r"^Page\s+1 size:\s+([\d.]+) x ([\d.]+) pts", info, re.MULTILINE
            )
            size_points = [float(value) for value in page_size.groups()]
            # Raster dimensions round to whole pixels, including the A4 cover.
            if abs(dimensions[0] / dimensions[1] - size_points[0] / size_points[1]) > max(0.0001, 1 / dimensions[1]):
                raise ValueError(f"Cover dimensions must preserve the PDF ratio: {filename}")
            prefix = Path(temporary) / resource_id
            subprocess.run(
                ["pdftoppm", "-f", "1", "-l", "1", "-singlefile", "-png",
                 "-scale-to-x", str(dimensions[0]), "-scale-to-y", str(dimensions[1]),
                 str(source), str(prefix)], check=True
            )
            preview = output / f"{source.stem}-cover.webp"
            with Image.open(prefix.with_suffix(".png")) as image:
                image.convert("RGB").save(preview, "WEBP", quality=88, method=6)
            with Image.open(preview) as image:
                width, height = image.size
                if (width, height) != dimensions:
                    raise ValueError(f"Unexpected preview size: {preview}")
            if digest(source) != original_hash:
                raise RuntimeError(f"Source changed while rendering: {filename}")
            manifest.append({
                "id": resource_id,
                "source": {
                    "href": f"sources/{filename}",
                    "sha256": original_hash,
                    "bytes": source.stat().st_size,
                    "pageCount": page_count,
                    "firstPageSizePoints": size_points,
                },
                "preview": {
                    "src": f"previews-regenerated/{preview.name}",
                    "page": 1,
                    "width": width,
                    "height": height,
                    "bytes": preview.stat().st_size,
                    "sha256": digest(preview),
                },
            })
    metadata = ARCHIVE / "resource-previews-regenerated.json"
    metadata.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    for entry in manifest:
        print(f"{entry['preview']['src']}: {entry['preview']['width']}x{entry['preview']['height']}, "
              f"{entry['preview']['bytes']} bytes, source SHA-256 {entry['source']['sha256']}")


if __name__ == "__main__":
    main()
