import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCw,
  Shuffle,
  Volume2,
} from 'lucide-react';
import { MasteryStatus, VocabItem } from '../../types';
import { shuffleArray } from '../../utils/shuffle';
import { speakChinese } from '../../utils/speech';

interface FlashcardModeProps {
  filteredVocab: VocabItem[];
  showPinyin: boolean;
  masteryMap: Record<string, MasteryStatus>;
  onSetMastery: (id: string, status: MasteryStatus) => void;
}

type DeckFilter = 'all' | 'review' | 'known';

export default function FlashcardMode({
  filteredVocab,
  showPinyin,
  masteryMap,
  onSetMastery,
}: FlashcardModeProps) {
  const [deckFilter, setDeckFilter] = useState<DeckFilter>('all');
  const [deck, setDeck] = useState<VocabItem[]>([]);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [hintPinyin, setHintPinyin] = useState(false);

  const eligibleItems = useMemo(() => {
    return filteredVocab.filter((item) => {
      const status = masteryMap[item.id] ?? 'new';
      if (deckFilter === 'review') return status === 'review';
      if (deckFilter === 'known') return status === 'known';
      return true;
    });
  }, [filteredVocab, masteryMap, deckFilter]);

  useEffect(() => {
    setDeck(eligibleItems);
    setIndex(0);
    setIsFlipped(false);
    setHintPinyin(false);
  }, [eligibleItems]);

  const currentCard = deck[index];

  const goPrev = useCallback(() => {
    if (deck.length === 0) return;
    setIsFlipped(false);
    setHintPinyin(false);
    setIndex((i) => (i - 1 + deck.length) % deck.length);
  }, [deck.length]);

  const goNext = useCallback(() => {
    if (deck.length === 0) return;
    setIsFlipped(false);
    setHintPinyin(false);
    setIndex((i) => (i + 1) % deck.length);
  }, [deck.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.code === 'ArrowRight') {
        goNext();
      } else if (e.code === 'ArrowLeft') {
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const handleMark = (status: MasteryStatus) => {
    if (!currentCard) return;
    onSetMastery(currentCard.id, status);
    if (deck.length > 1) {
      setIsFlipped(false);
      setHintPinyin(false);
      setIndex((i) => (i + 1) % deck.length);
    }
  };

  const knownCount = useMemo(
    () => filteredVocab.filter((v) => masteryMap[v.id] === 'known').length,
    [filteredVocab, masteryMap]
  );
  const reviewCount = useMemo(
    () => filteredVocab.filter((v) => masteryMap[v.id] === 'review').length,
    [filteredVocab, masteryMap]
  );

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Deck Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setDeckFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[34px] ${
              deckFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tất cả ({filteredVocab.length})
          </button>
          <button
            type="button"
            onClick={() => setDeckFilter('review')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[34px] ${
              deckFilter === 'review'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cần ôn lại ({reviewCount})
          </button>
          <button
            type="button"
            onClick={() => setDeckFilter('known')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[34px] ${
              deckFilter === 'known'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Đã thuộc ({knownCount})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setDeck((d) => shuffleArray(d));
            setIndex(0);
            setIsFlipped(false);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[34px]"
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>Xáo thẻ</span>
        </button>
      </div>

      {!currentCard ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">
            Không có thẻ nào trong nhóm này
          </p>
          <p className="text-sm text-slate-500">
            Hãy chuyển về tab “Tất cả” hoặc đánh dấu thẻ khi học.
          </p>
        </div>
      ) : (
        <>
          {/* Progress */}
          <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
            <span>
              Thẻ {index + 1} / {deck.length} · {currentCard.level}
            </span>
            <span>
              Trạng thái:{' '}
              <strong className="text-slate-800">
                {masteryMap[currentCard.id] === 'known'
                  ? 'Đã thuộc'
                  : masteryMap[currentCard.id] === 'review'
                    ? 'Cần ôn lại'
                    : 'Chưa học'}
              </strong>
            </span>
          </div>

          {/* 3D Flip Card */}
          <div
            onClick={() => setIsFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setIsFlipped((f) => !f);
            }}
            role="button"
            tabIndex={0}
            aria-label="Nhấn để lật thẻ Flashcard"
            className="perspective-1200 cursor-pointer select-none focus:outline-none"
          >
            <div
              className={`relative w-full h-[340px] sm:h-[360px] transition-transform duration-500 preserve-3d ${
                isFlipped ? 'rotate-y-180' : ''
              }`}
            >
              {/* Front Face */}
              <div className="absolute inset-0 backface-hidden bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    Mặt trước · Chạm để lật
                  </span>
                  <div className="flex items-center gap-1.5">
                    {!showPinyin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHintPinyin((v) => !v);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer min-h-[36px]"
                      >
                        {hintPinyin ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{hintPinyin ? 'Ẩn Pinyin' : 'Gợi ý Pinyin'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakChinese(currentCard.hanzi);
                      }}
                      aria-label="Nghe phát âm"
                      className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-center space-y-3">
                  <div className="font-hanzi text-5xl sm:text-6xl font-semibold text-slate-900">
                    {currentCard.hanzi}
                  </div>
                  {(showPinyin || hintPinyin) && (
                    <div className="text-xl text-slate-500 font-medium">
                      {currentCard.pinyin}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Phím Space để lật thẻ</span>
                </div>
              </div>

              {/* Back Face */}
              <div className="absolute inset-0 backface-hidden rotate-y-180 bg-slate-900 text-white border border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-400">
                    {currentCard.hanzi}
                    {(showPinyin || hintPinyin) ? ` · ${currentCard.pinyin}` : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {!showPinyin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setHintPinyin((v) => !v);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors cursor-pointer"
                      >
                        {hintPinyin ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{hintPinyin ? 'Ẩn Pinyin' : 'Gợi ý Pinyin'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakChinese(currentCard.exampleHanzi || currentCard.hanzi);
                      }}
                      aria-label="Nghe câu ví dụ"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Nghe ví dụ</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4 text-center">
                  <div className="text-2xl sm:text-3xl font-bold text-white text-balance">
                    {currentCard.meaning}
                  </div>

                  {currentCard.exampleHanzi && (
                    <div className="pt-3 border-t border-slate-800 space-y-1">
                      <div className="font-hanzi text-base sm:text-lg text-slate-100">
                        {currentCard.exampleHanzi}
                      </div>
                      {(showPinyin || hintPinyin) && currentCard.examplePinyin && (
                        <div className="text-xs text-slate-400">
                          {currentCard.examplePinyin}
                        </div>
                      )}
                      <div className="text-sm text-slate-300">
                        {currentCard.exampleMeaning}
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-center text-xs text-slate-400">
                  Chạm để quay lại mặt trước
                </div>
              </div>
            </div>
          </div>

          {/* Navigation & Mastery Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Thẻ trước"
                className="p-2.5 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Thẻ tiếp theo"
                className="p-2.5 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
              <button
                type="button"
                onClick={() => handleMark('review')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-50 border border-amber-300 text-amber-900 text-sm font-semibold rounded-lg hover:bg-amber-100 transition-colors cursor-pointer min-h-[44px]"
              >
                <BookmarkCheck className="w-4 h-4" />
                <span>Cần ôn lại</span>
              </button>
              <button
                type="button"
                onClick={() => handleMark('known')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer min-h-[44px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Đã thuộc</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
