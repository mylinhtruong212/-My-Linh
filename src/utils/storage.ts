import { MasteryStatus, SentenceItem, VocabItem } from '../types';

const KEYS = {
  CUSTOM_VOCAB: 'hanngu_custom_vocab_v1',
  CUSTOM_SENTENCES: 'hanngu_custom_sentences_v1',
  EDITED_VOCAB: 'hanngu_edited_vocab_v1',
  EDITED_SENTENCES: 'hanngu_edited_sentences_v1',
  DELETED_IDS: 'hanngu_deleted_ids_v1',
  MASTERY: 'hanngu_mastery_v1',
  STATS: 'hanngu_stats_v1',
  SHOW_PINYIN: 'hanngu_show_pinyin_v1',
};

export interface UserStats {
  streak: number;
  bestStreak: number;
  score: number;
}

function safeParse<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadShowPinyin(): boolean {
  return safeParse<boolean>(KEYS.SHOW_PINYIN, false);
}

export function saveShowPinyin(value: boolean): void {
  try {
    localStorage.setItem(KEYS.SHOW_PINYIN, JSON.stringify(value));
  } catch {
    // ignore
  }
}

export function loadCustomVocab(): VocabItem[] {
  return safeParse<VocabItem[]>(KEYS.CUSTOM_VOCAB, []);
}

export function saveCustomVocab(items: VocabItem[]): void {
  try {
    localStorage.setItem(KEYS.CUSTOM_VOCAB, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function loadCustomSentences(): SentenceItem[] {
  return safeParse<SentenceItem[]>(KEYS.CUSTOM_SENTENCES, []);
}

export function saveCustomSentences(items: SentenceItem[]): void {
  try {
    localStorage.setItem(KEYS.CUSTOM_SENTENCES, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function loadEditedVocab(): Record<string, VocabItem> {
  return safeParse<Record<string, VocabItem>>(KEYS.EDITED_VOCAB, {});
}

export function saveEditedVocab(map: Record<string, VocabItem>): void {
  try {
    localStorage.setItem(KEYS.EDITED_VOCAB, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadEditedSentences(): Record<string, SentenceItem> {
  return safeParse<Record<string, SentenceItem>>(KEYS.EDITED_SENTENCES, {});
}

export function saveEditedSentences(map: Record<string, SentenceItem>): void {
  try {
    localStorage.setItem(KEYS.EDITED_SENTENCES, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadDeletedIds(): string[] {
  return safeParse<string[]>(KEYS.DELETED_IDS, []);
}

export function saveDeletedIds(ids: string[]): void {
  try {
    localStorage.setItem(KEYS.DELETED_IDS, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadMastery(): Record<string, MasteryStatus> {
  return safeParse<Record<string, MasteryStatus>>(KEYS.MASTERY, {});
}

export function saveMastery(map: Record<string, MasteryStatus>): void {
  try {
    localStorage.setItem(KEYS.MASTERY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function loadStats(): UserStats {
  return safeParse<UserStats>(KEYS.STATS, { streak: 0, bestStreak: 0, score: 0 });
}

export function saveStats(stats: UserStats): void {
  try {
    localStorage.setItem(KEYS.STATS, JSON.stringify(stats));
  } catch {
    // ignore
  }
}
