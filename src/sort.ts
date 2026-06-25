import { SearchResult } from './search';

export type SortField = 'name' | 'size' | 'mtime';
export type SortOrder = 'asc' | 'desc';

export interface SortOptions {
  field: SortField;
  order: SortOrder;
}

/**
 * 对搜索结果排序
 */
export function sortFiles(
  results: SearchResult[],
  options: SortOptions
): SearchResult[] {
  return [...results].sort((a, b) => {
    let cmp = 0;

    switch (options.field) {
      case 'name':
        // 目录排在前面
        if (a.isDirectory !== b.isDirectory) {
          cmp = a.isDirectory ? -1 : 1;
        } else {
          cmp = a.filename.toLowerCase().localeCompare(b.filename.toLowerCase());
        }
        break;

      case 'size':
        // 目录排在前面
        if (a.isDirectory !== b.isDirectory) {
          cmp = a.isDirectory ? -1 : 1;
        } else {
          cmp = a.size - b.size;
        }
        break;

      case 'mtime':
        // 目录排在前面
        if (a.isDirectory !== b.isDirectory) {
          cmp = a.isDirectory ? -1 : 1;
        } else {
          cmp = a.mtime.getTime() - b.mtime.getTime();
        }
        break;
    }

    return options.order === 'desc' ? -cmp : cmp;
  });
}
