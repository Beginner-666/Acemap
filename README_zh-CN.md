# ScholarLink

**基于知识图谱整理与挖掘的个性化学术检索和检索增强问答**

Ningkai Wu · Zichun Lin · Yuhe Liu<br>
上海交通大学电子信息与电气工程学院

[English](README.md) | [简体中文](README_zh-CN.md)

[论文](paper/scholarlink_paper_en.pdf) · [海报](poster/poster.pdf) · [中文演示](demo/videos/demo_zh.mp4) · [English video](demo/videos/demo_en.mp4) · [消融实验](docs/ablation_experiments.md)

ScholarLink 是面向学术检索的课程研究原型。系统用 ConceptNet 扩展查询，通过 Acemap 召回论文，并保留概念扩展和排名变化的依据。网页进一步提供研究画像、图谱探索，以及可选的 DeepSeek 阅读工具。

![ScholarLink 系统架构](paper/figures/scholarlink_architecture.png)

## 演示

| 语言 | 视频 |
| --- | --- |
| 简体中文 | [观看或下载 demo_zh.mp4](demo/videos/demo_zh.mp4) |
| English | [Watch or download demo_en.mp4](demo/videos/demo_en.mp4) |

视频保存在 `demo/videos/`。如果 GitHub 无法预览，可下载 MP4 后播放。交互式页面的启动方式见[快速开始](#快速开始)。

可以从 `robotics` 开始：查看扩展概念，切换排序器，打开论文的检索证据，再应用研究画像。配置 DeepSeek 后，还可以生成论文摘要、对比最多三篇论文、继续追问，或对前 16 篇候选进行精排。

## 方法

基础流程分别检索原查询和 ConceptNet 一跳扩展词，合并重复论文，并记录每篇论文的召回路径。五个拓展阶段在此基础上展开：

| 阶段 | 实现内容 |
| --- | --- |
| 1. 查询理解与排序 | 解析主题和时间约束，对比 Acemap 原始顺序、加权倒数排名融合（RRF）和 Graph Rerank。 |
| 2. 图谱整理 | 过滤无效及低权重边、合并重复三元组、限制节点度数，并输出图谱质量报告。 |
| 3. 图数据挖掘 | 使用 PageRank、加权路径、Common Neighbors、Adamic–Adar、社区和元路径分析局部概念。 |
| 4. 基于证据的 RAG | 用图谱事实和论文元数据组织回答，检查引用归属；后端生成失败时回退到抽取式回答。 |
| 5. 历史画像个性化 | 从明确授权的阅读历史构建带时间衰减的画像，再与检索分数融合。 |

网页还支持用户主动选择职业和兴趣。其本地 OpenAlex 分类快照包含 26 个学科、252 个分支和 4,516 个主题；候选论文先经过研究问题相关性筛选，再按画像排序。这套前端规则与第五阶段的历史画像模型分别实现。

详细说明见[基础实现](docs/base_implementation.md)、[五阶段拓展](docs/extensions.md)和 [API 与网页个性化](docs/further_function.md)。

## 实验结果

40 条固定查询上的评估结果如下：

| 排序器 | nDCG@10 ↑ | Recall@10 ↑ | Precision@10 ↑ |
| --- | ---: | ---: | ---: |
| Acemap 原始顺序 | 0.8626 | 0.3528 | 0.9625 |
| RRF | 0.8576 | 0.3499 | 0.9575 |
| Graph Rerank | **0.8879** | **0.3606** | **0.9825** |

Graph Rerank 的 nDCG@10 增加 0.0253，相对基线提升 2.93%。qrels 是规则辅助生成、待人工复核的标注草稿。这组比较同时改变查询处理、候选选择和排序，不能把收益单独归因于某一图特征。数据见[评估报告](results/evaluation_report.json)。

另一组演示将每次请求限制为十篇论文。`robotics` 和 `artificial intelligence` 的去重候选均由 10 篇增至 40 篇；`embodied ai` 没有选出扩展词，仍保留 10 篇。这些数量反映三条已保存查询的候选覆盖，不是整个论文库的召回率。数据见[基础检索结果](results/dynamic_queries.json)。

[五阶段消融报告](results/ablation_report.json)还记录了图谱清洗、图算法、RAG 证据配置和画像权重实验。指标含义、实验设置及局限见[消融实验文档](docs/ablation_experiments.md)。

## 快速开始

需要 Python 3.10 或更高版本。后端、网页 Demo 和冻结结果评估只使用 Python 标准库，无需 GPU，也没有前端构建步骤。

在仓库根目录执行：

```sh
git clone https://github.com/Beginner-666/Acemap.git
cd Acemap
python -m src serve --host 127.0.0.1 --port 8000
```

打开 [http://127.0.0.1:8000/demo/](http://127.0.0.1:8000/demo/)。Python 服务同时提供页面和 API；直接双击 HTML 文件无法提供后端功能。

| 使用方式 | 所需条件 |
| --- | --- |
| 浏览已有 Demo 结果 | 仓库文件及本地 Python 服务 |
| 重算已报告的排序指标 | 仓库内的冻结结果和 qrels |
| 检索新主题 | 上游检索服务可用；本地 ConceptNet 数据可替代在线概念查询 |
| 使用 DeepSeek 生成或 LLM 精排 | 启用后端配置、设置 API 密钥并联网 |
| 使用 `--cache-only` 重放检索 | 匹配的 Acemap 和 ConceptNet 缓存；本地模式还需对应图索引 |

页面初始展示已保存的 `robotics` 结果。新查询优先请求 Acemap，失败时尝试匹配离线快照；没有对应快照的查询仍需上游服务可用。

## 可选的 DeepSeek 配置

如果尚无本地配置，将 [config/api.example.json](config/api.example.json) 复制为 `config/api.local.json`。将 `mode` 改为 `online`，并将 `providers.deepseek.enabled` 改为 `true`。模板使用 `deepseek-chat`，从环境变量 `DEEPSEEK_API_KEY` 读取密钥。

在启动服务的终端中设置环境变量。

PowerShell：

```powershell
$env:DEEPSEEK_API_KEY = "your-api-key"
```

Linux / macOS：

```sh
export DEEPSEEK_API_KEY="your-api-key"
```

随后检查配置并启动服务：

```sh
python -m src check-api --config config/api.local.json
python -m src serve --host 127.0.0.1 --port 8000
```

配置检查不会请求远端服务。修改环境变量后，需要重启已运行的服务。本地配置和密钥不提交 Git。

DeepSeek 用于证据总结、论文速读、论文对比、自然语言追问和可选的前 16 篇候选精排。阅读功能使用摘要与元数据，不会自动下载论文全文。页面也支持临时填写 API 设置直连，但页面配置不会启用后端精排。具体差异见 [API 配置与问题排查](docs/further_function.md)。

## 实验复现

无需联网，即可重算排序指标：

```sh
python -B -m src evaluate --output ./tmp/evaluation_report.json
```

从已有检索结果生成抽取式回答：

```sh
python -m src rag --query robotics --results ./results/dynamic_queries_v3.json --max-facts 12 --max-papers 8 --output ./tmp/rag.json
```

重新生成论文中的消融图时，安装可选绘图依赖：

```sh
python -m pip install matplotlib numpy
python scripts/plot_ablation.py
```

绘图命令输出 `paper/figures/ablation_overview.pdf`。各阶段的复现命令和数据要求见[消融实验文档](docs/ablation_experiments.md)。新的实验输出建议写入 `tmp/`，保留 `results/` 中的冻结结果。

<details>
<summary>构建本地 ConceptNet 索引并重新检索</summary>

下载 ConceptNet 5.7.0 assertions 压缩包，放入 `data/raw/conceptnet-assertions-5.7.0.csv.gz`，然后构建英文索引：

```sh
python -m src build-index --assertions ./data/raw/conceptnet-assertions-5.7.0.csv.gz --output ./data/conceptnet_en.sqlite
```

生成可选的清洗图：

```sh
python -m src clean-graph --input ./data/conceptnet_en.sqlite --output ./data/conceptnet_clean.sqlite --quality-report ./tmp/graph_quality.json --degree-cap 500 --min-weight 1
```

使用本地概念索引，并联网请求 Acemap：

```sh
python -m src search --queries ./config/dynamic_queries.txt --schema-version 3 --ranker graph_rerank --knowledge local --index ./data/conceptnet_en.sqlite --output ./tmp/search_results.json
```

准备好全部匹配缓存后，可添加 `--cache-only` 离线重放。通过 `--index ./data/conceptnet_clean.sqlite` 选择清洗图。原始数据、两个 SQLite 索引和两个缓存目录保留在本地并由 Git 忽略。新克隆仓库需要另行准备这些文件才能重放离线检索；重新联网获取的响应可能与冻结实验不同。

</details>

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| [src/](src/) | 检索、排序、图处理、RAG、历史画像和 HTTP 服务 |
| [demo/](demo/) | 双语网页及[演示视频](demo/videos/) |
| [config/](config/) | 排序配置、评估查询、qrels、分类快照和 API 模板 |
| `data/` | 本地语料、图索引和响应缓存，由 Git 忽略 |
| [results/](results/) | 十二份检索、评估、图谱和 RAG 结果 |
| [scripts/](scripts/) | 标注草稿、人工复核候选、消融绘图和分类更新 |
| [paper/](paper/) | LaTeX 源码、ICML 样式、所需图片及论文 PDF |
| [poster/](poster/) | HTML 海报及可打印 PDF |
| [docs/](docs/) | [项目目标](docs/objective.md)、[基础实现](docs/base_implementation.md)、[五阶段拓展](docs/extensions.md)、[API 与个性化](docs/further_function.md)、[消融实验](docs/ablation_experiments.md) |

`python acemap_search.py` 也可作为兼容的命令行入口。运行 `python -m src --help` 查看可用命令。

## 当前局限

- 固定评估使用规则辅助标注，尚未衡量网页画像对用户阅读的影响，也未评估 DeepSeek 回答和精排的质量。
- 在两个图版本均成功的 39 条查询上，清洗未提升检索指标；清洗图另有一条查询缺少所需的 Acemap 缓存。
- 已保存的 RAG 消融中，`max_facts=0` 仍保留一条事实，因此计划中的无图谱和无证据配置尚不完整。
- 引用检查确认来源属于输入证据，不保证陈述在语义上正确。浏览器直连也未执行相同的后端校验。
- 问题筛选和网页画像依赖文本规则与分类元数据。缺少摘要或使用陌生表述时，相关论文可能被排除。页面画像刷新后需重新选择。

ConceptNet、Acemap 和 OpenAlex 提供图谱及论文元数据。系统保留数据源提供的出处与许可信息；再分发时需遵守相应数据条款。
