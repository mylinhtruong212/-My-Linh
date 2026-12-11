import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Volume2, XCircle } from 'lucide-react';
import { MistakeItem, SessionSummaryData, VocabItem } from '../../types';
import { checkMeaningMatch, checkPinyinMatch, stripPunctuation } from '../../utils/pinyin';
import { shuffleArray } from '../../utils/shuffle';
import { speakChinese } from '../../utils/speech';
import SessionSummary from '../SessionSummary';

interface TypingModeProps {
  filteredVocab: VocabItem[];
  showPinyin: boolean;
  onRecordAnswer: (isCorrect: boolean, points: number) => void;
}

type TypingType = 'pinyin' | 'meaning' | 'hanzi';

export default function TypingMode({
  filteredVocab,
  showPinyin,
  onRecordAnswer,
}: TypingModeProps) {
  const [typingType, setTypingType] = useState<TypingType>('pinyin');
  const [queue, setQueue] = useState<VocabItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [checkedResult, setCheckedResult] = useState<'correct' | 'wrong' | null>(null);
  const [hintPinyin, setHintPinyin] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [finished, setFinished] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const startSession = useCallback(
    (customPool?: VocabItem[]) => {
      const source = customPool && customPool.length > 0 ? customPool : filteredVocab;
      const picked = shuffleArray(source).slice(0, Math.min(10, source.length));
      setQueue(picked);
      setCurrentIndex(0);
      setInputValue('');
      setCheckedResult(null);
      setHintPinyin(false);
      setCorrectCount(0);
      setEarnedPoints(0);
      setMistakes([]);
      setFinished(false);
    },
    [filteredVocab]
  );

  useEffect(() => {
    startSession();
  }, [startSession]);

  useEffect(() => {
    if (!checkedResult && !finished) {
      inputRef.current?.focus();
    }
  }, [currentIndex, checkedResult, finished]);

  const currentItem = queue[currentIndex];

  const handleNext = () => {
    if (currentIndex + 1 >= queue.length) {
      setFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setInputValue('');
      setCheckedResult(null);
      setHintPinyin(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!currentItem) return;

    if (checkedResult !== null) {
      handleNext();
      return;
    }

    if (!inputValue.trim()) return;

    let isRight = false;
    if (typingType === 'pinyin') {
      isRight = checkPinyinMatch(inputValue, currentItem.pinyin);
    } else if (typingType === 'meaning') {
      isRight = checkMeaningMatch(inputValue, currentItem.meaning);
    } else {
      isRight =
        stripPunctuation(inputValue) === stripPunctuation(currentItem.hanzi);
    }

    setCheckedResult(isRight ? 'correct' : 'wrong');
    speakChinese(currentItem.hanzi);

    const pts = typingType === 'hanzi' ? 15 : 12;
    if (isRight) {
      setCorrectCount((c) => c + 1);
      setEarnedPoints((p) => p + pts);
      onRecordAnswer(true, pts);
    } else {
      onRecordAnswer(false, 0);
      setMistakes((prev) => [
        ...prev,
        {
          id: currentItem.id,
          hanzi: currentItem.hanzi,
          pinyin: currentItem.pinyin,
          meaning: currentItem.meaning,
          userAnswer: inputValue.trim(),
          correctAnswer:
            typingType === 'pinyin'
              ? currentItem.pinyin
              : typingType === 'meaning'
                ? currentItem.meaning
                : currentItem.hanzi,
          kind: 'vocab',
          sourceItem: currentItem,
        },
      ]);
    }
  };

  const summary: SessionSummaryData = useMemo(
    () => ({
      modeLabel:
        typingType === 'pinyin'
          ? 'Gõ Pinyin'
          : typingType === 'meaning'
            ? 'Gõ Nghĩa tiếng Việt'
            : 'Gõ Hán tự (Việt → Hán)',
      totalQuestions: queue.length,
      correctCount,
      earnedPoints,
      mistakes,
    }),
    [typingType, queue.length, correctCount, earnedPoints, mistakes]
  );

  if (filteredVocab.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto">
        <h2 className="text-lg font-semibold text-slate-900">
          Chưa có từ vựng trong bộ lọc hiện tại
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Hãy chọn bộ lọc khác hoặc thêm từ vựng mới ở Kho Dữ Liệu.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <SessionSummary
        summary={summary}
        showPinyin={showPinyin}
        onRetryMistakes={() =>
          startSession(mistakes.map((m) => m.sourceItem as VocabItem))
        }
        onStartNewSession={() => startSession()}
      />
    );
  }

  if (!currentItem) return null;

  const progressPercent = Math.round(
    ((currentIndex + (checkedResult ? 1 : 0)) / queue.length) * 100
  );

  const earnedStepPoints = typingType === 'hanzi' ? 15 : 12;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Chế độ gõ"
          className="inline-flex p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
        >
          <button
            type="button"
            onClick={() => {
              setTypingType('pinyin');
              startSession();
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
              typingType === 'pinyin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gõ Pinyin
          </button>
          <button
            type="button"
            onClick={() => {
              setTypingType('meaning');
              startSession();
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
              typingType === 'meaning'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gõ Nghĩa tiếng Việt
          </button>
          <button
            type="button"
            onClick={() => {
              setTypingType('hanzi');
              startSession();
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
              typingType === 'hanzi'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gõ Hán tự
          </button>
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

      {/* Prompt Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            <span>{currentItem.level}</span>
            <span aria-hidden="true"> · </span>
            <span>
              {typingType === 'pinyin'
                ? 'Chấp nhận Pinyin có dấu (àiqíng) hoặc không dấu (aiqing)'
                : typingType === 'meaning'
                  ? 'Nhập nghĩa tiếng Việt của từ'
                  : 'Nhìn nghĩa tiếng Việt và gõ chữ Hán (không hiển thị Pinyin)'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!showPinyin && typingType !== 'pinyin' && (
              <button
                type="button"
                onClick={() => setHintPinyin((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[36px]"
              >
                {hintPinyin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{hintPinyin ? 'Ẩn gợi ý Pinyin' : 'Xem gợi ý Pinyin'}</span>
              </button>
            )}
            {(typingType !== 'hanzi' || checkedResult !== null) && (
              <button
                type="button"
                onClick={() => speakChinese(currentItem.hanzi)}
                aria-label="Nghe phát âm"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[36px]"
              >
                <Volume2 className="w-4 h-4" />
                <span>Nghe</span>
              </button>
            )}
          </div>
        </div>

        <div className="my-7 text-center">
          {typingType === 'hanzi' ? (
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
          ) : (
            <>
              <div className="font-hanzi text-5xl sm:text-6xl font-semibold text-slate-900">
                {currentItem.hanzi}
              </div>
              {typingType === 'pinyin' ? (
                <div className="mt-3 text-base text-slate-600 font-medium">
                  {currentItem.meaning}
                </div>
              ) : (
                (showPinyin || hintPinyin) && (
                  <div className="mt-3 text-lg text-slate-500 font-medium">
                    {currentItem.pinyin}
                  </div>
                )
              )}
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              disabled={checkedResult !== null}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={
                typingType === 'pinyin'
                  ? 'Ví dụ: xingfu hoặc xìngfú...'
                  : typingType === 'meaning'
                    ? 'Nhập nghĩa tiếng Việt...'
                    : 'Gõ chữ Hán tương ứng...'
              }
              className={`flex-1 px-4 py-3 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:font-sans placeholder:text-base placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-red-700 disabled:bg-slate-50 ${
                typingType === 'hanzi' ? 'font-hanzi text-xl' : 'text-base'
              }`}
            />
            {checkedResult === null ? (
              <button
                type="submit"
                disabled={!inputValue.trim()}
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
                  {currentIndex + 1 >= queue.length ? 'Tổng kết' : 'Tiếp theo'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>

        {checkedResult !== null && (
          <div className="mt-5 space-y-3">
            <div
              className={`p-4 rounded-lg border flex items-center gap-3 ${
                checkedResult === 'correct'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {checkedResult === 'correct' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-red-700 shrink-0" />
              )}
              <div className="text-sm">
                <span className="font-semibold">
                  {checkedResult === 'correct'
                    ? `Chính xác! +${earnedStepPoints} điểm.`
                    : 'Chưa đúng.'}
                </span>{' '}
                <span>
                  Đáp án chuẩn:{' '}
                  <strong className="font-hanzi text-base">{currentItem.hanzi}</strong> ·{' '}
                  <strong>{currentItem.pinyin}</strong> · {currentItem.meaning}
                </span>
              </div>
            </div>

            {currentItem.exampleHanzi && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-hanzi text-base text-slate-900 font-medium">
                    {currentItem.exampleHanzi}
                  </div>
                  {(showPinyin || hintPinyin) && currentItem.examplePinyin && (
                    <div className="text-xs text-slate-500">
                      {currentItem.examplePinyin}
                    </div>
                  )}
                  <div className="text-sm text-slate-700">
                    {currentItem.exampleMeaning}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => speakChinese(currentItem.exampleHanzi)}
                  aria-label="Nghe câu ví dụ"
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
