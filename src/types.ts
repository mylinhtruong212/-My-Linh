export type HskLevel = 'HSK 1' | 'HSK 2' | 'HSK 3' | 'HSK 4' | 'Cá nhân';

export type LevelFilter = 'all' | 'hsk1-3' | 'hsk4' | 'custom';

export type MasteryStatus = 'new' | 'known' | 'review';

export type AppTab =
  | 'quiz'
  | 'matching'
  | 'typing'
  | 'listening'
  | 'speaking'
  | 'flashcards'
  | 'khao'
  | 'vault';

export interface VocabItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  level: HskLevel;
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
  isCustom?: boolean;
}

export interface SentenceItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  topic: string;
  level: HskLevel;
  isCustom?: boolean;
}

export interface QaPrompt {
  id: string;
  topic: string;
  questionHanzi: string;
  questionPinyin: string;
  questionMeaning: string;
  sampleAnswerHanzi: string;
  sampleAnswerPinyin: string;
  sampleAnswerMeaning: string;
  keywords: string[];
}

export interface MistakeItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  userAnswer?: string;
  correctAnswer: string;
  kind: 'vocab' | 'sentence';
  sourceItem: VocabItem | SentenceItem;
}

export interface SessionSummaryData {
  modeLabel: string;
  totalQuestions: number;
  correctCount: number;
  earnedPoints: number;
  durationSeconds?: number;
  mistakes: MistakeItem[];
}
