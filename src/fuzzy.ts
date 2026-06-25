export interface FuzzyMatchResult {
  /** 原始字符串 */
  original: string;
  /** 匹配分数（越低越好，0 表示完全匹配）*/
  score: number;
  /** 是否通过阈值 */
  passed: boolean;
}

/**
 * 编辑距离（Levenshtein）模糊匹配
 */
export function levenshtein(a: string, b: string): number {
  const al = a.length;
  const bl = b.length;
  const matrix: number[][] = [];

  for (let i = 0; i <= al; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= bl; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= al; i++) {
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // 删除
        matrix[i][j - 1] + 1,      // 插入
        matrix[i - 1][j - 1] + cost // 替换
      );
    }
  }

  return matrix[al][bl];
}

/**
 * 模糊匹配
 * @param keyword 搜索关键词
 * @param target 目标字符串
 * @param threshold 匹配阈值（默认 3）
 * @param ignoreCase 是否忽略大小写（默认 true）
 */
export function fuzzyMatch(
  keyword: string,
  target: string,
  threshold: number = 3,
  ignoreCase: boolean = true
): FuzzyMatchResult {
  const kw = ignoreCase ? keyword.toLowerCase() : keyword;
  const tg = ignoreCase ? target.toLowerCase() : target;

  // 子串匹配（最高优先级）
  if (tg.includes(kw)) {
    return { original: target, score: 0, passed: true };
  }

  // 单词首字母匹配（如 "app" -> "application file" 匹配 "a f"）
  const words = tg.split(/[\s._-]+/);
  const prefixPattern = kw
    .split('')
    .reduce((acc, ch) => acc + ch + '.*', '')
    .slice(0, -2);
  const wordMatch = words.filter((w) => new RegExp('^' + prefixPattern, 'i').test(w));
  if (wordMatch.length > 0) {
    const bestScore = Math.min(...wordMatch.map((w) => levenshtein(kw, w)));
    return { original: target, score: bestScore, passed: bestScore <= threshold };
  }

  // 标准编辑距离
  const score = levenshtein(kw, tg);
  return { original: target, score, passed: score <= threshold };
}
