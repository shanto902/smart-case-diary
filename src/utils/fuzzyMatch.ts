import { toEnglishDigits } from './bangla';

export function normalizeBanglaForMatch(input: string): string {
  return toEnglishDigits(input)
    .normalize('NFC')
    .replace(/য়/g, 'য়')
    .replace(/ড়/g, 'ড়')
    .replace(/ঢ়/g, 'ঢ়')
    .replace(/([০-৯0-9])(ম|য়|র্থ|ষ্ঠ)/g, '$1')
    .replace(/[.,;:()\-–—।]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

/**
 * Finds the closest matching option from a static list using Bangla normalization,
 * token overlap, substring matching, and Levenshtein similarity.
 */
export function findClosestOption(
  query: string,
  options: string[]
): string | null {
  const normQuery = normalizeBanglaForMatch(query);
  if (!normQuery || options.length === 0) return null;

  const queryTokens = normQuery.split(' ').filter(Boolean);

  let bestOption: string | null = null;
  let bestScore = -1;

  for (const option of options) {
    const normOption = normalizeBanglaForMatch(option);
    if (normOption === normQuery) {
      return option;
    }

    let score = 0;

    // Substring match bonus
    if (normOption.includes(normQuery)) {
      score += 0.45;
    } else if (normQuery.includes(normOption)) {
      score += 0.35;
    }

    // Token overlap score (weighted heavily for court numbers & thana names)
    const optionTokens = normOption.split(' ').filter(Boolean);
    let matchedTokens = 0;
    for (const qt of queryTokens) {
      if (
        optionTokens.some(
          (ot) =>
            ot === qt ||
            ot.includes(qt) ||
            (qt.length >= 3 && levenshtein(qt, ot) <= 1)
        )
      ) {
        matchedTokens++;
      }
    }
    const tokenScore =
      queryTokens.length > 0 ? matchedTokens / queryTokens.length : 0;
    score += tokenScore * 0.6;

    // Overall string similarity
    const maxLen = Math.max(normQuery.length, normOption.length);
    const dist = levenshtein(normQuery, normOption);
    const sim = maxLen > 0 ? 1 - dist / maxLen : 0;
    score += sim * 0.25;

    if (score > bestScore) {
      bestScore = score;
      bestOption = option;
    }
  }

  return bestScore >= 0.25 ? bestOption : null;
}
