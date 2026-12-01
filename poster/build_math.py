"""Compile editable LaTeX equations to self-contained vector SVGs (TeX Live)."""
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
for source in sorted((ROOT / "assets" / "math").glob("*.tex")):
    with tempfile.TemporaryDirectory(prefix="scholarlink-math-") as temporary:
        work = Path(temporary)
        (work / source.name).write_bytes(source.read_bytes())
        subprocess.run(
            ["latex", "-interaction=nonstopmode", "-halt-on-error", source.name],
            cwd=work, check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        )
        subprocess.run(
            ["dvisvgm", "--no-fonts", "--exact", "--bbox=min",
             "--output=" + source.stem + ".svg", source.stem + ".dvi"],
            cwd=work, check=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        )
        source.with_suffix(".svg").write_bytes((work / (source.stem + ".svg")).read_bytes())
    print("Rendered", source.name, "as vector SVG")
