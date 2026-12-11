import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  HelpCircle,
  Volume2,
  XCircle,
} from 'lucide-react';
import { MistakeItem, SentenceItem, SessionSummaryData, VocabItem } from '../../types';
import { diffHanzi, HanziDiffResult, stripPunctuation } from '../../utils/pinyin';
import { shuffleArray } from '../../utils/shuffle';
import { speakChinese } from '../../utils/speech';
import SessionSummary from '../SessionSummary';

interface ListeningModeProps {
  filteredVocab: VocabItem[];
  allVocab: VocabItem[];
  filteredSentences: SentenceItem[];
  allSentences: SentenceItem[];
  showPinyin: boolean;
  onRecordAnswer: (isCorrect: boolean, points: number) => void;
}

type ListenSource = 'vocab' | 'sentence';
type ListenExercise = 'choice' | 'dictation';
type SpeechRate = 0.65 | 0.95 | 1.15;

interface ListenItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  level: string;
  kind: 'vocab' | 'sentence';
  raw: VocabItem | SentenceItem;
}

const SPEED_OPTIONS: { value: SpeechRate; label: string }[] = [
  { value: 0.65, label: 'Chậm (0.65x)' },
  { value: 0.95, label: 'Chuẩn (0.95x)' },
  { value: 1.15, label: 'Nhanh (1.15x)' },
];

function toListenItems(
  source: ListenSource,
  vocab: VocabItem[],
  sentences: SentenceItem[]
): ListenItem[] {
  if (source === 'vocab') {
    return vocab.map((v) => ({
      id: v.id,
      hanzi: v.hanzi,
      pinyin: v.pinyin,
      meaning: v.meaning,
      level: v.level,
      kind: 'vocab',
      raw: v,
    }));
  }
  return sentences.map((s) => ({
    id: s.id,
    hanzi: s.hanzi,
    pinyin: s.pinyin,
    meaning: s.meaning,
    level: `${s.level} · ${s.topic}`,
    kind: 'sentence',
    raw: s,
  }));
}

export default function ListeningMode({
  filteredVocab,
  allVocab,
  filteredSentences,
  allSentences,
  showPinyin,
  onRecordAnswer,
}: ListeningModeProps) {
  const [source, setSource] = useState<ListenSource>('vocab');
  const [exercise, setExercise] = useState<ListenExercise>('choice');
  const [rate, setRate] = useState<SpeechRate>(0.95);

  const [queue, setQueue] = useState<ListenItem[]>([]);
  const [optionsPerQ, setOptionsPerQ] = useState<ListenItem[][]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Choice state
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);

  // Dictation state
  const [dictationInput, setDictationInput] = useState('');
  const [showHintPinyin, setShowHintPinyin] = useState(false);
  const [showCompareAnswer, setShowCompareAnswer] = useState(false);
  const [dictationChecked, setDictationChecked] = useState<{
    passed: boolean;
    diff: HanziDiffResult;
  } | null>(null);

  // Session stats
  const [correctCount, setCorrectCount] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [finished, setFinished] = useState(false);

  const activePool = useMemo(
    () => toListenItems(source, filteredVocab, filteredSentences),
    [source, filteredVocab, filteredSentences]
  );

  const fullDistractorPool = useMemo(
    () => toListenItems(source, allVocab, allSentences),
    [source, allVocab, allSentences]
  );

  const startSession = useCallback(
    (customItems?: ListenItem[]) => {
      const pool = customItems && customItems.length > 0 ? customItems : activePool;
      const picked = shuffleArray(pool).slice(0, Math.min(10, pool.length));
      const distractorsBase =
        fullDistractorPool.length >= 4 ? fullDistractorPool : pool;

      const opts = picked.map((target) => {
        const dist = shuffleArray(
          distractorsBase.filter((d) => d.id !== target.id)
        ).slice(0, 3);
        return shuffleArray([target, ...dist]);
      });

      setQueue(picked);
      setOptionsPerQ(opts);
      setCurrentIndex(0);
      setSelectedChoiceId(null);
      setDictationInput('');
      setShowHintPinyin(false);
      setShowCompareAnswer(false);
      setDictationChecked(null);
      setCorrectCount(0);
      setEarnedPoints(0);
      setMistakes([]);
      setFinished(false);
    },
    [activePool, fullDistractorPool]
  );

  useEffect(() => {
    startSession();
  }, [startSession]);

  const currentItem = queue[currentIndex];
  const currentOptions = optionsPerQ[currentIndex] ?? [];

  const handlePlayAudio = useCallback(() => {
    if (currentItem) {
      speakChinese(currentItem.hanzi, rate);
    }
  }, [currentItem, rate]);

  const handleSelectChoice = (opt: ListenItem) => {
    if (!currentItem || selectedChoiceId !== null) return;
    setSelectedChoiceId(opt.id);
    const isRight = opt.id === currentItem.id;

    if (isRight) {
      setCorrectCount((c) => c + 1);
      setEarnedPoints((p) => p + 12);
      onRecordAnswer(true, 12);
    } else {
      onRecordAnswer(false, 0);
      setMistakes((prev) => [
        ...prev,
        {
          id: currentItem.id,
          hanzi: currentItem.hanzi,
          pinyin: currentItem.pinyin,
          meaning: currentItem.meaning,
          userAnswer: opt.meaning,
          correctAnswer: currentItem.meaning,
          kind: currentItem.kind,
          sourceItem: currentItem.raw,
        },
      ]);
    }
  };

  const handleCheckDictation = (e: FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;

    if (dictationChecked) {
      handleNext();
      return;
    }

    if (!dictationInput.trim()) return;

    const cleanTarget = stripPunctuation(currentItem.hanzi);
    const cleanInput = stripPunctuation(dictationInput);
    const diff = diffHanzi(currentItem.hanzi, dictationInput);
    const passed = cleanInput === cleanTarget || diff.accuracy >= 85;

    setDictationChecked({ passed, diff });
    setShowCompareAnswer(true);

    if (passed) {
      setCorrectCount((c) => c + 1);
      setEarnedPoints((p) => p + 15);
      onRecordAnswer(true, 15);
    } else {
      onRecordAnswer(false, 0);
      setMistakes((prev) => [
        ...prev,
        {
          id: currentItem.id,
          hanzi: currentItem.hanzi,
          pinyin: currentItem.pinyin,
          meaning: currentItem.meaning,
          userAnswer: dictationInput.trim(),
          correctAnswer: currentItem.hanzi,
          kind: currentItem.kind,
          sourceItem: currentItem.raw,
        },
      ]);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= queue.length) {
      setFinished(true);
      return;
    }
    const nextIdx = currentIndex + 1;
    setCurrentIndex(nextIdx);
    setSelectedChoiceId(null);
    setDictationInput('');
    setShowHintPinyin(false);
    setShowCompareAnswer(false);
    setDictationChecked(null);

    const nextItem = queue[nextIdx];
    if (nextItem) {
      setTimeout(() => speakChinese(nextItem.hanzi, rate), 150);
    }
  };

  const summary: SessionSummaryData = useMemo(
    () => ({
      modeLabel: `${
        exercise === 'choice' ? 'Trắc nghiệm nghe hiểu' : 'Nghe & Chép chính tả'
      } (${source === 'vocab' ? 'Từ vựng' : 'Câu dài'})`,
      totalQuestions: queue.length,
      correctCount,
      earnedPoints,
      mistakes,
    }),
    [exercise, source, queue.length, correctCount, earnedPoints, mistakes]
  );

  if (activePool.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto">
        <h2 className="text-lg font-semibold text-slate-900">
          Chưa có dữ liệu {source === 'vocab' ? 'từ vựng' : 'câu dài'} trong bộ lọc này
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Hãy chuyển sang bộ lọc khác hoặc thêm dữ liệu mới tại Kho Dữ Liệu.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <SessionSummary
        summary={summary}
        showPinyin={showPinyin}
        onRetryMistakes={() => {
          const retryItems: ListenItem[] = mistakes.map((m) => ({
            id: m.id,
            hanzi: m.hanzi,
            pinyin: m.pinyin,
            meaning: m.meaning,
            level: 'Ôn lại',
            kind: m.kind,
            raw: m.sourceItem,
          }));
          startSession(retryItems);
        }}
        onStartNewSession={() => startSession()}
      />
    );
  }

  if (!currentItem) return null;

  const isAnswered =
    exercise === 'choice' ? selectedChoiceId !== null : dictationChecked !== null;
  const progressPercent = Math.round(
    ((currentIndex + (isAnswered ? 1 : 0)) / queue.length) * 100
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Configuration Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Source Switch */}
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSource('vocab')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                source === 'vocab'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nghe Từ vựng
            </button>
            <button
              type="button"
              onClick={() => setSource('sentence')}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                source === 'sentence'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nghe Câu dài / Hội thoại
            </button>
          </div>

          {/* Exercise Type Switch */}
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setExercise('choice');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                exercise === 'choice'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Trắc nghiệm nghe hiểu
            </button>
            <button
              type="button"
              onClick={() => {
                setExercise('dictation');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                exercise === 'dictation'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nghe &amp; Chép chính tả
            </button>
          </div>
        </div>

        <div className="text-sm font-medium text-slate-600 tabular-nums">
          Câu {currentIndex + 1} / {queue.length}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-red-700 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Main Audio Workspace */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {currentItem.level} ·{' '}
            {exercise === 'choice'
              ? 'Nghe audio và chọn nghĩa đúng'
              : 'Nghe audio và gõ lại chữ Hán'}
          </span>

          {/* Speed Selector */}
          <div
            role="group"
            aria-label="Tốc độ đọc"
            className="inline-flex p-1 bg-slate-100 rounded-lg"
          >
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp.value}
                type="button"
                onClick={() => setRate(sp.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[32px] tabular-nums ${
                  rate === sp.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Big Play Audio Button */}
        <div className="py-4 flex flex-col items-center justify-center gap-3">
          <button
            type="button"
            onClick={handlePlayAudio}
            className="inline-flex items-center gap-3 px-7 py-4 bg-slate-900 text-white rounded-xl hover:bg-slate-800 active:scale-[0.99] transition-all cursor-pointer min-h-[56px]"
          >
            <Volume2 className="w-6 h-6 text-red-400" />
            <span className="text-base font-semibold">Nghe phát âm tiếng Trung</span>
          </button>

          {exercise === 'choice' && !isAnswered && (
            <>
              {!showPinyin && (
                <button
                  type="button"
                  onClick={() => setShowHintPinyin((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>{showHintPinyin ? 'Ẩn gợi ý Pinyin' : 'Xem gợi ý Pinyin'}</span>
                </button>
              )}
              {(showPinyin || showHintPinyin) && (
                <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2">
                  Gợi ý Pinyin: {currentItem.pinyin}
                </div>
              )}
            </>
          )}
        </div>

        {/* Exercise 1: Multiple Choice */}
        {exercise === 'choice' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5">
              {currentOptions.map((opt, idx) => {
                const isThisSelected = selectedChoiceId === opt.id;
                const isThisCorrect = opt.id === currentItem.id;

                let style =
                  'bg-white border-slate-200 text-slate-900 hover:border-slate-400 hover:bg-slate-50';
                if (isAnswered) {
                  if (isThisCorrect) {
                    style =
                      'bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold';
                  } else if (isThisSelected && !isThisCorrect) {
                    style = 'bg-red-50 border-red-400 text-red-900';
                  } else {
                    style = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectChoice(opt)}
                    className={`p-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default min-h-[54px] ${style}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="text-sm sm:text-base">{opt.meaning}</span>
                    </div>
                    {isAnswered && isThisCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    )}
                    {isAnswered && isThisSelected && !isThisCorrect && (
                      <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                  <div className="text-xs font-medium text-slate-500">
                    Nội dung vừa nghe
                  </div>
                  <div className="font-hanzi text-xl font-semibold text-slate-900">
                    {currentItem.hanzi}
                  </div>
                  <div className="text-sm text-slate-600">{currentItem.pinyin}</div>
                  <div className="text-sm text-slate-800 font-medium">
                    {currentItem.meaning}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <span>
                      {currentIndex + 1 >= queue.length ? 'Xem tổng kết' : 'Câu tiếp theo'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Exercise 2: Dictation */}
        {exercise === 'dictation' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHintPinyin((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer min-h-[38px]"
              >
                <HelpCircle className="w-4 h-4" />
                <span>{showHintPinyin ? 'Ẩn gợi ý Pinyin' : 'Gợi ý Pinyin'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCompareAnswer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer min-h-[38px]"
              >
                <Eye className="w-4 h-4" />
                <span>
                  {showCompareAnswer ? 'Ẩn đáp án đối chiếu' : 'Mở đáp án đối chiếu'}
                </span>
              </button>
            </div>

            {showHintPinyin && (
              <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-950">
                <strong>Gợi ý Pinyin:</strong> {currentItem.pinyin}
              </div>
            )}

            <form onSubmit={handleCheckDictation} className="space-y-3">
              <textarea
                rows={source === 'sentence' ? 3 : 2}
                value={dictationInput}
                disabled={dictationChecked !== null}
                onChange={(e) => setDictationInput(e.target.value)}
                placeholder="Gõ chữ Hán bạn nghe được vào đây..."
                className="w-full px-4 py-3 font-hanzi text-lg bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700 disabled:bg-slate-50"
              />

              <div className="flex items-center justify-end gap-3">
                {dictationChecked === null ? (
                  <button
                    type="submit"
                    disabled={!dictationInput.trim()}
                    className="px-6 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer min-h-[44px]"
                  >
                    Kiểm tra chính tả
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <span>
                      {currentIndex + 1 >= queue.length ? 'Xem tổng kết' : 'Câu tiếp theo'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>

            {dictationChecked && (
              <div
                className={`p-4 rounded-lg border space-y-2 ${
                  dictationChecked.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-red-50 border-red-200 text-red-950'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                  <span className="flex items-center gap-2">
                    {dictationChecked.passed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-700" />
                    )}
                    {dictationChecked.passed
                      ? 'Chép chính tả chính xác! +15 điểm'
                      : 'Cần chỉnh lại một số chữ Hán'}
                  </span>
                  <span className="tabular-nums">
                    Độ khớp: {dictationChecked.diff.accuracy}%
                  </span>
                </div>
                <div className="font-hanzi text-xl leading-relaxed flex flex-wrap gap-0.5 pt-1">
                  {dictationChecked.diff.chars.map((c, idx) => (
                    <span
                      key={idx}
                      className={
                        c.matched
                          ? 'text-emerald-700 font-semibold'
                          : 'text-red-700 bg-red-100 px-0.5 rounded'
                      }
                    >
                      {c.char}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {showCompareAnswer && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <div className="text-xs font-medium text-slate-500">
                  Đáp án chuẩn đối chiếu
                </div>
                <div className="font-hanzi text-xl font-semibold text-slate-900">
                  {currentItem.hanzi}
                </div>
                <div className="text-sm text-slate-600">{currentItem.pinyin}</div>
                <div className="text-sm text-slate-800">{currentItem.meaning}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
