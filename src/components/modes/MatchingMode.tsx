import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Clock, Eye, EyeOff, RotateCcw, Volume2 } from 'lucide-react';
import { MistakeItem, SessionSummaryData, VocabItem } from '../../types';
import { shuffleArray } from '../../utils/shuffle';
import { speakChinese } from '../../utils/speech';
import SessionSummary from '../SessionSummary';

interface MatchingModeProps {
  filteredVocab: VocabItem[];
  showPinyin: boolean;
  onRecordAnswer: (isCorrect: boolean, points: number) => void;
}

interface MatchCard {
  uid: string;
  pairId: string;
  side: 'hanzi' | 'meaning';
  text: string;
  subtext?: string;
}

const ROUND_SIZE = 5;

export default function MatchingMode({
  filteredVocab,
  showPinyin,
  onRecordAnswer,
}: MatchingModeProps) {
  const [sessionItems, setSessionItems] = useState<VocabItem[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [hanziCards, setHanziCards] = useState<MatchCard[]>([]);
  const [meaningCards, setMeaningCards] = useState<MatchCard[]>([]);
  const [selectedHanzi, setSelectedHanzi] = useState<MatchCard | null>(null);
  const [selectedMeaning, setSelectedMeaning] = useState<MatchCard | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [errorPair, setErrorPair] = useState<{ hUid: string; mUid: string } | null>(
    null
  );
  const [mistakeMap, setMistakeMap] = useState<Map<string, VocabItem>>(new Map());
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [finished, setFinished] = useState(false);
  const [localHintPinyin, setLocalHintPinyin] = useState(false);

  const setupRound = useCallback((items: VocabItem[], rIndex: number) => {
    const slice = items.slice(rIndex * ROUND_SIZE, (rIndex + 1) * ROUND_SIZE);
    const left: MatchCard[] = shuffleArray(
      slice.map((item) => ({
        uid: `h-${item.id}`,
        pairId: item.id,
        side: 'hanzi',
        text: item.hanzi,
        subtext: item.pinyin,
      }))
    );
    const right: MatchCard[] = shuffleArray(
      slice.map((item) => ({
        uid: `m-${item.id}`,
        pairId: item.id,
        side: 'meaning',
        text: item.meaning,
      }))
    );
    setHanziCards(left);
    setMeaningCards(right);
    setSelectedHanzi(null);
    setSelectedMeaning(null);
    setErrorPair(null);
  }, []);

  const startSession = useCallback(
    (customPool?: VocabItem[]) => {
      const source = customPool && customPool.length > 0 ? customPool : filteredVocab;
      const chosen = shuffleArray(source).slice(0, Math.min(10, source.length));
      setSessionItems(chosen);
      setRoundIndex(0);
      setMatchedIds(new Set());
      setMistakeMap(new Map());
      setEarnedPoints(0);
      setElapsedSeconds(0);
      setFinished(false);
      setupRound(chosen, 0);
    },
    [filteredVocab, setupRound]
  );

  useEffect(() => {
    startSession();
  }, [startSession]);

  // Live seconds timer
  useEffect(() => {
    if (finished || sessionItems.length === 0) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, sessionItems.length]);

  const evaluatePair = (hCard: MatchCard, mCard: MatchCard) => {
    if (hCard.pairId === mCard.pairId) {
      speakChinese(hCard.text);
      const nextMatched = new Set(matchedIds);
      nextMatched.add(hCard.pairId);
      setMatchedIds(nextMatched);
      setSelectedHanzi(null);
      setSelectedMeaning(null);
      setEarnedPoints((p) => p + 10);
      onRecordAnswer(true, 10);

      // Check if current round is complete
      const roundTargetEnd = Math.min(
        (roundIndex + 1) * ROUND_SIZE,
        sessionItems.length
      );
      if (nextMatched.size >= sessionItems.length) {
        setTimeout(() => setFinished(true), 350);
      } else if (nextMatched.size >= roundTargetEnd) {
        const nextRound = roundIndex + 1;
        setTimeout(() => {
          setRoundIndex(nextRound);
          setupRound(sessionItems, nextRound);
        }, 420);
      }
    } else {
      // Mismatch shake
      setErrorPair({ hUid: hCard.uid, mUid: mCard.uid });
      onRecordAnswer(false, 0);

      const hVocab = sessionItems.find((v) => v.id === hCard.pairId);
      if (hVocab) {
        setMistakeMap((prev) => {
          const copy = new Map(prev);
          copy.set(hVocab.id, hVocab);
          return copy;
        });
      }

      setTimeout(() => {
        setErrorPair(null);
        setSelectedHanzi(null);
        setSelectedMeaning(null);
      }, 450);
    }
  };

  const handleCardClick = (card: MatchCard) => {
    if (matchedIds.has(card.pairId) || errorPair) return;

    if (card.side === 'hanzi') {
      speakChinese(card.text);
      if (selectedHanzi?.uid === card.uid) {
        setSelectedHanzi(null);
        return;
      }
      setSelectedHanzi(card);
      if (selectedMeaning) {
        evaluatePair(card, selectedMeaning);
      }
    } else {
      if (selectedMeaning?.uid === card.uid) {
        setSelectedMeaning(null);
        return;
      }
      setSelectedMeaning(card);
      if (selectedHanzi) {
        evaluatePair(selectedHanzi, card);
      }
    }
  };

  const summary: SessionSummaryData = useMemo(() => {
    const mistakes: MistakeItem[] = Array.from(mistakeMap.values()).map((item) => ({
      id: item.id,
      hanzi: item.hanzi,
      pinyin: item.pinyin,
      meaning: item.meaning,
      correctAnswer: item.meaning,
      kind: 'vocab',
      sourceItem: item,
    }));
    const correctCount = Math.max(0, sessionItems.length - mistakes.length);
    return {
      modeLabel: 'Ghép thẻ tốc độ',
      totalQuestions: sessionItems.length,
      correctCount,
      earnedPoints,
      durationSeconds: elapsedSeconds,
      mistakes,
    };
  }, [mistakeMap, sessionItems, earnedPoints, elapsedSeconds]);

  if (filteredVocab.length < 2) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-2xl mx-auto">
        <h2 className="text-lg font-semibold text-slate-900">
          Cần ít nhất 2 từ vựng để chơi ghép thẻ
        </h2>
        <p className="text-sm text-slate-600 mt-2">
          Hãy chọn bộ lọc cấp độ rộng hơn hoặc thêm từ vựng trong Kho Dữ Liệu.
        </p>
      </div>
    );
  }

  if (finished) {
    return (
      <SessionSummary
        summary={summary}
        showPinyin={showPinyin}
        onRetryMistakes={() => startSession(Array.from(mistakeMap.values()))}
        onStartNewSession={() => startSession()}
      />
    );
  }

  const totalRounds = Math.ceil(sessionItems.length / ROUND_SIZE);
  const progressPercent =
    sessionItems.length > 0
      ? Math.round((matchedIds.size / sessionItems.length) * 100)
      : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm text-slate-600 tabular-nums">
          <span>
            Lượt {roundIndex + 1}/{totalRounds}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Đã ghép: <strong className="text-slate-900">{matchedIds.size}</strong> /{' '}
            {sessionItems.length} cặp
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <Clock className="w-4 h-4 text-red-700" />
            {elapsedSeconds}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!showPinyin && (
            <button
              type="button"
              onClick={() => setLocalHintPinyin((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[38px]"
            >
              {localHintPinyin ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
              <span>{localHintPinyin ? 'Ẩn gợi ý Pinyin' : 'Gợi ý Pinyin'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => startSession()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[38px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Xáo trộn lại</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-red-700 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Matching Grid */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7">
        <p className="text-xs text-slate-500 mb-4">
          Chọn một thẻ Chữ Hán bên trái và thẻ Nghĩa tiếng Việt tương ứng bên phải.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Left Column: Hanzi */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-500 px-1">Chữ Hán</div>
            {hanziCards.map((card) => {
              const isMatched = matchedIds.has(card.pairId);
              const isSelected = selectedHanzi?.uid === card.uid;
              const isError = errorPair?.hUid === card.uid;

              let style =
                'bg-white border-slate-200 text-slate-900 hover:border-slate-400 hover:bg-slate-50';
              if (isMatched) {
                style =
                  'bg-emerald-50 border-emerald-300 text-emerald-700 opacity-55 cursor-default';
              } else if (isError) {
                style = 'bg-red-50 border-red-500 text-red-900 animate-shake';
              } else if (isSelected) {
                style = 'bg-slate-900 border-slate-900 text-white';
              }

              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleCardClick(card)}
                  className={`w-full p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer min-h-[68px] ${style}`}
                >
                  <div>
                    <div className="font-hanzi text-2xl font-semibold leading-tight">
                      {card.text}
                    </div>
                    {(showPinyin || localHintPinyin) && card.subtext && (
                      <div
                        className={`text-xs mt-1 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {card.subtext}
                      </div>
                    )}
                  </div>
                  {isMatched ? (
                    <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <Volume2
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Column: Meaning */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-500 px-1">
              Nghĩa tiếng Việt
            </div>
            {meaningCards.map((card) => {
              const isMatched = matchedIds.has(card.pairId);
              const isSelected = selectedMeaning?.uid === card.uid;
              const isError = errorPair?.mUid === card.uid;

              let style =
                'bg-white border-slate-200 text-slate-900 hover:border-slate-400 hover:bg-slate-50';
              if (isMatched) {
                style =
                  'bg-emerald-50 border-emerald-300 text-emerald-700 opacity-55 cursor-default';
              } else if (isError) {
                style = 'bg-red-50 border-red-500 text-red-900 animate-shake';
              } else if (isSelected) {
                style = 'bg-red-700 border-red-700 text-white';
              }

              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={isMatched}
                  onClick={() => handleCardClick(card)}
                  className={`w-full p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer min-h-[68px] ${style}`}
                >
                  <span className="text-sm sm:text-base font-medium leading-snug">
                    {card.text}
                  </span>
                  {isMatched && <Check className="w-5 h-5 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
