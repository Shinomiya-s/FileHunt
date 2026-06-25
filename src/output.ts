import { SearchResult, formatSize } from './search';
import * as fs from 'fs';
import * as path from 'path';

export type OutputFormat = 'text' | 'json';

/**
 * 文本格式输出
 */
export function formatAsText(results: SearchResult[]): string {
  if (results.length === 0) {
    return 'No files found.';
  }

  const lines: string[] = [];
  lines.push(`Found ${results.length} file(s):\n`);

  for (const r of results) {
    const icon = r.isDirectory ? '📁' : '📄';
    const parts: string[] = [`${icon} ${r.relativePath}`];

    if (!r.isDirectory) {
      parts.push(`  Size: ${formatSize(r.size)}`);
      parts.push(`  Modified: ${r.mtime.toLocaleString()}`);
    }

    if (r.fuzzyScore !== null && r.fuzzyScore > 0) {
      parts.push(`  Fuzzy score: ${r.fuzzyScore}`);
    }

    lines.push(parts.join('\n'));
  }

  return lines.join('\n\n') + '\n';
}

/**
 * JSON 格式输出
 */
export function formatAsJson(results: SearchResult[]): string {
  const data = results.map((r) => ({
    filepath: r.filepath,
    filename: r.filename,
    relativePath: r.relativePath,
    size: r.isDirectory ? null : r.size,
    sizeFormatted: r.isDirectory ? null : formatSize(r.size),
    mtime: r.mtime.toISOString(),
    isDirectory: r.isDirectory,
    fuzzyScore: r.fuzzyScore,
  }));
  return JSON.stringify(data, null, 2) + '\n';
}

/**
 * 格式化输出，根据格式选择方式
 */
export function formatOutput(
  results: SearchResult[],
  format: OutputFormat
): string {
  switch (format) {
    case 'json':
      return formatAsJson(results);
    case 'text':
    default:
      return formatAsText(results);
  }
}
