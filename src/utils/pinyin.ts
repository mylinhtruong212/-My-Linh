const TONE_MAP: Record<string, string> = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'u', ǘ: 'u', ǚ: 'u', ǜ: 'u', ü: 'u',
};

export function normalizePinyin(input: string): string {
  let out = input.trim().toLowerCase();
  // Replace u: and v with u for ü flexibility
  out = out.replace(/u:/g, 'u').replace(/v/g, 'u');
  // Strip tone diacritics
  out = out
    .split('')
    .map((ch) => TONE_MAP[ch] ?? ch)
    .join('');
  // Strip tone numbers 1-5 and non-alphanumeric separators (spaces, apostrophes, punctuation)
  out = out.replace(/[1-5]/g, '').replace(/[^a-z]/g, '');
  return out;
}

export function checkPinyinMatch(userInput: string, targetPinyin: string): boolean {
  const cleanedUser = userInput.trim();
  if (!cleanedUser) return false;

  // Check exact tone-marked match (case-insensitive, normalized spaces)
  const normExactUser = cleanedUser.toLowerCase().replace(/\s+/g, '');
  const normExactTarget = targetPinyin.trim().toLowerCase().replace(/\s+/g, '');
  if (normExactUser === normExactTarget) return true;

  // Check toneless normalized match (accepts both àiqíng and aiqing / ai qing)
  const strippedUser = normalizePinyin(cleanedUser);
  const strippedTarget = normalizePinyin(targetPinyin);
  return strippedUser.length > 0 && strippedUser === strippedTarget;
}

function cleanVietnamese(str: string): string {
  return str
    .toLowerCase()
    .replace(/[.,!?;:()'"“”\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkMeaningMatch(userInput: string, targetMeaning: string): boolean {
  const userNorm = cleanVietnamese(userInput);
  if (!userNorm || userNorm.length < 2) return false;

  const fullTarget = cleanVietnamese(targetMeaning);
  if (userNorm === fullTarget) return true;

  const variants = targetMeaning
    .split(/[,;/]/)
    .map((v) => cleanVietnamese(v))
    .filter(Boolean);

  return variants.some((variant) => {
    if (userNorm === variant) return true;
    // Allow matching core phrase when user enters full meaning without parenthetical notes
    const withoutParens = cleanVietnamese(variant.replace(/\(.*?\)/g, ''));
    return withoutParens.length > 0 && userNorm === withoutParens;
  });
}

export function stripPunctuation(str: string): string {
  return str.replace(/[\s，。！？、；：“”‘’（）《》【】.,!?;:'"()\-—…·]/g, '');
}

export interface HanziDiffChar {
  char: string;
  matched: boolean;
}

export interface HanziDiffResult {
  chars: HanziDiffChar[];
  accuracy: number;
  matchedCount: number;
  totalCount: number;
}

/**
 * Aligns target Hanzi characters against spoken/typed Hanzi characters using LCS
 * so missed or inserted characters do not cause cascading false mismatches.
 */
export function diffHanzi(target: string, spoken: string): HanziDiffResult {
  const targetChars = Array.from(stripPunctuation(target));
  const spokenChars = Array.from(stripPunctuation(spoken));

  const n = targetChars.length;
  const m = spokenChars.length;

  if (n === 0) {
    return { chars: [], accuracy: 0, matchedCount: 0, totalCount: 0 };
  }

  // LCS DP table
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array<number>(m + 1).fill(0)
  );

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (targetChars[i - 1] === spokenChars[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to find which target indices matched
  const matchedIndices = new Set<number>();
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (targetChars[i - 1] === spokenChars[j - 1]) {
      matchedIndices.add(i - 1);
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }

  const chars: HanziDiffChar[] = targetChars.map((ch, idx) => ({
    char: ch,
    matched: matchedIndices.has(idx),
  }));

  const matchedCount = matchedIndices.size;
  const accuracy = Math.round((matchedCount / n) * 100);

  return {
    chars,
    accuracy,
    matchedCount,
    totalCount: n,
  };
}
