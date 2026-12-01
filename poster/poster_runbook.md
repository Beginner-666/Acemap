# Build, edit and print

## Deliverables

- `poster_final.pdf`: one-page A0 landscape printable poster.
- `poster.html`: standalone HTML with all images embedded; opens offline.
- `poster_preview.png`: overview image.
- `poster_template.html`: editable layout and copy.
- `assets/`: original logo, architecture, GitHub QR, and vector ablation figure.
- `assets/math/`: editable LaTeX equations and their generated vector SVGs.
- `build_math.py`: optional regeneration of equation SVGs using TeX Live (`latex` and `dvisvgm`).
- `poster_copy.md`: extracted final section copy.
- `poster_brief.md`: source mapping and design constraints.
- `poster_layout.md`: panel plan and typography.

## Edit and rebuild

1. Edit `poster_template.html` rather than the generated base64 image blocks.
2. To edit equations, change `assets/math/*.tex` and run `python poster/build_math.py` from `Acemap`. This needs TeX Live with `standalone`, `amsmath`, `xcolor` and `dvisvgm`. The prebuilt SVGs are included, so this step is unnecessary for ordinary text/layout edits.
3. From `Acemap`, run `python poster/build_poster.py`.
4. Open `poster/poster.html` in Chromium/Chrome/Edge. For manual export, use landscape A0, scale 100%, margins none, background graphics on, browser headers/footers off.

## Automated PDF export used for this delivery

The layout uses the lightweight official Paper2Poster skill and local HTML assembly. It does not require a paid text/vision-model API or the model-based PosterAgent pipeline.

From the workspace root, serve the poster locally:

```powershell
python -m http.server 8766 --bind 127.0.0.1 --directory Acemap/poster
```

In another terminal, use the Playwright CLI:

```powershell
npx --package @playwright/cli playwright-cli -s=scholarlink-poster open http://127.0.0.1:8766/poster.html
npx --package @playwright/cli playwright-cli -s=scholarlink-poster run-code --filename Acemap/poster/render_poster.js
python Acemap/poster/finalize_poster.py
npx --package @playwright/cli playwright-cli -s=scholarlink-poster close
```

`render_poster.js` checks print-layout card bounds and image loading before PDF export. `finalize_poster.py` normalizes the PDF page box to exact A0, validates core text, and renders the PDF preview using PyMuPDF (`pip install pymupdf` if needed).

## Print

Send `poster_final.pdf` directly to the printer at **1189 × 841 mm, 100% / actual size**. The PDF has no bleed; all substantive content is inset. Do not use “fit to A4.”

## Provenance

Skill: https://github.com/Paper2Poster/Paper2Poster/blob/main/skills/SKILL.md

All scientific claims are from the user's paper. No external paper upload or model-based PosterAgent execution was performed. Source files under `paper/` were left unchanged.
