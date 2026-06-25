import { Command } from 'commander';
import { searchFiles, SearchResult } from './search';
import { sortFiles } from './sort';
import { formatOutput, OutputFormat } from './output';
import { fuzzyMatch } from './fuzzy';
import * as path from 'path';

const program = new Command();

program
  .name('filesearch')
  .description('命令行文件搜索工具 - 支持 glob、模糊匹配、过滤和排序')
  .version('1.0.0')
  .argument('[path]', '搜索路径，默认为当前目录')
  .option('-p, --pattern <pattern>', 'glob 搜索模式，如 "*.ts"')
  .option('-f, --fuzzy <keyword>', '模糊匹配关键词（如搜 app 匹配 application）')
  .option('-t, --threshold <number>', '模糊匹配阈值（0=精确, 3=宽松）', '3')
  .option('-i, --ignore-case', '忽略大小写（默认开启）')
  .option('--no-ignore-case', '模糊匹配区分大小写')
  .option('-d, --depth <number>', '最大搜索深度（0=仅当前目录）')
  .option('--files-only', '只搜索文件，不搜索目录')
  .option('--dirs-only', '只搜索目录，不搜索文件')
  .option('-s, --min-size <bytes>', '最小文件大小（字节），支持 KB/MB/GB 后缀')
  .option('-S, --max-size <bytes>', '最大文件大小（字节），支持 KB/MB/GB 后缀')
  .option('--after <date>', '只返回此日期之后修改的文件（YYYY-MM-DD）')
  .option('--before <date>', '只返回此日期之前修改的文件（YYYY-MM-DD）')
  .option('-o, --sort <field>', '排序字段（name | size | mtime）', 'name')
  .option('-O, --sort-order <order>', '排序方向（asc | desc）', 'asc')
  .option('-F, --format <format>', '输出格式（text | json）', 'text')
  .option('--no-icon', '输出时不显示图标')
  .option('--no-auto-exclude', '关闭自动排除 node_modules/.git')
  .option('-e, --exclude <pattern>', '排除匹配 glob 模式的文件/目录（可多次使用）')
  .parse();

// 解析带单位的文件大小
function parseSize(raw: string): number {
  const match = raw.match(/^(\d+(?:\.\d+)?)\s*(kb|mb|gb)?$/i);
  if (!match) return parseInt(raw, 10);
  const value = parseFloat(match[1]);
  const unit = (match[2] || 'b').toUpperCase();
  const multipliers: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };
  return Math.round(value * (multipliers[unit] || 1));
}

const opts = program.opts();
const searchPath = program.args[0];
const cwd = searchPath ? path.resolve(searchPath) : process.cwd();

// 验证目录存在
if (!require('fs').existsSync(cwd) || !require('fs').statSync(cwd).isDirectory()) {
  console.error(`Error: "${cwd}" is not a valid directory.`);
  process.exit(1);
}

const threshold = parseInt(opts.threshold, 10);

// 模糊匹配预检查（如果用户同时传了 --pattern 和 --fuzzy，先做模糊快速过滤）
let fuzzyPreview: { name: string; score: number }[] | null = null;
if (opts.fuzzy) {
  // 用当前目录下的文件做一个快速预览，展示前5个模糊匹配
  const fs = require('fs');
  const preview = fs.readdirSync(cwd).map((f: string) => {
    const result = fuzzyMatch(opts.fuzzy, f, threshold);
    return result.passed ? { name: f, score: result.score } : null;
  }).filter(Boolean) as { name: string; score: number }[];

  preview.sort((a, b) => a.score - b.score);
  fuzzyPreview = preview.slice(0, 5);
  if (fuzzyPreview.length > 0) {
    console.log(`模糊匹配预览 (关键词: "${opts.fuzzy}"):`);
    for (const item of fuzzyPreview) {
      console.log(`  ${item.name}  (score: ${item.score})`);
    }
    console.log('');
  }
}

// ── 主函数（包装 async，兼容 CJS 打包） ─────────────────────────────
async function main() {
  // auto-exclude node_modules and .git unless disabled
  const autoExclude = opts.noAutoExclude ? false : true;

  // collect all exclude patterns
  const excludePatterns: string[] = [];
  if (opts.exclude) {
    if (Array.isArray(opts.exclude)) {
      excludePatterns.push(...opts.exclude);
    } else {
      excludePatterns.push(opts.exclude);
    }
  }

  const results = await searchFiles({
    cwd,
    pattern: opts.pattern ?? (opts.fuzzy ? '**/*' : '*.ts'),
    fuzzy: opts.fuzzy,
    threshold,
    ignoreCase: opts.ignoreCase,
    maxDepth: opts.depth !== undefined ? parseInt(opts.depth, 10) : undefined,
    filesOnly: opts.filesOnly,
    dirsOnly: opts.dirsOnly,
    minSize: opts.minSize ? parseSize(opts.minSize) : undefined,
    maxSize: opts.maxSize ? parseSize(opts.maxSize) : undefined,
    after: opts.after ? new Date(opts.after) : undefined,
    before: opts.before ? new Date(opts.before) : undefined,
    noNodeModules: autoExclude,
    exclude: excludePatterns.length > 0 ? excludePatterns : undefined,
  });

  const sorted = sortFiles(results, {
    field: opts.sort as 'name' | 'size' | 'mtime',
    order: opts.sortOrder as 'asc' | 'desc',
  });

  const output = formatOutput(sorted, opts.format as OutputFormat);
  console.log(output);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
