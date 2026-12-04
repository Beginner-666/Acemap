# 五阶段拓展

五个阶段分别处理检索排序、图谱质量、图结构分析、证据回答和用户画像。它们复用基础检索结果，但并非每个模块都会在一次网页查询中执行：图算法和作者、机构多跳扩展目前有独立命令入口。

## 1. 查询理解与检索重排

[query_understanding.py](../src/query_understanding.py) 用规则解析主题、时间和任务。例如 `recent research on robotics` 会拆出主题 `robotics`、时间要求 `recent` 和研究任务。解析失败时保留原查询。

三个排序器的检索范围与计分方式不同：

| 排序器 | 实现 |
| --- | --- |
| `baseline` | 只检索原词，去重后保留 Acemap 顺序 |
| `rrf` | 复用基础版本的一跳扩展，融合原词和扩展词的列表名次 |
| `graph_rerank` | 以解析后的主题检索，过滤泛化词、单字符词、形态重复和高连接度噪声，再计算综合分数 |

Graph Rerank 的默认分数为：

$$
S(d)=0.45A(d)+0.25G(d)+0.20T(d)+0.10F(d).
$$

$A$ 是原词名次的归一化倒数分数，扩展独有论文取零；$G$ 来自命中的一跳扩展边权重；$T$ 是主题与论文文本的归一化 BM25 分数。文本中标题重复 3 次，关键词和概念名称重复 2 次，另含摘要和主题名称。$F$ 在查询有时间要求或配置显式开启时才启用，以候选集最大年份为参考年做指数衰减。明确年份区间会过滤区间外论文，缺少年份的候选仍保留。

上述权重保存在 [ranking.json](../config/ranking.json)，各分量和图谱证据随 v3 结果输出。排序器本身不联网、不写文件；实现见 [rankers.py](../src/rankers.py)。

```powershell
python -m src search --queries ./config/dynamic_queries.txt `
  --schema-version 3 --ranker graph_rerank --knowledge local `
  --index ./data/conceptnet_en.sqlite --cache-only `
  --output ./tmp/graph_rerank.json
```

独立的 [multihop.py](../src/multihop.py) 从首轮高分论文抽取作者、机构 ID，再检索相关论文。默认触发阈值为 0.65，多跳权重为 0.25，配置见 [multihop.json](../config/multihop.json)。它保留首轮候选和每条扩展路径，请求失败也不会删除首轮结果，输出为 `multihop-v1`。

```powershell
python -m src multihop --results ./results/dynamic_queries_v3.json `
  --cache-only --output ./tmp/multihop.json
```

## 2. 知识图谱清洗与扩充

[graph_clean.py](../src/graph_clean.py) 从原始索引或断言生成独立的 `clean-v1` 图谱，执行以下处理：

- 删除非法 URI、空标签、非英文端点、非允许关系、自环和不合格权重。
- 规范化节点标签，对三元组去重，保留最高权重并合并来源。
- 对超度节点按边权限制邻接边数量，默认 `degree-cap=500`。
- 未命中领域词表的边标记为低置信度，保留其来源，不直接删除。

扩展边通过 `--extensions` 导入独立表，需包含来源、许可证、置信度和创建时间；只有加上 `--merge-extensions` 才合并到查询边中。清洗过程不联网，原始索引保持独立。

```powershell
python -m src clean-graph --input ./data/conceptnet_en.sqlite `
  --output ./data/conceptnet_clean.sqlite `
  --quality-report ./tmp/graph_quality.json --degree-cap 500 --min-weight 1
```

已有 [质量报告](../results/graph_quality.json) 记录输入 2,653,040 条边，输出 2,460,898 条边、989,059 个节点；重复组 74,557 个，超度节点 339 个，度上限移除 113,125 条边，孤立节点 1,879 个。报告还保留关系分布、领域覆盖、规则参数和待人工复核样本。

清洗图的 `graph_id` 同时绑定源数据与清洗参数，避免缓存混用。查询时显式传入 `--index ./data/conceptnet_clean.sqlite` 才使用该图。规模变化不等于检索质量改善，实际对照见 [消融实验](ablation_experiments.md)。

## 3. 图数据挖掘

[graph_algorithms.py](../src/graph_algorithms.py) 在局部快照上提供六种算法，输出候选概念、分数、参数和解释路径。

| 算法 | 计算依据 |
| --- | --- |
| Personalized PageRank | 从查询种子出发，按边权传播并返回种子；默认阻尼 0.85、最多迭代 50 次 |
| `weighted_path` | 边代价为 $1/w_e$，候选分数为最小路径代价的负指数，默认最多三跳 |
| Common Neighbors | 候选与种子的共同邻居数量 |
| Adamic-Adar | 降低高连接度共同邻居的贡献 |
| `community` | 邻域集合的 Jaccard 相似度，当前未实现 Louvain 社区检测 |
| Meta-path | 按指定关系序列搜索，例如 `/r/IsA` 接 `/r/RelatedTo` |

PageRank 的“个性化”指查询种子的重启分布，与用户历史画像无关。算法发现过程允许双向遍历；解释关系语义时仍需查看原始三元组方向。

输出协议为 `graph-analysis-v1`，候选字段为 `term`、`score`、`path`、`algorithm`、`parameters`。统一的 `path` 通过广度优先搜索生成，未必是加权计分的最优路径，也不保证复现 Meta-path 的完整关系序列。

```powershell
# 将路径替换为本地含 edges 数组的快照
python -m src graph-analyze --edges ./path/snapshot.json `
  --seeds robotics "artificial intelligence" --algorithm pagerank `
  --output ./tmp/graph_analysis.json
```

目前这六种算法用于独立分析，默认 Graph Rerank 仍使用一跳边特征。候选集合的差异尚未转化为经过标注验证的检索质量提升。

## 4. 知识图谱增强 RAG

[rag.py](../src/rag.py) 从检索结果中整理两类证据：ConceptNet 三元组和路径事实，以及论文标题、年份、DOI、摘要片段。默认最多取 12 条图谱事实、8 篇论文，每条证据保留引用标识。

离线模式从最多 5 条图谱事实和 5 篇论文生成确定性的抽取式条目。接入生成器时，要求返回 `claims`，每条包含 `text` 和 `citations`；请求失败、格式错误或引用越界时回退为 `extractive_fallback`。输出为 `rag-v1`。

```powershell
python -m src rag --query robotics --results ./results/dynamic_queries_v3.json `
  --max-facts 12 --max-papers 8 --output ./tmp/rag.json
```

`grounded` 表示引用通过程序检查，不能证明陈述在语义上被引用充分支持。当前 `max_facts=0` 仍会残留一条事实，相关消融结果须按实际证据数量解释。DeepSeek 调用方式见 [API 与个性化拓展](further_function.md)。

## 5. 授权历史画像

[profile.py](../src/profile.py) 从用户明确提供的历史论文中提取作者、机构、概念、主题和关键词，不读取隐藏的浏览记录。每条历史按时间衰减累积权重：

$$
w_i=0.5^{\max(0,\,y_{\mathrm{ref}}-y_i)/h},\qquad
S_{\mathrm{final}}=(1-\alpha)S_{\mathrm{base}}+\alpha S_{\mathrm{profile}}.
$$

默认参考年份为 2025、半衰期 $h=5$ 年、融合权重 $\alpha=0.2$。固定参考年份用于复现实验，不会自动跟随系统年份。历史优先使用记录时间，缺失时参考论文年份。基础分数归一化后参与融合，每篇论文保留命中的画像特征。

`--consent` 显式启用历史使用；未授权或没有有效历史时，实际画像权重为零。画像和 `personalized-v1` 排序结果独立输出，不覆盖原检索文件。

```powershell
# history.json 由使用者准备；仅对已获授权的历史使用 --consent
python -m src profile --history ./config/history.json --consent `
  --reference-year 2025 --output ./tmp/profile.json
python -m src personalize --results ./results/dynamic_queries_v3.json `
  --history ./config/history.json --consent --alpha 0.2 `
  --reference-year 2025 --output ./tmp/personalized.json
```

网页采用用户主动选择职业和兴趣的另一套排序规则，详见 [页面个性化](further_function.md#3-页面个性化)。离线合成历史实验不能替代真实用户评估，也不能直接证明页面画像效果。
