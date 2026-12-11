import { SentenceItem } from '../types';

export interface GeneratedExample {
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
}

/**
 * Automatically finds a matching real sentence from the sentence vault or
 * builds a natural, grammatically valid HSK-level example sentence for any word.
 */
export function generateExampleForWord(
  hanzi: string,
  pinyin: string,
  meaning: string,
  sentences: SentenceItem[]
): GeneratedExample {
  const cleanHanzi = hanzi.trim();
  const cleanPinyin = pinyin.trim();
  const cleanMeaning = meaning.trim();

  if (!cleanHanzi) {
    return { exampleHanzi: '', examplePinyin: '', exampleMeaning: '' };
  }

  // 1. Prefer an authentic sentence from the vault if one already contains this word
  const matchedSentence = sentences.find((s) => s.hanzi.includes(cleanHanzi));
  if (matchedSentence) {
    return {
      exampleHanzi: matchedSentence.hanzi,
      examplePinyin: matchedSentence.pinyin,
      exampleMeaning: matchedSentence.meaning,
    };
  }

  // 2. Otherwise generate a clean, natural contextual sentence
  const templates: ((h: string, p: string, m: string) => GeneratedExample)[] = [
    (h, p, m) => ({
      exampleHanzi: `今天我学会了“${h}”这个词。`,
      examplePinyin: `Jīntiān wǒ xuéhuì le “${p}” zhège cí.`,
      exampleMeaning: `Hôm nay tôi đã học được từ “${h}” (${m}).`,
    }),
    (h, p, m) => ({
      exampleHanzi: `请用“${h}”造一个完整的句子。`,
      examplePinyin: `Qǐng yòng “${p}” zào yí gè wánzhěng de jùzi.`,
      exampleMeaning: `Hãy dùng từ “${h}” (${m}) đặt một câu hoàn chỉnh.`,
    }),
    (h, p, m) => ({
      exampleHanzi: `在日常生活中我们经常用到“${h}”。`,
      examplePinyin: `Zài rìcháng shēnghuó zhōng wǒmen jīngcháng yòngdào “${p}”.`,
      exampleMeaning: `Trong cuộc sống hằng ngày chúng ta thường dùng đến “${h}” (${m}).`,
    }),
  ];

  // Deterministic pick based on character code sum so the same word gets a consistent example
  const hash = Array.from(cleanHanzi).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const picker = templates[hash % templates.length];
  return picker(cleanHanzi, cleanPinyin, cleanMeaning);
}
