# 基础实现

ScholarLink 在 Acemap 关键词搜索上增加 ConceptNet 概念扩展。用户输入一个主题后，系统同时检索原词和相关概念，将论文合并、去重、排序，并保存每篇论文的检索来源。原始任务要求见 [objective.md](objective.md)。

## 1. 数据与处理流程

```text
查询词 → 规范化 → ConceptNet 一跳邻居 → 原词与扩展词检索
      → Acemap 论文合并去重 → 加权 RRF → 带来源的结果文件
```

ConceptNet 提供概念之间的关系，Acemap 提供论文元数据。系统保留英文节点、允许的正向关系和权重不低于 1 的边；默认最多选取 3 个扩展词，每个检索词请求 10 条论文记录。扩展词保留关系类型、权重、两端 URI 和原始 assertion，便于追溯。

概念查询支持三种模式：`local` 读取本地 SQLite 索引，`online` 使用在线服务，`auto` 优先在线、失败后尝试本地。已有快照可以复用；`--cache-only` 禁止网络请求。没有可用概念或扩展词时，系统保留原词检索。

Acemap 响应按 DOI、论文 ID、规范化标题等生成身份键。同一检索列表中的重复记录只计一次，跨列表出现的同一论文合并检索来源，原始 `paper` 记录仍保留。实现见 [records.py](../src/records.py) 和 [search.py](../src/search.py)。

## 2. 排序与失败处理

基础版本使用加权倒数排名融合（RRF）：

$$
S_{\mathrm{RRF}}(d)=\sum_{L:d\in L}\frac{w_L}{60+r_L(d)}.
$$

其中 $r_L(d)$ 从 1 开始，原词列表权重为 1，扩展词列表权重为 0.5。最终按分数降序排列，同分时按论文身份键排序。

原词请求失败时，该查询标记为 `failed`；原词成功但某个扩展请求失败时标记为 `partial`；全部请求成功才标记为 `ok`。失败请求和原因写入 `requests`，不作为空的成功结果处理。

## 3. 基础结果

冻结快照 [dynamic_queries.json](../results/dynamic_queries.json) 包含三条演示查询：

| 查询 | 原词唯一论文数 | 扩展后唯一论文数 | 新增论文数 |
| --- | ---: | ---: | ---: |
| robotics | 10 | 40 | 30 |
| artificial intelligence | 10 | 40 | 30 |
| embodied ai | 10 | 10 | 0 |

前两条查询的候选数量扩大到原来的 4 倍。这个数字衡量候选覆盖范围，不能直接解释为 Recall 提升 4 倍；相关性质量需要结合标注评估，见 [消融实验](ablation_experiments.md)。

## 4. 运行与数据准备

在 `Acemap` 根目录使用 Python 3.10 或更高版本。核心检索、评估和服务只依赖 Python 标准库。

启动页面和 API：

```powershell
python -m src serve --host 127.0.0.1 --port 8000
```

浏览器打开 `http://127.0.0.1:8000/demo/`。页面可读取仓库内的冻结结果；任意新问题的实时检索仍依赖在线服务或相应本地数据。单独运行 `python -m http.server` 只提供静态文件，不提供项目 API。

需要本地概念索引时，将 ConceptNet 5.7.0 assertions 压缩文件放入 `data/raw/`，再执行：

```powershell
python -m src build-index `
  --assertions ./data/raw/conceptnet-assertions-5.7.0.csv.gz `
  --output ./data/conceptnet_en.sqlite
```

在本地索引和所需论文缓存齐全时，生成基础检索结果：

```powershell
python -m src search --queries ./config/dynamic_queries.txt `
  --schema-version 2 --knowledge local --index ./data/conceptnet_en.sqlite `
  --cache-only --output ./tmp/base_results.json
```

原始语料、SQLite、Acemap 和 ConceptNet 缓存均保留在本地并由 Git 忽略。新克隆仓库如需离线重跑检索，须另行准备索引及对应缓存；仅查看已提交的结果无需准备这些数据。重算结果建议写入 `tmp/`，避免覆盖 `results/` 中的实验快照。

## 5. 输出与索引约定

搜索结果分为基础 v2 和重排 v3，两者都是独立文件。

| 内容 | v2 | v3 |
| --- | --- | --- |
| 顶层 | `schema_version`、`domain`、`endpoint`、`settings`、`summary`、`searches` | 保持同一顶层结构，版本号为 3 |
| 查询记录 | 查询、状态、扩展词、请求、计数、论文结果、ConceptNet 快照 | 保留这些记录 |
| 单篇结果 | `key`、`paper`、`fusion_score`、`matches` | `key`、`paper`、`score`、`score_components`、`evidence`、`matches` |
| 配置溯源 | 检索模式、数量与 RRF 说明 | 增加排序器版本、内联配置及哈希、图谱版本、缓存与特征版本 |

v3 分数分量为 `acemap`、`graph`、`text`、`freshness`、`personalization`；证据包含匹配词、图谱路径、作者和机构。当前 `graph_rerank` 没有用户画像输入，其 `personalization` 分量为零，历史画像由独立模块处理。

[verification.py](../src/verification.py) 校验字段、配置哈希、分数和证据一致性，供评估与多跳扩展使用。JSON 通过 [jsonio.py](../src/jsonio.py) 写出，使用 UTF-8、LF、固定缩进和字段插入顺序。字段、排序规则或图谱版本发生变化时，应另存结果并保留旧实验输入。

SQLite 使用 `metadata` 和 `edges` 表，分别保存清单与边证据；`by_subject`、`by_object` 索引用于查询两个端点的邻居。`graph_id` 由源数据和规则生成，清洗图还绑定清洗参数。ConceptNet 缓存键包含查询模式、来源版本和查询词，防止切换图谱后误用旧快照。具体结构与哈希实现见 [graph_index.py](../src/graph_index.py)、[conceptnet_provider.py](../src/conceptnet_provider.py) 和 [versions.py](../src/versions.py)。

## 6. 代码入口

| 文件 | 职责 |
| --- | --- |
| [cli.py](../src/cli.py)、[acemap_search.py](../acemap_search.py) | 命令行解析与兼容入口 |
| [conceptnet_index.py](../src/conceptnet_index.py)、[conceptnet_provider.py](../src/conceptnet_provider.py) | 构建索引、查询概念与缓存快照 |
| [edges.py](../src/edges.py)、[text.py](../src/text.py) | 一跳邻居选择、词形与 URI 处理 |
| [acemap_client.py](../src/acemap_client.py) | 论文请求、重试与缓存 |
| [records.py](../src/records.py)、[paper_features.py](../src/paper_features.py) | 响应解析、论文身份与容错特征提取 |
| [search.py](../src/search.py)、[rankers.py](../src/rankers.py) | 检索编排与排序 |
| [server.py](../src/server.py) | 页面服务和 API 网关 |

后续方法见 [五阶段拓展](extensions.md)，在线功能与页面操作见 [API 与个性化拓展](further_function.md)。
