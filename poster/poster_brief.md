# ScholarLink poster brief

- Format: A0 landscape, 1189 × 841 mm, English, one page.
- Audience: academic visitors reviewing a data-mining / scholarly-search project.
- Source of scientific claims: `../paper/scholarlink_paper_en.tex` and its figures.
- Visual reference: the user-supplied A2A-MCP `poster.html` and `poster_final.pdf`: blue/gold palette, title strip, numbered panels, three columns, code QR.
- Skill applied: https://github.com/Paper2Poster/Paper2Poster/blob/main/skills/SKILL.md (read 2026-12-01), plus its `references/poster-defaults.md`.
- Delivery mode: complete manual HTML assembly following the lightweight skill. The model-based `PosterAgent.new_pipeline` was not executed.
- User-directed structure: left = background, objectives, basic implementation and coverage results; middle = five extension stages with short descriptions and ablations; right = API integration, further personalization, interactive page, restored system architecture and conclusion with code QR on its right.
- Typography follows the reference: Helvetica Neue / Arial headings and Georgia / Times New Roman body copy. All three equations are compiled from editable LaTeX files into vector SVGs.
- References, numbered citation markers and the upper-right keyword slogan are removed at the user's request.
- Both bottom footer labels have been removed.
- The standalone “From query to evidence” band is removed. Key results appear between the title and logo; the two-line metric-scope note is removed, while experimental context remains in the body; the recovered space enlarges the two scientific figures.
- Main message: ConceptNet expands candidates with recorded provenance; Graph Rerank has the strongest reported top-10 metrics among the tested rankers under rule-assisted judgments.
- Boundaries: no claim of human-validated relevance, end-user utility, or independently measured answer accuracy; candidate counts are not recall.
- Branding: the exact supplied blue university/school PNG is embedded without redrawing, cropping, recoloring, or alteration. Author order and equal-contribution statement follow the paper.
- Code: the existing GitHub QR links to `https://github.com/Beginner-666/Acemap`. No demo URL is included.

## Claim-to-source map

| Poster item | Source in the paper |
|---|---|
| 10 → 40, 10 → 40, 10 → 10 candidates | Basic Retrieval Coverage |
| 2.46M retained edges, 2.65M input edges, 989K nodes | Knowledge graph cleaning and augmentation; rounded from 2,460,898 / 2,653,040 / 989,059 |
| Ranking equation and conditional time feature | Query understanding and graph reranking |
| 40 queries, 1,735 judgments | Data sources; Ranking methods |
| 0.8879 nDCG@10, +0.0253 absolute gain, 0.3606 Recall@10, +0.0078 absolute recall gain | Ranking methods; Graph Rerank versus Acemap-order baseline |
| 39 common queries; 0.8851 → 0.8841 | Raw and cleaned graphs |
| Synthetic-history rank 13 → 3, 40 candidates | History profile weight |
| 12 facts, 8 papers, 10 claims; invalid-citation fallback | RAG evidence and fallback |
| Disabled graph settings retain one fact | RAG evidence and fallback |
| Web-profile screening and untested user effects | Cross-disciplinary Personalization; Conclusion |
| E1–E5 extension descriptions | The five subsections of System Extensions, in paper order |
| 27 nodes / 33 edges; top-ten overlap and meta-path 7/10 | Local graph algorithms |
| Acemap, /api/search, /api/rerank and /api/rag behaviors | Online Demo and API Integration |
| 26 fields, 252 subfields, 4,516 topics; profile score | Data sources; Cross-disciplinary Personalization |
| Briefs, comparison of 2–3 papers, follow-up using top eight | Summaries, paper briefs, and follow-up questions |

Old `poster.html` is retained under `archive/poster_before_2026-12-01.html`. It is not used as evidence for this version.
The previous design is also retained as `archive/poster_before_three_columns.html` and `archive/poster_before_three_columns.pdf`.
