"""Build a standalone HTML poster with the supplied assets embedded unchanged."""
from pathlib import Path
import base64

ROOT = Path(__file__).resolve().parent
ASSETS = {
    "LOGO": ("sjtu-seiee-blue.png", "image/png"),
    "ARCHITECTURE": ("scholarlink_architecture.png", "image/png"),
    "ABLATION": ("ablation_overview.svg", "image/svg+xml"),
    "QR": ("github_qr.png", "image/png"),
    "RRF_MATH": ("math/rrf.svg", "image/svg+xml"),
    "RANK_MATH": ("math/rank.svg", "image/svg+xml"),
    "PROFILE_MATH": ("math/profile.svg", "image/svg+xml"),
}

html = (ROOT / "poster_template.html").read_text(encoding="utf-8")
for token, (filename, mimetype) in ASSETS.items():
    payload = base64.b64encode((ROOT / "assets" / filename).read_bytes()).decode("ascii")
    html = html.replace("{{" + token + "}}", f"data:{mimetype};base64,{payload}")
assert "{{" not in html, "Unresolved asset placeholder"
(ROOT / "poster.html").write_text(html, encoding="utf-8")
print("Built standalone poster.html with all referenced image assets embedded.")
