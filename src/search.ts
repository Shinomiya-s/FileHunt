import { fuzzyMatch, FuzzyMatchResult } from './fuzzy';
import * as fs from 'fs';
import * as path from 'path';

export interface SearchResult {
  filepath: string;
  filename: string;
  relativePath: string;
  size: number;
  mtime: Date;
  isDirectory: boolean;
  /** 文件名模糊匹配分数，无匹配时为 null */
  fuzzyScore: number | null;
}

export interface SearchOptions {
  /** 搜索根目录，默认当前目录 */
  cwd?: string;
  /** 搜索模式（glob），如 "*.ts" */
  pattern?: string;
  /** 模糊匹配关键词 */
  fuzzy?: string;
  /** 模糊匹配阈值（默认 3）*/
  threshold?: number;
  /** 模糊匹配是否忽略大小写（默认 true）*/
  ignoreCase?: boolean;
  /** 最大搜索深度（undefined=无限）*/
  maxDepth?: number;
  /** 只搜索文件 */
  filesOnly?: boolean;
  /** 只搜索目录 */
  dirsOnly?: boolean;
  /** 最小文件大小（字节）*/
  minSize?: number;
  /** 最大文件大小（字节）*/
  maxSize?: number;
  /** 最近修改时间过滤（只返回此时间之后修改的文件）*/
  after?: Date;
  /** 最早修改时间过滤（只返回此时间之前修改的文件）*/
  before?: Date;
  /** 不搜索内置排除目录（node_modules, .git, .idea, target, out, __pycache__） */
  noNodeModules?: boolean;
  /** 额外排除的 glob 模式数组 */
  exclude?: string[];
}

/** 默认自动排除的目录名 */
const DEFAULT_EXCLUDE_DIRS = [
  'node_modules', '.git', '.idea', 'target', 'out', '__pycache__',
  '.mvn', '.gradle', 'build',
];

/**
 * 极简 glob 匹配（仅支持通配符 glob）
 * 通过占位符确保通配符被独立处理，互不干扰
 *
 * 特殊处理：当 pattern 包含 .xxx 扩展名时（如 dot-star-dot-ext），
 * 要求被匹配项的最后一部分以 .ext 结尾（扩展名语义）
 * 即 dot-star-dot-java 匹配 App.java 但不匹配 java 或 src/java
 */
function minimatch(p: string, pattern: string): boolean {
  const marker = '\x00';
  let r = pattern.replace(/\*\*/g, marker);
  r = r.replace(/\*/g, '[^/]*');
  r = r.replace(new RegExp(marker + '\\/'), '(.*/)?');
  r = r.replace(new RegExp(marker + '$'), '.*');
  r = r.replace(new RegExp(marker), '.*');
  const regex = new RegExp('^' + r + '$');

  // 扩展名检测：dot-star-dot-ext 要求匹配项以 .ext 结尾
  const extPattern = pattern.match(/\.\w+$/);
  if (extPattern) {
    const ext = extPattern[0]; // ".ext"
    const baseName = p.split(/[\\/]/).pop()!;
    if (!baseName.endsWith(ext)) return false;
  }

  return regex.test(p);
}

/**
 * 递归遍历目录，收集匹配结果
 * 注意：目录始终递归遍历（pattern 仅过滤结果，不影响遍历路径）
 */
function walk(
  dir: string,
  pattern: string | undefined,
  depth: number,
  options: SearchOptions
): SearchResult[] {
  const results: SearchResult[] = [];
  const cwd = options.cwd ?? process.cwd();
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;

    // 忽略内置排除目录
    if (options.noNodeModules && DEFAULT_EXCLUDE_DIRS.includes(entry.name)) continue;

    // 忽略用户自定义排除模式
    if (options.exclude) {
      const matched = options.exclude.some(pattern => minimatch(entry.name, pattern));
      if (matched) continue;
    }

    const fullPath = path.join(dir, entry.name);
    const relativePath = path.relative(cwd, fullPath);

    // 深度过滤
    if (options.maxDepth !== undefined) {
      const depthParts = relativePath.split(path.sep).length - 1;
      if (depthParts > options.maxDepth) continue;
    }

    // 用 fs.lstatSync 获取完整 stat（Windows 上 Dirent.stats 可能为 undefined）
    const stat = fs.lstatSync(fullPath);

    if (entry.isDirectory()) {
      // 当前条目是目录
      if (options.filesOnly) {
        // 只搜文件：始终递归进入子目录
        results.push(...walk(fullPath, pattern, depth + 1, options));
        continue;
      }

      // 目录始终递归遍历（pattern 仅控制是否列出该目录）
      // 先递归，这样子目录能正常被搜索到
      results.push(...walk(fullPath, pattern, depth + 1, options));

      // 再判断是否列出当前目录
      if (pattern && !minimatch(entry.name, pattern)) continue;

      // 模糊匹配（加 '/' 后缀区分目录和文件）
      let fuzzyScore: number | null = null;
      if (options.fuzzy) {
        const result = fuzzyMatch(
          options.fuzzy,
          entry.name + '/',
          options.threshold ?? 3,
          options.ignoreCase ?? true
        );
        if (!result.passed) continue;
        fuzzyScore = result.score;
      }

      results.push({
        filepath: fullPath,
        filename: entry.name,
        relativePath,
        size: 0,
        mtime: stat.mtime,
        isDirectory: true,
        fuzzyScore,
      });
    } else {
      // 当前条目是文件
      if (options.dirsOnly) continue;

      // pattern 匹配
      if (pattern && !minimatch(relativePath, pattern)) continue;

      // 大小过滤
      if (options.minSize !== undefined && stat.size < options.minSize) continue;
      if (options.maxSize !== undefined && stat.size > options.maxSize) continue;

      // 时间过滤
      if (options.after !== undefined && stat.mtimeMs <= options.after.getTime()) continue;
      if (options.before !== undefined && stat.mtimeMs >= options.before.getTime()) continue;

      // 模糊匹配
      let fuzzyScore: number | null = null;
      if (options.fuzzy) {
        const result = fuzzyMatch(
          options.fuzzy,
          entry.name,
          options.threshold ?? 3,
          options.ignoreCase ?? true
        );
        if (!result.passed) continue;
        fuzzyScore = result.score;
      }

      results.push({
        filepath: fullPath,
        filename: entry.name,
        relativePath,
        size: stat.size,
        mtime: stat.mtime,
        isDirectory: false,
        fuzzyScore,
      });
    }
  }

  return results;
}

/**
 * 执行文件搜索
 */
export async function searchFiles(
  options: SearchOptions
): Promise<SearchResult[]> {
  const cwd = options.cwd ?? process.cwd();
  const pattern = options.pattern ?? '**/*';

  // 验证目录存在
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) {
    return [];
  }

  return walk(cwd, pattern, 0, options);
}

/**
 * 文件大小格式化
 */
export function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
}
