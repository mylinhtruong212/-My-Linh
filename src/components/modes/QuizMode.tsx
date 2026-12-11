import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Volume2, XCircle } from 'lucide-react';
import { MistakeItem, SessionSummaryData, VocabItem } from '../../types';
import { shuffleArray } from '../../utils/shuffle';
import { speakChinese } from '../../utils/speech';
import SessionSummary from '../SessionSummary';

interface QuizModeProps {
  filteredVocab: VocabItem[];
  allVocab: VocabItem[];
  showPinyin: boolean;
  onRecordAnswer: (isCorrect: boolean, points: number) => void;
}

type QuizDirection = 'han-to-vi' | 'vi-to-han';

interface QuizQuestion {
  target: VocabItem;
  options: VocabItem[];
}

function buildQuestions(
  pool: VocabItem[],
  distractorPool: VocabItem[],
  count = 10
): QuizQuestion[] {
  const chosen = shuffleArray(pool).slice(0, Math.min(count, pool.length));
  const fallbackPool = distractorPool.length >= 4 ? distractorPool : pool;

  return chosen.map((target) => {
    const distractors = shuffleArray(
      fallbackPool.filter((item) => item.id !== target.id)
    ).slice(0, 3);
    const options = shuffleArray([target, ...distractors]);
    return { target, options };
  });
}

export default function QuizMode({
  filteredVocab,
  allVocab,
  showPinyin,
  onRecordAnswer,
}: QuizModeProps) {
  const [direction, setDirection] = useState<QuizDirection>('han-to-vi');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hintPinyin, setHintPinyin] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [finished, setFinished] = useState(false);

  const startSession = useCallback(
    (customPool?: VocabItem[]) => {
      const source = customPool && customPool.length > 0 ? customPool : filteredVocab;
      setQuestions(buildQuestions(source, allVocab, 10));
      setCurrentIndex(0);
      setSelectedId(null);
      setHintPinyin(false);
      setCorrectCount(0);
      setEarnedPoints(0);
      setMistakes([]);
      setFinished(false);
    },
    [filteredVocab, allVocab]
  );

  useEffect(() => {
    startSession();
  }, [startSession]);

  const currentQuestion = questions[currentIndex];
  const isAnswered = selectedId !== null;
  const isCorrect = currentQuestion && selectedId === currentQuestion.target.id;

  const handleSelectOption = (option: VocabItem) => {
    if (!currentQuestion || isAnswered) return;
    setSelectedId(option.id);
    const correct = option.id === currentQuestion.target.id;

    speakChinese(currentQuestion.target.hanzi);

    if (correct) {
      setCorrectCount((c) => c + 1);
      setEarnedPoints((p) => p + 10);
      onRecordAnswer(true, 10);
    } else {
      onRecordAnswer(false, 0);
      setMistakes((prev) => [
        ...prev,
        {
          id: currentQuestion.target.id,
          hanzi: currentQuestion.target.hanzi,
          pinyin: currentQuestion.target.pinyin,
          meaning: currentQuestion.target.meaning,
          userAnswer:
            direction === 'han-to-vi'
              ? option.meaning
              : `${option.hanzi} (${option.pinyin})`,
          correctAnswer:
            direction === 'han-to-vi'
              ? currentQuestion.target.meaning
              : currentQuestion.target.hanzi,
          kind: 'vocab',
          sourceItem: currentQuestion.target,
        },
      ]);
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedId(null);
      setHintPinyin(false);
    }
  };

  const handleRetryMistakes = () => {
    const mistakeItems = mistakes.map((m) => m.sourceItem as VocabItem);
    startSession(mistakeItems);
  };

  const summary: SessionSummaryData = useMemo(
    () => ({
      modeLabel:
        direction === 'han-to-vi'
          ? 'Trắc nghiệm Hán → Việt'
          : 'Trắc nghiệm Việt → Hán',
      totalQuestions: questions.length,
      correctCount,
      earnedPoints,
      mistakes,
    }),
    [direction, questions.length, correctCount, earnedPoints, mistakes]
  );

  if (filteredVocab.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto">
        <h2 className="text-lg font-semibold text-slate-900">
          Chưa có từ vựng trong bộ lọc hiện tại
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Hãy chuyển sang bộ lọc khác hoặc thêm từ mới trong mục Kho Dữ Liệu.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <SessionSummary
        summary={summary}
        showPinyin={showPinyin}
        onRetryMistakes={handleRetryMistakes}
        onStartNewSession={() => startSession()}
      />
    );
  }

  if (!currentQuestion) return null;

  const progressPercent = Math.round(
    ((currentIndex + (isAnswered ? 1 : 0)) / questions.length) * 100
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Mode Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Hướng kiểm tra"
          className="inline-flex p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            onClick={() => {
              setDirection('han-to-vi');
              startSession();
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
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
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
              direction === 'vi-to-han'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Việt → Hán
          </button>
        </div>

        <div className="text-sm font-medium text-slate-600 tabular-nums">
          Câu {currentIndex + 1} / {questions.length}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-red-700 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="text-xs text-slate-500">
            <span>{currentQuestion.target.level}</span>
            <span aria-hidden="true"> · </span>
            <span>
              {direction === 'han-to-vi'
                ? 'Chọn nghĩa tiếng Việt đúng'
                : 'Chọn chữ Hán tương ứng'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!showPinyin && (
              <button
                type="button"
                onClick={() => setHintPinyin((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[36px]"
              >
                {hintPinyin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{hintPinyin ? 'Ẩn gợi ý Pinyin' : 'Xem gợi ý Pinyin'}</span>
              </button>
            )}
            {direction === 'han-to-vi' && (
              <button
                type="button"
                onClick={() => speakChinese(currentQuestion.target.hanzi)}
                aria-label="Nghe phát âm từ vựng"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[36px]"
              >
                <Volume2 className="w-4 h-4" />
                <span>Nghe</span>
              </button>
            )}
          </div>
        </div>

        <div className="my-6 text-center">
          {direction === 'han-to-vi' ? (
            <>
              <div className="font-hanzi text-5xl sm:text-6xl font-semibold text-slate-900 tracking-wide">
                {currentQuestion.target.hanzi}
              </div>
              {(showPinyin || hintPinyin) && (
                <div className="mt-3 text-lg text-slate-500 font-medium">
                  {currentQuestion.target.pinyin}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
                {currentQuestion.target.meaning}
              </div>
              {hintPinyin && !showPinyin && (
                <div className="mt-2 text-sm text-amber-800 font-medium">
                  Gợi ý Pinyin: {currentQuestion.target.pinyin}
                </div>
              )}
            </>
          )}
        </div>

        {/* 4 Answer Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
          {currentQuestion.options.map((opt, idx) => {
            const isThisSelected = selectedId === opt.id;
            const isThisCorrect = opt.id === currentQuestion.target.id;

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
                onClick={() => handleSelectOption(opt)}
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
                    <div className="min-w-0">
                      <div className="font-hanzi text-xl font-semibold leading-tight">
                        {opt.hanzi}
                      </div>
                      {(showPinyin || hintPinyin) && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          {opt.pinyin}
                        </div>
                      )}
                    </div>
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

        {/* Immediate Feedback & Example */}
        {isAnswered && (
          <div className="mt-6 pt-5 border-t border-slate-200 space-y-4">
            <div
              className={`flex items-center justify-between gap-3 p-3.5 rounded-lg border ${
                isCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                    <span>Chính xác! +10 điểm</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-red-700 shrink-0" />
                    <span>
                      Chưa đúng — Đáp án: {currentQuestion.target.hanzi} (
                      {currentQuestion.target.pinyin}) · {currentQuestion.target.meaning}
                    </span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => speakChinese(currentQuestion.target.hanzi)}
                aria-label="Nghe lại từ đúng"
                className="p-2 rounded-md hover:bg-white/60 transition-colors cursor-pointer shrink-0"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {currentQuestion.target.exampleHanzi && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-medium text-slate-500">
                    Ví dụ minh họa
                  </div>
                  <div className="font-hanzi text-base sm:text-lg text-slate-900 font-medium">
                    {currentQuestion.target.exampleHanzi}
                  </div>
                  {(showPinyin || hintPinyin) && currentQuestion.target.examplePinyin && (
                    <div className="text-xs sm:text-sm text-slate-500">
                      {currentQuestion.target.examplePinyin}
                    </div>
                  )}
                  <div className="text-sm text-slate-700">
                    {currentQuestion.target.exampleMeaning}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakChinese(currentQuestion.target.exampleHanzi)}
                  aria-label="Nghe câu ví dụ"
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
              >
                <span>
                  {currentIndex + 1 >= questions.length ? 'Xem tổng kết' : 'Câu tiếp theo'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
