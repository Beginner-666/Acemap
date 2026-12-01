# Poster layout

- A0 landscape (1189 × 841 mm), 12 mm side margins, 10 mm top margin.
- Header has three horizontal regions: title/authors on the left, highlighted metrics in the middle, and the original wide blue logo on the right.
- No standalone takeaway band. The recovered 38 mm (band plus gap) increases body height to 707 mm, enlarging the ablation chart and system architecture.
- Three metric tiles between the title and the logo: 10 → 40 unique candidates; +0.0253 absolute nDCG@10 gain; +0.0078 absolute Recall@10 gain. The metric-scope note is removed at the user's request; experimental context remains in the body.
- The +30 candidate increase is also emphasized in the basic-results panel. These counts describe candidate coverage rather than relevance.
- Three columns in 330:450:361 proportions, with 10 mm gutters and 8 mm vertical gaps.
- Left: background and objectives; basic workflow and RRF; three-query coverage results.
- Middle: E1 query understanding / graph reranking, E2 graph cleaning / augmentation, E3 local graph mining, E4 graph RAG, E5 authorized-history personalization; original four-panel ablation figure with stage-linked findings.
- Right: API integration; further cross-disciplinary personalization and interactive reading; the original system architecture figure; conclusion with the GitHub QR aligned on the right.
- Numbered blue/gold section headers follow the reference's visual hierarchy. The results panel uses a restrained teal accent.
- Typography follows the reference: Helvetica Neue / Arial headings, Georgia / Times New Roman body. Main copy: 9.4–10 mm / approximately 27–28 pt; section headings: 13.2 mm / approximately 37 pt; title: 22 mm / approximately 62 pt. Notes are smaller to preserve figure space.
- The ablation chart is embedded as an SVG converted from the paper's vector PDF, preserving its axes, labels and values. Its labels “No graph facts” and “No evidence” are qualified by the visible boundary-behavior note.
- Body text remains selectable in the final PDF. The logo, vector ablation chart, original architecture and GitHub QR are embedded in standalone `poster.html`.
- RRF, Graph Rerank and profile equations are typeset with LaTeX/amsmath and converted to outlined SVG vectors using dvisvgm. Editable `.tex` files and SVGs are in `assets/math/`; no online math renderer is required.
- The references panel, inline reference numbers and upper-right keyword slogan are removed. The header is 108 mm high to recover space for the restored figure.
- No footer row: the two previous bottom labels are removed and their space is allocated to the body.
- `poster_template.html` is the readable source; `build_poster.py` embeds the assets.

- Section 4 is 298 mm high; its lower border moves up 18 mm, increasing the ablation panel to 401 mm.
- API integration and Personalized reading have small gold Further labels; Interactive page has a matching Demo label.
