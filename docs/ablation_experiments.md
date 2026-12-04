# 消融实验

实验数据见 [ablation_report.json](../results/ablation_report.json)，排序器逐查询指标见 [evaluation_report.json](../results/evaluation_report.json)。五组实验分别比较排序器、图谱清洗、图算法、RAG 证据配置和历史画像权重。

## 1. 设置与指标

排序评估使用 [evaluation_queries.json](../config/evaluation_queries.json) 中的 40 条固定查询，以及 [qrels.json](../config/qrels.json) 中的相关性标注。qrels 是规则辅助草稿，仍需人工复核，不能视为独立人工金标准。

相关性等级为 0 至 3。Precision、Recall 和 MRR 默认将等级不低于 1 的论文视为相关，nDCG 使用完整分级。各指标先按查询计算，再取平均。

| 指标 | 含义 | 注意事项 |
| --- | --- | --- |
| Precision@K | 前 K 个位置中相关论文数除以 K | 结果不足 K 篇时，分母仍为 K |
| Recall@K | 前 K 篇中相关论文数除以该查询 qrels 中全部相关论文数 | 衡量已标注集合的覆盖，不是整个 Acemap 的覆盖 |
| nDCG@K | 分级相关性按名次折扣，再相对理想排序归一化 | 高等级论文越靠前，分数通常越高 |
| MRR@K | 第一篇相关论文名次的倒数；前 K 篇无相关结果时为 0 | 只反映首篇相关论文的位置 |
| unjudged@K | 前 K 篇中没有标注的论文数量 | 汇总后是平均数量，不是比例 |

nDCG 的计算为：

$$
\mathrm{DCG@K}=\sum_{i=1}^{K}\frac{2^{g_i}-1}{\log_2(i+1)},\qquad
\mathrm{nDCG@K}=\frac{\mathrm{DCG@K}}{\mathrm{IDCG@K}}.
$$

理想排序由该查询全部 qrels 等级降序生成。未标注论文按 0 处理，另外计入 `unjudged`。实现见 [evaluation.py](../src/evaluation.py)，K 值和阈值见 [evaluation.json](../config/evaluation.json)。

## 2. 阶段一：排序器

| 排序器 | nDCG@10 | Recall@10 | nDCG@5 | Recall@5 |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 0.8626 | 0.3528 | 0.8298 | 0.1752 |
| RRF | 0.8576 | 0.3499 | 0.8264 | 0.1737 |
| Graph Rerank | 0.8879 | 0.3606 | 0.8670 | 0.1870 |

Graph Rerank 相对 Baseline 的 nDCG@10 增加 0.0253，相对提升约 2.93%；Recall@10 增加 0.0078，相对提升约 2.21%。RRF 略低于 Baseline，扩大候选集合并未自动改善排序。

三个排序器的 MRR@10 均为 1，说明各查询首篇论文都达到当前二值阈值，不能据此认定整体质量相同。前 10 篇平均未标注数均为 0。Precision@10 分别为 0.9625、0.9575 和 0.9825。

这组比较同时改变查询理解、扩展筛选、候选集合和排序规则，并非只改变一个计分项，不能把提升全部归因于某个图特征。

## 3. 阶段二：图谱清洗

原始图 `g-82e3382c2a25fee7` 与 clean-v1 `g-5d13ee8117eae85f` 在 40 条查询上分别成功 40 和 39 条；清洗图有 1 条 `partial`，因此只在 39 条共同成功查询上计算指标。清洗图改变了 5 条查询的扩展词集合。共同成功查询上，clean-v1 相对原始图的 nDCG@10 变化 -0.0009，Recall@10 变化 0.0000。

| 图版本 | nDCG@10 | Recall@10 |
| --- | ---: | ---: |
| 原始图 | 0.8851 | 0.3582 |
| clean-v1 | 0.8841 | 0.3582 |

此处与阶段一的查询数量不同，不能直接比较两张表的绝对值。本次结果没有显示清洗带来的检索收益；完整对照还需补齐两个图版本的论文缓存。清洗规则与规模见 [第二阶段实现](extensions.md#2-知识图谱清洗与扩充)。

## 4. 阶段三：图算法

六种算法使用同一份 27 个节点、33 条边的局部快照，种子为 `robotics` 和 `artificial intelligence`，比较前 10 个候选的交集数量：

| 算法对比 | 交集数量 |
| --- | ---: |
| PageRank / weighted_path | 10 |
| PageRank / Common Neighbors | 9 |
| PageRank / Meta-path | 7 |
| Common Neighbors / Adamic-Adar | 10 |
| Common Neighbors / community | 10 |

Meta-path 使用 `/r/IsA` 接 `/r/RelatedTo` 的关系序列，改变了候选范围。集合交集相同不意味着顺序相同。实验没有人工概念相关性标签，也没有把六种算法分别接入检索后比较 nDCG。

## 5. 阶段四：RAG 证据

| 实验配置 | 实际图谱事实数 | 论文数 | 陈述数 | 引用数 |
| --- | ---: | ---: | ---: | ---: |
| 完整证据 | 12 | 8 | 10 | 10 |
| 计划关闭图谱事实 | 1 | 8 | 6 | 6 |
| 只保留图谱事实 | 12 | 0 | 5 | 5 |
| 计划关闭全部证据 | 1 | 0 | 1 | 1 |

当前 `max_facts=0` 仍残留一条事实，因此第二行并非纯论文配置，第四行也不是真正的零证据配置，不能据此宣称这两项消融已经完成。

另一组实验让生成器返回上下文之外的引用，系统识别后进入 `extractive_fallback`，保留 10 条有效引用。该机制检查引用是否属于输入证据；陈述数量和 `grounded=true` 都不代表答案正确率，也不是 DeepSeek 生成质量或 LLM-as-a-Judge 评测。

## 6. 阶段五：历史画像权重

实验用一条明确授权的合成论文历史，在 40 篇候选中观察同一目标论文的名次。

| 权重 $\alpha$ | 目标论文名次 |
| --- | ---: |
| 0 | 13 |
| 0.2 | 13 |
| 0.5 | 12 |
| 1.0 | 3 |

默认权重 0.2 未改变本例目标名次；提高权重后，画像分数能够改变顺序。$\alpha=1$ 完全依赖画像，可能产生同分，不能据此认定它是最佳参数。

这组敏感性实验未评估真实用户满意度或网页职业兴趣规则。实验使用的合成历史、画像特征和各权重下的结果保存在 `ablation_report.json` 的 `stage5_profile_ablation` 字段中；未启用个性化的空历史示例已清理。

## 7. 复现入口

在 `Acemap` 根目录执行。阶段一只读取仓库文件，无需联网；阶段二需要两个本地索引和相应论文缓存。以下输出使用临时目录：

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

# 阶段三：将路径替换为报告中 edge_snapshot 对应的本地快照
python .\acemap_search.py graph-analyze --edges .\path\snapshot.json `
  --seeds robotics "artificial intelligence" --algorithm pagerank `
  --output $env:TEMP\scholarlink-ablation\pagerank.json

# 阶段四
python .\acemap_search.py rag --query robotics `
  --results .\results\dynamic_queries_v3.json --max-facts 12 --max-papers 8 `
  --output $env:TEMP\scholarlink-ablation\rag_full.json

# 阶段五：需要一份用户明确授权的 history.json
python .\acemap_search.py profile --history .\config\history.json --consent `
  --reference-year 2025 --output $env:TEMP\scholarlink-ablation\profile.json
python .\acemap_search.py personalize --results .\results\dynamic_queries_v3.json `
  --history .\config\history.json --consent --alpha 0.2 `
  --reference-year 2025 --output $env:TEMP\scholarlink-ablation\personalized.json
```

阶段二的两条命令只生成搜索结果。还需取共同成功的查询子集，对齐查询、qrels 和结果后计算指标；不能将含 `partial` 的全量结果当作表中 39 条查询的比较。

阶段三逐个切换六种 `--algorithm`；Meta-path 同时指定 `--relations /r/IsA /r/RelatedTo`。阶段四分别使用 `(max-facts, max-papers)=(12,8)、(0,8)、(12,0)、(0,0)`，检查实际上下文，非法引用回退则需通过 [rag.generate](../src/rag.py) 注入生成器。阶段五准备与原实验一致的授权历史，分别设置 `--alpha 0`、`0.2`、`0.5`、`1`，结果写入不同文件。

仓库没有一条命令自动重建完整的 `ablation_report.json`；以上是各模块的复现入口。阶段三依赖原快照，阶段五依赖原合成历史，缺少输入时不能保证重现历史表格。

[build_qrels.py](../scripts/build_qrels.py) 生成规则辅助标注草稿，[evaluation_candidates.py](../scripts/evaluation_candidates.py) 导出人工复核候选，两者不能替代人工标注。[plot_ablation.py](../scripts/plot_ablation.py) 从冻结消融 JSON 生成论文使用的 PDF 图表，依赖 Matplotlib 和 NumPy。

## 8. 验证范围

代码清理后，40 条查询的排序器评估已重新运行，指标与冻结报告一致；服务启动、离线搜索和页面资源加载检查通过。原实验还记录过 85 项单元测试、离线回放、状态接口和 UTF-8 RAG 请求通过，但测试套件与独立回放入口现已移除。

历史实验中实时 Acemap 曾返回 HTTP 502，这只是当次环境记录，不代表服务当前状态。完整在线链路、DeepSeek 回答质量、页面画像效果和真实用户收益仍需分别验证。
