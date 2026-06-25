# **FileHunt**  — 命令行文件搜索工具

基于 TypeScript 编写的 Node.js CLI 文件搜索工具，支持 glob 匹配、模糊搜索、过滤和排序。

## 快速开始

```bash
# 安装依赖 & 打包
npm install
npm run build

# 全局安装（只需一次，之后任何地方都能用 filesearch）
npm install -g .

# 使用（默认搜索当前目录的 *.ts 文件，或 --fuzzy 时搜索所有文件）
filesearch

# 搜索指定目录
filesearch /path/to/search

# 搜索特定模式
filesearch src --pattern "**/*.js"

# 模糊匹配（搜 "applic" 匹配 "application"）
filesearch --fuzzy "applic"

# 只搜文件，按大小降序排列
filesearch --files-only -o size -O desc

# JSON 格式输出
filesearch -F json
```

## 命令选项

| 选项 | 简写 | 说明 | 默认值 |
|---|---|---|---|
| `[path]` | — | 搜索路径，默认为当前目录 | `.` |
| `--pattern <pattern>` | `-p` | glob 搜索模式，如 `**/*.ts` | 未传 `--fuzzy` 时为 `*.ts`，否则 `**/*` |
| `--fuzzy <keyword>` | `-f` | 模糊匹配关键词 | — |
| `--threshold <n>` | `-t` | 模糊匹配阈值（0=精确, 3=宽松） | `3` |
| `--ignore-case` | `-i` | 忽略大小写（默认开启） | `true` |
| `--no-ignore-case` | — | 关闭忽略大小写，区分大小写 | — |
| `--depth <n>` | `-d` | 最大搜索深度（0=仅当前目录） | — |
| `--files-only` | — | 只搜索文件，不搜索目录 | — |
| `--dirs-only` | — | 只搜索目录，不搜索文件 | — |
| `--min-size <bytes>` | `-s` | 最小文件大小（支持 KB/MB/GB） | — |
| `--max-size <bytes>` | `-S` | 最大文件大小（支持 KB/MB/GB） | — |
| `--after <date>` | — | 只返回此日期之后修改的文件（YYYY-MM-DD） | — |
| `--before <date>` | — | 只返回此日期之前修改的文件（YYYY-MM-DD） | — |
| `--sort <field>` | `-o` | 排序字段（name / size / mtime） | `name` |
| `--sort-order <order>` | `-O` | 排序方向（asc / desc） | `asc` |
| `--format <format>` | `-F` | 输出格式（text / json） | `text` |
| `--no-icon` | — | 输出时不显示图标 | — |
| `--no-auto-exclude` | — | 关闭自动排除 node_modules、.git 等目录 | — |
| `--exclude <pattern>` | `-e` | 额外排除匹配 glob 模式的文件/目录（可多次使用） | — |

## 使用示例

```bash
# 模糊搜索 "study"（能匹配 Study、STUDY、study 等）
filesearch -f "study"

# 精确区分大小写，只匹配 "Study"
filesearch -f "Study" --no-ignore-case

# 搜整个项目下的 JS 文件，按修改时间排序
filesearch --pattern "**/*.js" -o mtime -O desc

# 找大于 10MB 的文件
filesearch -s 10MB --files-only -o size -O desc

# 只搜当前目录层级，不进子目录
filesearch --depth 0

# 搜索 src 下最近一周修改的 TS 文件
filesearch src --pattern "**/*.ts" --after 2026-06-14

# JSON 输出供其他工具处理
filesearch -f "config" -F json

# 排除特定目录（如排除 .git、node_modules 等）
filesearch --exclude "test" --exclude "build"

# 关闭默认排除（恢复搜索 node_modules 等）
filesearch --no-auto-exclude --pattern "**/*.js"
```

## 技术栈

- **TypeScript** — 开发语言
- **esbuild** — 打包成单文件
- **commander** — CLI 参数解析
- **fast-glob** — 高性能文件搜索
- **自定义 Levenshtein 编辑距离** — 模糊匹配

## 默认排除目录

搜索时会自动跳过以下目录（相当于 `--exclude` 内置）：

```
node_modules, .git, .idea, target, out, __pycache__, .mvn, .gradle, build
```

如需关闭此行为，使用 `--no-auto-exclude`。

## 模糊匹配

使用编辑距离（Levenshtein）算法进行文件名模糊匹配：

- 子串匹配优先级最高（score = 0）
- 单词首字母匹配（如 "app" → "application"）
- 标准编辑距离 fallback
- 可通过 `--threshold` 调整宽松度
- 默认忽略大小写，`--no-ignore-case` 可切换为区分大小写

## 项目结构

```
src/
├── index.ts      # CLI 入口
├── search.ts     # 搜索核心
├── fuzzy.ts      # 模糊匹配
├── sort.ts       # 排序
└── output.ts     # 输出格式化
build.js          # esbuild 打包脚本
filesearch.cmd    # Windows 全局命令包装
dist/
└── filesearch.js # 打包后的单文件 (~310KB)
```
