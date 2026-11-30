# ScholarLink 阶段一至五消融实验报告

本报告使用当前 `further` 分支 pipeline 生成，原始数据保存在 [`results/ablation_report.json`](../results/ablation_report.json)。固定评估使用 40 条查询和仓库 qrels；qrels 为规则辅助草稿，仍需人工复核。

## 阶段一：排序器

| 排序器 | nDCG@10 | Recall@10 | nDCG@5 | Recall@5 |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 0.8626 | 0.3528 | 0.8298 | 0.1752 |
| RRF | 0.8576 | 0.3499 | 0.8264 | 0.1737 |
| Graph Rerank | 0.8879 | 0.3606 | 0.8670 | 0.1870 |

Graph Rerank 相对 Baseline 的 nDCG@10 提升 0.0253，Recall@10 提升 0.0078；RRF 在该 qrels 上略低于 Baseline。该结论只适用于当前规则辅助 qrels。

## 阶段二：原始图与 clean-v1

原始图 `g-82e3382c2a25fee7` 与 clean-v1 `g-5d13ee8117eae85f` 在 40 条查询上分别成功 40 和 39 条；清洗图有 1 条 `partial`，因此只在 39 条共同成功查询上计算指标。清洗图改变了 5 条查询的扩展词集合。共同成功查询上，clean-v1 相对原始图的 nDCG@10 变化 -0.0009，Recall@10 变化 0.0000。

这组结果说明清洗规则会改变候选概念，但当前离线 Acemap 缓存不足以覆盖所有新扩展词，不能把这次数字当作完整清洗图结论。

## 阶段三：图算法

在同一个 33 边局部快照、种子 `robotics` 和 `artificial intelligence` 上比较 PageRank、加权路径、Common Neighbors、Adamic-Adar、community 和 meta-path。PageRank 与 weighted path 的 Top-10 完全重合；前五种局部算法大多重合 9–10 个词，meta-path 因关系序列约束重合 7 个词。阶段三适合比较解释路径和候选稳定性，当前没有人工相关性标签，未报告检索质量提升。

## 阶段四：RAG

完整图谱事实 + 论文上下文产生 10 条带引用声明，`grounded=true`。只保留论文产生 6 条声明，只保留图事实产生 5 条声明；两类证据都关闭时仍残留 1 条图事实，这是当前 `max_facts=0` 边界 bug。非法生成器引用上下文外来源时正确回退为 `extractive_fallback`，并保留 10 条可验证引用。

## 阶段五：个性化

使用一条明确授权的合成历史记录构建画像，测试 `alpha=0, 0.2, 0.5, 1.0`。目标论文的排名从 13 位在 alpha=0.2 时保持 13 位、alpha=0.5 时升至 12 位、alpha=1.0 时升至 3 位；这证明画像分量能够改变顺序，但不代表真实用户效果。

## 正确性检查和限制

- `verify_results.py` 通过，85 项单元测试全部通过。
- 本地 `/api/health`、`/api/status`、离线 `/api/search?q=robotics` 和 UTF-8 RAG 请求通过。
- 实时 Acemap 查询在当前环境返回 HTTP 502，服务按设计返回不可用状态；这属于外部服务不可用，不影响离线快照。
- README 已记录实时检索、可选 DeepSeek、研究画像和阶段一至五；`docs/online_and_data_pipeline.md` 仍需补充 `live=1`、`focus` 和可视化画像控件说明。
## 复现实验命令

```powershell
# 阶段一
python -m src evaluate `
  --results baseline=results/eval_baseline.json `
  --results rrf=results/eval_rrf.json `
  --results graph_rerank=results/eval_graph_rerank.json `
  --output $env:TEMP\scholarlink-ablation\stage1.json

# 阶段二：分别把 --index 指向原始图和 clean-v1 图，使用同一 evaluation_queries.txt 和 --cache-only
python .\acemap_search.py search --queries .\config\evaluation_queries.txt `
  --schema-version 3 --ranker graph_rerank --knowledge local `
  --index .\data\conceptnet_en.sqlite --cache-only `
  --output $env:TEMP\scholarlink-ablation\stage2_raw.json

python .\acemap_search.py search --queries .\config\evaluation_queries.txt `
  --schema-version 3 --ranker graph_rerank --knowledge local `
  --index .\data\conceptnet_clean.sqlite --cache-only `
  --output $env:TEMP\scholarlink-ablation\stage2_clean.json

# 阶段三
python .\acemap_search.py graph-analyze --edges <snapshot.json> `
  --seeds robotics "artificial intelligence" --algorithm pagerank

# 阶段四
python .\acemap_search.py rag --query robotics `
  --results .\results\dynamic_queries_v3.json

# 阶段五：需要一份用户明确授权的 history.json
python .\acemap_search.py profile --history .\config\history.json --consent
python .\acemap_search.py personalize --results .\results\dynamic_queries_v3.json `
  --history .\config\history.json --consent --alpha 0.2
```

阶段二的完整比较应先确保两个图版本所需的 Acemap 扩展词响应都在同一缓存中；本次报告对缺少响应的查询标记为 `partial` 并剔除后再计算共同子集指标。