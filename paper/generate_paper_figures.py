import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "results" / "ablation_report.json"
OUT = Path(__file__).resolve().parent / "figures"
OUT.mkdir(exist_ok=True)
data = json.loads(RESULTS.read_text(encoding="utf-8"))

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 8.5,
    "axes.titlesize": 9.5,
    "axes.labelsize": 8.5,
    "xtick.labelsize": 7.5,
    "ytick.labelsize": 7.5,
    "legend.fontsize": 7.5,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.edgecolor": "#6b7280",
    "axes.linewidth": 0.7,
    "grid.color": "#d9dee7",
    "grid.linewidth": 0.6,
    "grid.alpha": 0.8,
    "pdf.fonttype": 42,
    "ps.fonttype": 42,
})

navy = "#173950"
coral = "#c86d43"
teal = "#08766e"
gold = "#d79a3b"
slate = "#6b7280"

fig, axes = plt.subplots(2, 2, figsize=(7.1, 4.4), constrained_layout=True)

# (a) Stage 1: ranker metrics.
ax = axes[0, 0]
rankers = ["Baseline", "RRF", "Graph\nRerank"]
ranker_data = data["stage1_ranker_ablation"]
ndcg = [ranker_data[k]["ndcg@10"] for k in ("baseline", "rrf", "graph_rerank")]
recall = [ranker_data[k]["recall@10"] for k in ("baseline", "rrf", "graph_rerank")]
x = np.arange(len(rankers))
w = 0.34
ax.bar(x - w / 2, ndcg, w, label="nDCG@10", color=navy)
ax.bar(x + w / 2, recall, w, label="Recall@10", color=teal)
ax.set_ylim(0, 1.03)
ax.set_xticks(x, rankers)
ax.set_ylabel("Score")
ax.set_title("(a) Ranker ablation", loc="left", fontweight="bold", pad=24)
ax.grid(axis="y")
ax.legend(frameon=False, ncol=2, loc="lower center", bbox_to_anchor=(0.5, 1.10), borderaxespad=0)
for values, dx in ((ndcg, -w / 2), (recall, w / 2)):
    for i, value in enumerate(values):
        ax.text(i + dx, value + 0.025, f"{value:.3f}", ha="center", va="bottom", fontsize=6.8)

# (b) Stage 2: graph cleaning on the common successful subset.
ax = axes[0, 1]
clean = data["stage2_graph_cleaning_ablation"]["metrics_common_successful_rows"]
metrics = ["nDCG@10", "Recall@10"]
raw = [clean["raw_index"]["metrics"]["ndcg@10"], clean["raw_index"]["metrics"]["recall@10"]]
cleaned = [clean["clean_v1"]["metrics"]["ndcg@10"], clean["clean_v1"]["metrics"]["recall@10"]]
x = np.arange(len(metrics))
ax.bar(x - w / 2, raw, w, label="Raw", color=slate)
ax.bar(x + w / 2, cleaned, w, label="clean-v1", color=coral)
ax.set_ylim(0, 1.03)
ax.set_xticks(x, metrics)
ax.set_ylabel("Score")
ax.set_title("(b) Graph cleaning", loc="left", fontweight="bold", pad=24)
ax.grid(axis="y")
ax.legend(frameon=False, ncol=2, loc="lower center", bbox_to_anchor=(0.5, 1.10), borderaxespad=0)
for values, dx in ((raw, -w / 2), (cleaned, w / 2)):
    for i, value in enumerate(values):
        ax.text(i + dx, value + 0.025, f"{value:.3f}", ha="center", va="bottom", fontsize=6.8)

# (c) Stage 5: profile-weight sensitivity.
ax = axes[1, 0]
runs = data["stage5_profile_ablation"]["runs"]
alphas = [row["alpha"] for row in runs]
ranks = [row["target_rank"] for row in runs]
ax.plot(alphas, ranks, marker="o", color=coral, linewidth=1.8, markersize=4.5)
ax.set_xticks(alphas, [f"{a:g}" for a in alphas])
ax.invert_yaxis()
ax.set_xlabel(r"History weight $\alpha$")
ax.set_ylabel("Target rank (lower is better)")
ax.set_title("(c) Profile-weight sensitivity", loc="left", fontweight="bold")
ax.grid(axis="y")
for alpha, rank in zip(alphas, ranks):
    ax.annotate(str(rank), (alpha, rank), xytext=(0, 7), textcoords="offset points", ha="center", fontsize=7)

# (d) Stage 4: RAG evidence configurations.
ax = axes[1, 1]
labels = ["Full\nevidence", "No graph\nfacts", "Graph only", "No\nevidence"]
claims = [
    data["stage4_rag_ablation"]["full_graph_papers"]["claims"],
    data["stage4_rag_ablation"]["no_graph_papers"]["claims"],
    data["stage4_rag_ablation"]["graph_no_papers"]["claims"],
    data["stage4_rag_ablation"]["no_evidence"]["claims"],
]
x = np.arange(len(labels))
ax.bar(x, claims, color=[navy, teal, gold, slate], width=0.62)
ax.set_xticks(x, labels)
ax.set_ylabel("Extractive claims")
ax.set_title("(d) RAG evidence ablation", loc="left", fontweight="bold")
ax.grid(axis="y")
ax.set_ylim(0, max(claims) + 2)
for i, value in enumerate(claims):
    ax.text(i, value + 0.25, str(value), ha="center", va="bottom", fontsize=7)

fig.savefig(OUT / "ablation_overview.pdf", bbox_inches="tight")
fig.savefig(OUT / "ablation_overview.png", dpi=300, bbox_inches="tight")
print(OUT / "ablation_overview.pdf")
