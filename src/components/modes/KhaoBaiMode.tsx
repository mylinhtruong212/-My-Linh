import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { MistakeItem, SessionSummaryData, VocabItem } from '../../types';
import { checkMeaningMatch, stripPunctuation } from '../../utils/pinyin';
import { shuffleArray } from '../../utils/shuffle';
import { speakChinese } from '../../utils/speech';
import SessionSummary from '../SessionSummary';

interface KhaoBaiModeProps {
  filteredVocab: VocabItem[];
  allVocab: VocabItem[];
  onRecordAnswer: (isCorrect: boolean, points: number) => void;
}

type KhaoStyle = 'mcq' | 'type' | 'self';
type KhaoDirection = 'han-to-vi' | 'vi-to-han';

export default function KhaoBaiMode({
  filteredVocab,
  allVocab,
  onRecordAnswer,
}: KhaoBaiModeProps) {
  const [khaoStyle, setKhaoStyle] = useState<KhaoStyle>('mcq');
  const [direction, setDirection] = useState<KhaoDirection>('han-to-vi');
  const [questionLimit, setQuestionLimit] = useState<10 | 20>(10);

  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [optionsPerQ, setOptionsPerQ] = useState<VocabItem[][]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // MCQ state
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Type state
  const [typedInput, setTypedInput] = useState('');
  const [typedChecked, setTypedChecked] = useState<'correct' | 'wrong' | null>(null);

  // Self-check state
  const [revealedMeaning, setRevealedMeaning] = useState(false);
  const [selfMarked, setSelfMarked] = useState<'correct' | 'wrong' | null>(null);
  const [hintPinyin, setHintPinyin] = useState(false);

  // Session totals
  const [correctCount, setCorrectCount] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [finished, setFinished] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const startSession = useCallback(
    (customPool?: VocabItem[]) => {
      const source = customPool && customPool.length > 0 ? customPool : filteredVocab;
      const picked = shuffleArray(source).slice(
        0,
        Math.min(questionLimit, source.length)
      );
      const distractorPool = allVocab.length >= 4 ? allVocab : source;

      const opts = picked.map((target) => {
        const dist = shuffleArray(
          distractorPool.filter((item) => item.id !== target.id)
        ).slice(0, 3);
        return shuffleArray([target, ...dist]);
      });

      setQueue(picked);
      setOptionsPerQ(opts);
      setCurrentIndex(0);
      setSelectedId(null);
      setTypedInput('');
      setTypedChecked(null);
      setRevealedMeaning(false);
      setSelfMarked(null);
      setHintPinyin(false);
      setCorrectCount(0);
      setEarnedPoints(0);
      setMistakes([]);
      setFinished(false);
    },
    [filteredVocab, allVocab, questionLimit]
  );

  useEffect(() => {
    startSession();
  }, [startSession]);

  useEffect(() => {
    if (khaoStyle === 'type' && typedChecked === null && !finished) {
      inputRef.current?.focus();
    }
  }, [khaoStyle, currentIndex, typedChecked, finished]);

  const currentItem = queue[currentIndex];
  const currentOptions = optionsPerQ[currentIndex] ?? [];

  const handleNext = () => {
    if (currentIndex + 1 >= queue.length) {
      setFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedId(null);
      setTypedInput('');
      setTypedChecked(null);
      setRevealedMeaning(false);
      setSelfMarked(null);
      setHintPinyin(false);
    }
  };

  // Handler for MCQ
  const handleSelectMcq = (opt: VocabItem) => {
    if (!currentItem || selectedId !== null) return;
    setSelectedId(opt.id);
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
          pinyin: '',
          meaning: currentItem.meaning,
          userAnswer: direction === 'han-to-vi' ? opt.meaning : opt.hanzi,
          correctAnswer:
            direction === 'han-to-vi' ? currentItem.meaning : currentItem.hanzi,
          kind: 'vocab',
          sourceItem: currentItem,
        },
      ]);
    }
  };

  // Handler for Typed Exam
  const handleSubmitTyped = (e: FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;

    if (typedChecked !== null) {
      handleNext();
      return;
    }

    if (!typedInput.trim()) return;

    const isRight =
      direction === 'han-to-vi'
        ? checkMeaningMatch(typedInput, currentItem.meaning)
        : stripPunctuation(typedInput) === stripPunctuation(currentItem.hanzi);

    setTypedChecked(isRight ? 'correct' : 'wrong');

    if (isRight) {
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
          pinyin: '',
          meaning: currentItem.meaning,
          userAnswer: typedInput.trim(),
          correctAnswer:
            direction === 'han-to-vi' ? currentItem.meaning : currentItem.hanzi,
          kind: 'vocab',
          sourceItem: currentItem,
        },
      ]);
    }
  };

  // Handler for Self-Check Drill
  const handleSelfGrade = (remembered: boolean) => {
    if (!currentItem || selfMarked !== null) return;
    setSelfMarked(remembered ? 'correct' : 'wrong');

    if (remembered) {
      setCorrectCount((c) => c + 1);
      setEarnedPoints((p) => p + 10);
      onRecordAnswer(true, 10);
    } else {
      onRecordAnswer(false, 0);
      setMistakes((prev) => [
        ...prev,
        {
          id: currentItem.id,
          hanzi: currentItem.hanzi,
          pinyin: '',
          meaning: currentItem.meaning,
          correctAnswer:
            direction === 'han-to-vi' ? currentItem.meaning : currentItem.hanzi,
          kind: 'vocab',
          sourceItem: currentItem,
        },
      ]);
    }

    setTimeout(() => {
      handleNext();
    }, 180);
  };

  const summary: SessionSummaryData = useMemo(
    () => ({
      modeLabel: `Khảo bài không Pinyin (${
        khaoStyle === 'mcq'
          ? 'Trắc nghiệm'
          : khaoStyle === 'type'
            ? 'Gõ kiểm tra'
            : 'Dò bài nhanh'
      })`,
      totalQuestions: queue.length,
      correctCount,
      earnedPoints,
      mistakes,
    }),
    [khaoStyle, queue.length, correctCount, earnedPoints, mistakes]
  );

  if (filteredVocab.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto">
        <h2 className="text-lg font-semibold text-slate-900">
          Chưa có từ vựng trong bộ lọc hiện tại
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Hãy chọn bộ lọc khác hoặc thêm từ vựng ở Kho Dữ Liệu.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <SessionSummary
        summary={summary}
        showPinyin={false}
        onRetryMistakes={() =>
          startSession(mistakes.map((m) => m.sourceItem as VocabItem))
        }
        onStartNewSession={() => startSession()}
      />
    );
  }

  if (!currentItem) return null;

  const isAnswered =
    khaoStyle === 'mcq'
      ? selectedId !== null
      : khaoStyle === 'type'
        ? typedChecked !== null
        : selfMarked !== null;

  const progressPercent = Math.round(
    ((currentIndex + (isAnswered ? 1 : 0)) / queue.length) * 100
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Style Switch */}
          <div
            role="group"
            aria-label="Kiểu khảo bài"
            className="inline-flex p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                setKhaoStyle('mcq');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                khaoStyle === 'mcq'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Trắc nghiệm
            </button>
            <button
              type="button"
              onClick={() => {
                setKhaoStyle('type');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                khaoStyle === 'type'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gõ kiểm tra
            </button>
            <button
              type="button"
              onClick={() => {
                setKhaoStyle('self');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                khaoStyle === 'self'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dò bài nhanh
            </button>
          </div>

          {/* Direction Switch */}
          <div
            role="group"
            aria-label="Chiều khảo bài"
            className="inline-flex p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => {
                setDirection('han-to-vi');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[34px] ${
                direction === 'han-to-vi'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hán → Việt
            </button>
            <button
              type="button"
              onClick={() => {
                setDirection('vi-to-han');
                startSession();
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[34px] ${
                direction === 'vi-to-han'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Việt → Hán
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 text-sm font-medium text-slate-600 tabular-nums">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setQuestionLimit(10)}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                questionLimit === 10
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              10 câu
            </button>
            <button
              type="button"
              onClick={() => setQuestionLimit(20)}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                questionLimit === 20
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600'
              }`}
            >
              20 câu
            </button>
          </div>
          <span>
            {currentIndex + 1} / {queue.length}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-red-700 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Main Khảo Bài Card (Strictly No Pinyin) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            <span>{currentItem.level}</span>
            <span aria-hidden="true"> · </span>
            <span>Mặc định ẩn Pinyin — bấm gợi ý nếu cần</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHintPinyin((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              {hintPinyin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{hintPinyin ? 'Ẩn gợi ý Pinyin' : 'Xem gợi ý Pinyin'}</span>
            </button>
            <button
              type="button"
              onClick={() => startSession()}
              aria-label="Làm mới đề khảo bài"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đề mới</span>
            </button>
          </div>
        </div>

        {/* Prompt */}
        <div className="my-8 text-center">
          {direction === 'han-to-vi' ? (
            <>
              <div className="font-hanzi text-5xl sm:text-6xl font-semibold text-slate-900 tracking-wide">
                {currentItem.hanzi}
              </div>
              {hintPinyin && (
                <div className="mt-3 text-lg text-amber-800 font-medium">
                  {currentItem.pinyin}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                {currentItem.meaning}
              </div>
              {hintPinyin && (
                <div className="mt-2.5 text-base text-amber-800 font-medium">
                  Gợi ý Pinyin: {currentItem.pinyin}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sub-mode 1: MCQ (No Pinyin) */}
        {khaoStyle === 'mcq' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentOptions.map((opt, idx) => {
                const isThisSelected = selectedId === opt.id;
                const isThisCorrect = opt.id === currentItem.id;

                let cardStyle =
                  'bg-white border-slate-200 text-slate-900 hover:border-slate-400 hover:bg-slate-50';
                if (isAnswered) {
                  if (isThisCorrect) {
                    cardStyle =
                      'bg-emerald-50 border-emerald-500 text-emerald-950 font-semibold';
                  } else if (isThisSelected && !isThisCorrect) {
                    cardStyle = 'bg-red-50 border-red-400 text-red-900';
                  } else {
                    cardStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleSelectMcq(opt)}
                    className={`p-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default min-h-[60px] ${cardStyle}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      {direction === 'han-to-vi' ? (
                        <span className="text-sm sm:text-base leading-snug">
                          {opt.meaning}
                        </span>
                      ) : (
                        <span className="font-hanzi text-2xl font-semibold leading-tight">
                          {opt.hanzi}
                        </span>
                      )}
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
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {selectedId === currentItem.id ? (
                    <span className="text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Chính xác! +12 điểm
                    </span>
                  ) : (
                    <span className="text-red-700 flex items-center gap-1.5">
                      <XCircle className="w-4 h-4" />
                      Đáp án:{' '}
                      <span className="font-hanzi text-base">{currentItem.hanzi}</span> —{' '}
                      {currentItem.meaning}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => speakChinese(currentItem.hanzi)}
                    aria-label="Nghe phát âm"
                    className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <span>
                      {currentIndex + 1 >= queue.length ? 'Xem tổng kết' : 'Câu tiếp'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Sub-mode 2: Type Exam (No Pinyin) */}
        {khaoStyle === 'type' && (
          <div className="space-y-4">
            <form onSubmit={handleSubmitTyped} className="flex flex-col sm:flex-row gap-3">
              <input
                ref={inputRef}
                type="text"
                value={typedInput}
                disabled={typedChecked !== null}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder={
                  direction === 'han-to-vi'
                    ? 'Nhập nghĩa tiếng Việt...'
                    : 'Gõ chữ Hán tương ứng...'
                }
                className={`flex-1 px-4 py-3 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:font-sans placeholder:text-base placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700 disabled:bg-slate-50 ${
                  direction === 'vi-to-han' ? 'font-hanzi text-xl' : 'text-base'
                }`}
              />
              {typedChecked === null ? (
                <button
                  type="submit"
                  disabled={!typedInput.trim()}
                  className="px-6 py-3 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  Kiểm tra
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  <span>
                    {currentIndex + 1 >= queue.length ? 'Tổng kết' : 'Câu tiếp'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </form>

            {typedChecked !== null && (
              <div
                className={`p-4 rounded-lg border flex items-center justify-between gap-3 ${
                  typedChecked === 'correct'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div className="flex items-center gap-2.5 text-sm">
                  {typedChecked === 'correct' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-700 shrink-0" />
                  )}
                  <span>
                    <strong>
                      {typedChecked === 'correct' ? 'Chính xác! +15 điểm.' : 'Chưa đúng.'}
                    </strong>{' '}
                    Đáp án:{' '}
                    <strong className="font-hanzi text-base">{currentItem.hanzi}</strong> —{' '}
                    {currentItem.meaning}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => speakChinese(currentItem.hanzi)}
                  aria-label="Nghe phát âm"
                  className="p-2 rounded-md hover:bg-white/70 cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Sub-mode 3: Self-check Drill (Only Hanzi <-> Meaning, Zero Pinyin) */}
        {khaoStyle === 'self' && (
          <div className="space-y-5">
            {!revealedMeaning ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setRevealedMeaning(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[48px]"
                >
                  <Eye className="w-4 h-4" />
                  <span>
                    {direction === 'han-to-vi'
                      ? 'Hiện nghĩa tiếng Việt'
                      : 'Hiện chữ Hán'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-2">
                  <div className="text-xs font-medium text-slate-500">Đáp án</div>
                  {direction === 'han-to-vi' ? (
                    <div className="text-2xl font-bold text-slate-900">
                      {currentItem.meaning}
                    </div>
                  ) : (
                    <div className="font-hanzi text-4xl font-semibold text-slate-900">
                      {currentItem.hanzi}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelfGrade(false)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-50 border border-red-300 text-red-900 text-sm font-semibold rounded-lg hover:bg-red-100 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Chưa nhớ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelfGrade(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Đã nhớ (+10 điểm)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
