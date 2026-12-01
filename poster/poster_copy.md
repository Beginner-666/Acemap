# ScholarLink poster copy

Source: `../paper/scholarlink_paper_en.tex`. Final layout: `poster_template.html`. Equations: `assets/math/*.tex`.

## Header highlights

10 ? 40 unique candidates per expanded query; +0.0253 absolute nDCG@10 gain; +0.0078 absolute Recall@10 gain.

## Background & objectives

Research questions and paper titles often use different terms. A search for robotics may miss work indexed under telerobotics .

Acemap supplies scholarly records; ConceptNet adds typed concept relations for query expansion.

Objective: build a reproducible graph layer that broadens search while preserving the original results and their retrieval evidence.

Retain the original query as a fallback.

Trace added papers to terms and relations.

Evaluate coverage and ranking separately.

## Basic implementation

Query normalization ↓ ConceptNet one-hop neighbors selected by relation type and edge weight ↓ Acemap: original + expansion lists ↓ Merge → deduplicate → weighted RRF

Deduplicate by normalized DOI, paper ID, then title. Each merged record preserves its retrieval terms and ranks.

LaTeX: S_RRF(d) is the sum over lists containing d of w_L divided by 60 plus r_L(d); original weight 1.0, expansion weight 0.5

Example: robotics → animatronics, artificial intelligence, telerobotics (up to 10 papers/list). Saved responses and graph neighborhoods support offline inspection.

## Basic retrieval results

Three frozen queries test candidate coverage and the no-expansion fallback.

Query Original Merged

robotics 10 40

artificial intelligence 10 40

embodied ai 10 10

+30 unique candidates per expanded query

Both expanded queries combine one original list and three expansion lists. Embodied ai keeps its original ten results.

Interpretation: candidate counts measure coverage within the request limit. Ranking relevance is evaluated separately.

## Five-stage extension

E1 Query understanding & graph reranking

Recognize subject, date and survey intent. Combine Acemap rank, graph evidence and BM25, with a conditional time feature; retain one-hop evidence paths.

E2 Graph cleaning & augmentation

Validate edges, merge duplicates and cap node degree: 2.65M → 2.46M edges; 989K nodes . Supplementary facts retain provenance and remain separate until explicitly merged.

E3 Local graph mining

Inspect candidates and paths using seeded PageRank, weighted paths, common neighbors, Adamic–Adar, communities and relation-constrained meta-paths.

E4 Knowledge graph RAG

Provide graph facts and paper metadata with source IDs. Invalid output or out-of-context citations trigger an extractive fallback ; citation validity does not establish claim accuracy.

E5 Personalization from authorized history

Use authors, institutions and topics from authorized reading history, with time decay. Blend history and base scores with weight α (default 0.2); keep base order when history is unavailable.

LaTeX: S_base = 0.45 S_Acemap + 0.25 S_graph + 0.20 S_BM25 + 0.10 S_time

## Experiments & ablations

40 fixed queries · 1,735 rule-assisted judgments ; human review is pending. Frozen outputs support repeatable comparisons.

Four ablations: ranker metrics, graph cleaning, history weight sensitivity and RAG evidence configurations

Paper-reported results. (c) uses one synthetic history and 40 papers; (d) reports extractive claim counts.

E1 · Ranking. nDCG@10: 0.8626 → 0.8879 (+0.0253); Recall@10: 0.3528 → 0.3606 . Candidate sets and scoring both differ.

E2 · Cleaning. On 39 common completed queries, nDCG@10: 0.8851 → 0.8841; Recall@10 stays 0.3582. One cache miss excluded.

E3 · Mining. On 27 nodes / 33 edges, PageRank and weighted paths share the top ten; meta-path overlap is 7/10. Agreement is not relevance.

E4 / E5 · Behavior. Graph-disabled runs retain one fact; accuracy is unrated. History weight α: 0 → 1 moves target rank 13 → 3, without testing user benefit.

## API integration Further

/api/v1/work/search retrieves Acemap records with a configurable endpoint and optional key.

/api/search expands and merges queries when direct requests fail; a matching snapshot can replace failed online retrieval.

/api/rerank uses DeepSeek for the first 16 papers ; invalid permutations fall back to rule order.

/api/rag validates citations against supplied evidence, with extractive fallback.

Direct browser views share one base list; the gateway computes expansion and independent ranking variants.

## Personalized reading Further

Cross-disciplinary profiles: occupations, fields and interests use OpenAlex’s 26 fields, 252 subfields and 4,516 topics .

Research question → relevance screening → profile-aware ordering → reading assistance

Screening precedes profile ranking: LLM security requires security evidence even for medical LLM papers.

LaTeX: S_profile = 0.70 OI + 0.15 O + 0.15 I

O: strongest occupation match; I: mean field/interest match. Use the selected score if only one dimension is present.

Interactive page Demo

Inspect evidence, request briefs, compare 2–3 papers, and ask follow-ups using the top eight papers and graph facts.

DeepSeek is optional. Profile benefit, screening loss and reading outcomes remain untested.

## System architecture

ScholarLink system architecture: query understanding, ConceptNet expansion, retrieval, ranking, relevance screening, profile-aware reranking and cited answers

## Conclusion

Graph expansion broadens coverage. Graph Rerank leads the tested rankers; history signals can change ordering.

Next: human relevance review and evaluation of screening, answer accuracy and personalized reading.

GitHub repository QR code Code & data
