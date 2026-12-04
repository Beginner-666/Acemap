# ScholarLink

**Personalized Scholarly Search and Retrieval-Augmented Question Answering via Knowledge Graph Curation and Mining**

Ningkai Wu · Zichun Lin · Yuhe Liu<br>
School of Electronic Information and Electrical Engineering, Shanghai Jiao Tong University

[English](README.md) | [简体中文](README_zh-CN.md)

[Paper](paper/scholarlink_paper_en.pdf) · [Poster](poster/poster.pdf) · [English video](demo/videos/demo_en.mp4) · [中文演示](demo/videos/demo_zh.mp4) · [Experiments](docs/ablation_experiments.md)

ScholarLink is a course research prototype for scholarly search. It expands queries with ConceptNet, retrieves papers from Acemap, and keeps the evidence behind each expansion and ranking decision. The web interface adds research profiles, graph exploration, and optional DeepSeek reading tools.

![ScholarLink system architecture](paper/figures/scholarlink_architecture.png)

## Demo

| Language | Recording |
| --- | --- |
| English | [Watch or download demo_en.mp4](demo/videos/demo_en.mp4) |
| 简体中文 | [观看或下载 demo_zh.mp4](demo/videos/demo_zh.mp4) |

The recordings are stored in `demo/videos/`. If GitHub cannot preview a video, download the MP4. To use the interactive interface, follow [Quick start](#quick-start).

A typical session starts with `robotics`: inspect the expanded concepts, switch rankers, open a paper's evidence, and apply a research profile. With DeepSeek configured, you can request a paper summary, compare up to three papers, ask follow-up questions, or rerank the top 16 candidates.

## Method

The base pipeline retrieves papers for the original query and its one-hop ConceptNet expansions, merges duplicate records, and retains the retrieval path for each paper. Five extensions build on that pipeline:

| Stage | Implementation |
| --- | --- |
| 1. Query understanding and ranking | Parse topic and time constraints; compare Acemap order, weighted reciprocal rank fusion (RRF), and Graph Rerank. |
| 2. Graph curation | Filter invalid and low-weight edges, merge duplicate triples, cap node degrees, and report graph quality. |
| 3. Graph mining | Inspect local concepts with PageRank, weighted paths, Common Neighbors, Adamic–Adar, communities, and meta-paths. |
| 4. Evidence-based RAG | Build answers from graph facts and paper metadata; check citation membership and fall back to extractive answers when backend generation fails. |
| 5. History-based personalization | Build a time-decayed profile from explicitly authorized reading history and blend it with retrieval scores. |

The web interface also supports explicit occupation and interest profiles using a local OpenAlex taxonomy of 26 fields, 252 subfields, and 4,516 topics. It filters candidates for question relevance before applying profile ordering. This browser-side rule differs from the history-based model in stage 5.

Implementation details: [base pipeline](docs/base_implementation.md), [five extensions](docs/extensions.md), and [API and web personalization](docs/further_function.md). These detailed guides are in Chinese.

## Results

On 40 fixed queries, the saved evaluation reports:

| Ranker | nDCG@10 ↑ | Recall@10 ↑ | Precision@10 ↑ |
| --- | ---: | ---: | ---: |
| Acemap-order baseline | 0.8626 | 0.3528 | 0.9625 |
| RRF | 0.8576 | 0.3499 | 0.9575 |
| Graph Rerank | **0.8879** | **0.3606** | **0.9825** |

Graph Rerank improves nDCG@10 by 0.0253, or 2.93% relative to the baseline. The qrels are rule-assisted drafts awaiting human review. The comparison changes query processing, candidate selection, and ranking together; it does not isolate the contribution of a single graph feature. See the [evaluation report](results/evaluation_report.json).

In a separate demonstration with ten papers per request, both `robotics` and `artificial intelligence` grow from 10 to 40 unique candidates after expansion. `embodied ai` stays at 10 because no expansion term is selected. These counts describe candidate coverage in three saved queries, not corpus-wide recall. See the [base results](results/dynamic_queries.json).

The [five-stage ablation report](results/ablation_report.json) also records graph cleaning, graph algorithm comparisons, RAG evidence settings, and profile weights. The [experiment guide](docs/ablation_experiments.md) explains the metrics and limitations.

## Quick start

Use Python 3.10 or later. The backend, web demo, and frozen-result evaluation use the Python standard library; no GPU or frontend build step is required.

Run from the repository root:

```sh
git clone https://github.com/Beginner-666/Acemap.git
cd Acemap
python -m src serve --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000/demo/](http://127.0.0.1:8000/demo/). The Python server serves both the page and its API. Opening the HTML file directly does not provide the backend.

| Workflow | Requirements |
| --- | --- |
| Browse saved demo results | Repository files and the local Python server |
| Recompute the reported ranking metrics | Saved results and qrels included in the repository |
| Search a new topic | Access to the upstream search services; local ConceptNet data can replace online concept lookup |
| Use DeepSeek generation or LLM reranking | Enabled backend configuration, API key, and network access |
| Replay retrieval with `--cache-only` | Matching Acemap and ConceptNet caches; the appropriate local graph index for local mode |

The initial page displays the saved `robotics` result. New searches try Acemap first and fall back to a matching snapshot when available. Queries without a matching snapshot still require a working upstream service.

## Optional DeepSeek configuration

Copy [config/api.example.json](config/api.example.json) to `config/api.local.json` if the local file does not already exist. Set `mode` to `online` and `providers.deepseek.enabled` to `true`. The template uses `deepseek-chat` and reads the key from `DEEPSEEK_API_KEY`.

Set the environment variable in the terminal that will run the server.

PowerShell:

```powershell
$env:DEEPSEEK_API_KEY = "your-api-key"
```

Linux / macOS:

```sh
export DEEPSEEK_API_KEY="your-api-key"
```

Then validate the configuration and start the server:

```sh
python -m src check-api --config config/api.local.json
python -m src serve --host 127.0.0.1 --port 8000
```

The configuration check does not contact the provider. Restart an existing server after changing its environment. Local configuration and secrets are ignored by Git.

DeepSeek supports evidence summaries, paper reading, comparison, follow-up questions, and optional top-16 reranking. Reading tools use abstracts and metadata; they do not automatically download full papers. The page also supports temporary browser-side API settings, but those settings do not configure backend reranking. See [API configuration and troubleshooting](docs/further_function.md).

## Reproduce the experiments

Recompute the ranking metrics without network access:

```sh
python -B -m src evaluate --output ./tmp/evaluation_report.json
```

Generate an extractive answer from the saved search result:

```sh
python -m src rag --query robotics --results ./results/dynamic_queries_v3.json --max-facts 12 --max-papers 8 --output ./tmp/rag.json
```

To regenerate the paper's ablation figure, install the optional plotting dependencies:

```sh
python -m pip install matplotlib numpy
python scripts/plot_ablation.py
```

The plot command writes `paper/figures/ablation_overview.pdf`. Stage-specific commands and data requirements are in the [ablation guide](docs/ablation_experiments.md). New experiment outputs should go to `tmp/` to preserve the frozen results.

<details>
<summary>Build a local ConceptNet index and rerun retrieval</summary>

Download the ConceptNet 5.7.0 assertions archive and place it at `data/raw/conceptnet-assertions-5.7.0.csv.gz`. Build the English index:

```sh
python -m src build-index --assertions ./data/raw/conceptnet-assertions-5.7.0.csv.gz --output ./data/conceptnet_en.sqlite
```

Create the optional cleaned graph:

```sh
python -m src clean-graph --input ./data/conceptnet_en.sqlite --output ./data/conceptnet_clean.sqlite --quality-report ./tmp/graph_quality.json --degree-cap 500 --min-weight 1
```

Run retrieval with local concepts and online Acemap access:

```sh
python -m src search --queries ./config/dynamic_queries.txt --schema-version 3 --ranker graph_rerank --knowledge local --index ./data/conceptnet_en.sqlite --output ./tmp/search_results.json
```

Add `--cache-only` after preparing all matching response caches. Use `--index ./data/conceptnet_clean.sqlite` to select the cleaned graph. Raw data, both SQLite indexes, and both cache directories are kept locally and ignored by Git. A fresh clone needs these artifacts for offline retrieval replay; new online responses may differ from the frozen experiment.

</details>

## Repository guide

| Path | Contents |
| --- | --- |
| [src/](src/) | Retrieval, ranking, graph processing, RAG, history profiles, and the HTTP server |
| [demo/](demo/) | Bilingual web interface and [demo videos](demo/videos/) |
| [config/](config/) | Ranking settings, evaluation queries, qrels, taxonomy, and API template |
| `data/` | Local corpus, graph indexes, and response caches; ignored by Git |
| [results/](results/) | Twelve saved retrieval, evaluation, graph, and RAG artifacts |
| [scripts/](scripts/) | Qrels drafting, annotation candidates, ablation plotting, and taxonomy updates |
| [paper/](paper/) | LaTeX source, ICML style file, required figures, and paper PDF |
| [poster/](poster/) | HTML poster and printable PDF |
| [docs/](docs/) | [Project objective](docs/objective.md), [base implementation](docs/base_implementation.md), [extensions](docs/extensions.md), [API and personalization](docs/further_function.md), and [ablations](docs/ablation_experiments.md) |

`python acemap_search.py` is also available as a compatible CLI entry point. Run `python -m src --help` for the command list.

## Current limitations

- The fixed evaluation uses rule-assisted relevance labels. It does not measure the web profile's effect on users or the quality of DeepSeek answers and reranking.
- On the 39 queries successful under both graph versions, cleaning did not improve retrieval metrics. One clean-graph query lacks a required Acemap cache.
- In the saved RAG ablation, `max_facts=0` still retains one fact. The intended no-graph and no-evidence settings are therefore incomplete.
- Citation checks verify that references belong to the supplied evidence, not that every claim is semantically correct. Browser-direct generation does not apply the same backend checks.
- Question filtering and web profiles rely on text rules and taxonomy metadata. Missing abstracts and unfamiliar wording can exclude relevant papers. Page profiles reset on refresh.

ConceptNet, Acemap, and OpenAlex provide the underlying graph and scholarly metadata. Source attribution and license metadata are retained where supplied; redistribution remains subject to the respective data terms.
