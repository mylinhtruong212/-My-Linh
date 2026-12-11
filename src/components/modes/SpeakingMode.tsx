import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { QA_PROMPTS } from '../../data/hskSentences';
import { MistakeItem, SentenceItem, SessionSummaryData, VocabItem } from '../../types';
import { diffHanzi, HanziDiffResult } from '../../utils/pinyin';
import { shuffleArray } from '../../utils/shuffle';
import {
  getSpeechRecognitionCtor,
  speakChinese,
  SpeechRecognitionLike,
} from '../../utils/speech';
import SessionSummary from '../SessionSummary';

interface SpeakingModeProps {
  filteredVocab: VocabItem[];
  filteredSentences: SentenceItem[];
  showPinyin: boolean;
  onRecordAnswer: (isCorrect: boolean, points: number) => void;
}

type SpeakSubMode = 'shadowing' | 'qa';
type ShadowSource = 'vocab' | 'sentence';

interface ShadowItem {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  level: string;
  kind: 'vocab' | 'sentence';
  raw: VocabItem | SentenceItem;
}

function toShadowItems(
  source: ShadowSource,
  vocab: VocabItem[],
  sentences: SentenceItem[]
): ShadowItem[] {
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

export default function SpeakingMode({
  filteredVocab,
  filteredSentences,
  showPinyin,
  onRecordAnswer,
}: SpeakingModeProps) {
  const [subMode, setSubMode] = useState<SpeakSubMode>('shadowing');
  const [shadowSource, setShadowSource] = useState<ShadowSource>('sentence');

  // Shadowing session state
  const [queue, setQueue] = useState<ShadowItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [spokenText, setSpokenText] = useState('');
  const [diffResult, setDiffResult] = useState<HanziDiffResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [earnedPoints, setEarnedPoints] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [finished, setFinished] = useState(false);

  // Q&A Reflex state
  const [qaIndex, setQaIndex] = useState(0);
  const [qaTranscript, setQaTranscript] = useState('');
  const [showSampleAnswer, setShowSampleAnswer] = useState(false);
  const [hintPinyin, setHintPinyin] = useState(false);

  // Mic recognition state
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [manualFallback, setManualFallback] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const isSpeechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  const activeShadowPool = useMemo(
    () => toShadowItems(shadowSource, filteredVocab, filteredSentences),
    [shadowSource, filteredVocab, filteredSentences]
  );

  const startShadowSession = useCallback(
    (customItems?: ShadowItem[]) => {
      const pool = customItems && customItems.length > 0 ? customItems : activeShadowPool;
      const picked = shuffleArray(pool).slice(0, Math.min(10, pool.length));
      setQueue(picked);
      setCurrentIndex(0);
      setSpokenText('');
      setDiffResult(null);
      setHintPinyin(false);
      setCorrectCount(0);
      setEarnedPoints(0);
      setMistakes([]);
      setFinished(false);
      setMicError(null);
      setManualFallback('');
    },
    [activeShadowPool]
  );

  useEffect(() => {
    startShadowSession();
  }, [startShadowSession]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const currentShadow = queue[currentIndex];
  const currentQa = QA_PROMPTS[qaIndex % QA_PROMPTS.length];

  const evaluateShadowTranscript = useCallback(
    (transcript: string) => {
      if (!currentShadow || !transcript.trim()) return;
      const res = diffHanzi(currentShadow.hanzi, transcript);
      setSpokenText(transcript);
      setDiffResult(res);

      const passed = res.accuracy >= 70;
      if (passed) {
        setCorrectCount((c) => c + 1);
        const pts = res.accuracy >= 90 ? 15 : 10;
        setEarnedPoints((p) => p + pts);
        onRecordAnswer(true, pts);
      } else {
        onRecordAnswer(false, 0);
        setMistakes((prev) => {
          if (prev.some((m) => m.id === currentShadow.id)) return prev;
          return [
            ...prev,
            {
              id: currentShadow.id,
              hanzi: currentShadow.hanzi,
              pinyin: currentShadow.pinyin,
              meaning: currentShadow.meaning,
              userAnswer: `${transcript} (${res.accuracy}%)`,
              correctAnswer: currentShadow.hanzi,
              kind: currentShadow.kind,
              sourceItem: currentShadow.raw,
            },
          ];
        });
      }
    },
    [currentShadow, onRecordAnswer]
  );

  const startRecording = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError(
        'Trình duyệt hiện tại chưa hỗ trợ Web Speech Recognition (zh-CN). Hãy dùng Chrome hoặc Edge trên máy tính/Android, hoặc nhập câu tiếng Trung bên dưới để kiểm tra so khớp.'
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setMicError(null);

    try {
      const rec = new Ctor();
      rec.lang = 'zh-CN';
      rec.continuous = false;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (subMode === 'shadowing') {
          evaluateShadowTranscript(transcript);
        } else {
          setQaTranscript(transcript);
          setShowSampleAnswer(true);
          onRecordAnswer(true, 10);
        }
      };

      rec.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicError(
            'Trình duyệt đã từ chối quyền Micro. Vui lòng cấp quyền Micro để chấm điểm phát âm.'
          );
        } else if (event.error === 'no-speech') {
          setMicError('Chưa nghe thấy giọng nói. Hãy bấm Micro và đọc rõ hơn.');
        } else {
          setMicError(`Lỗi nhận diện giọng nói (${event.error}). Hãy thử lại.`);
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
      setMicError('Không thể khởi động Micro. Vui lòng kiểm tra thiết bị thu âm.');
    }
  };

  const handleNextShadow = () => {
    if (currentIndex + 1 >= queue.length) {
      setFinished(true);
      return;
    }
    setCurrentIndex((i) => i + 1);
    setSpokenText('');
    setDiffResult(null);
    setHintPinyin(false);
    setMicError(null);
    setManualFallback('');
  };

  const handleNextQa = () => {
    setQaIndex((i) => (i + 1) % QA_PROMPTS.length);
    setQaTranscript('');
    setShowSampleAnswer(false);
    setHintPinyin(false);
    setMicError(null);
    setManualFallback('');
    const nextPrompt = QA_PROMPTS[(qaIndex + 1) % QA_PROMPTS.length];
    setTimeout(() => speakChinese(nextPrompt.questionHanzi, 0.95), 150);
  };

  const summary: SessionSummaryData = useMemo(
    () => ({
      modeLabel: `Luyện nói Đọc theo mẫu (${
        shadowSource === 'vocab' ? 'Từ vựng' : 'Câu dài HSK 4'
      })`,
      totalQuestions: queue.length,
      correctCount,
      earnedPoints,
      mistakes,
    }),
    [shadowSource, queue.length, correctCount, earnedPoints, mistakes]
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Sub-mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              recognitionRef.current?.abort();
              setIsListening(false);
              setSubMode('shadowing');
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
              subMode === 'shadowing'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Đọc theo mẫu (Chấm điểm %)
          </button>
          <button
            type="button"
            onClick={() => {
              recognitionRef.current?.abort();
              setIsListening(false);
              setSubMode('qa');
            }}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
              subMode === 'qa'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Phản xạ Hỏi - Đáp
          </button>
        </div>

        {subMode === 'shadowing' && !finished && queue.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setShadowSource('vocab')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[32px] ${
                  shadowSource === 'vocab'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Từ vựng
              </button>
              <button
                type="button"
                onClick={() => setShadowSource('sentence')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[32px] ${
                  shadowSource === 'sentence'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Câu dài HSK 4
              </button>
            </div>
            <span className="text-sm font-medium text-slate-600 tabular-nums">
              {currentIndex + 1} / {queue.length}
            </span>
          </div>
        )}
      </div>

      {/* Mode 5A: Shadowing */}
      {subMode === 'shadowing' && (
        <>
          {activeShadowPool.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm text-slate-600">
                Chưa có mục nào trong bộ lọc hiện tại cho phần luyện đọc.
              </p>
            </div>
          ) : finished ? (
            <SessionSummary
              summary={summary}
              showPinyin={showPinyin}
              onRetryMistakes={() => {
                const retryItems: ShadowItem[] = mistakes.map((m) => ({
                  id: m.id,
                  hanzi: m.hanzi,
                  pinyin: m.pinyin,
                  meaning: m.meaning,
                  level: 'Ôn lại',
                  kind: m.kind,
                  raw: m.sourceItem,
                }));
                startShadowSession(retryItems);
              }}
              onStartNewSession={() => startShadowSession()}
            />
          ) : (
            currentShadow && (
              <>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-700 transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        ((currentIndex + (diffResult ? 1 : 0)) / queue.length) * 100
                      )}%`,
                    }}
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">
                      {currentShadow.level} · Nghe mẫu rồi bấm Micro đọc lại
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {!showPinyin && (
                        <button
                          type="button"
                          onClick={() => setHintPinyin((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[38px]"
                        >
                          {hintPinyin ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                          <span>{hintPinyin ? 'Ẩn gợi ý Pinyin' : 'Xem gợi ý Pinyin'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => speakChinese(currentShadow.hanzi, 0.9)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[38px]"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Nghe giọng mẫu</span>
                      </button>
                    </div>
                  </div>

                  {/* Target Sentence / Word */}
                  <div className="py-4 text-center space-y-2.5">
                    {diffResult ? (
                      <div className="font-hanzi text-2xl sm:text-3xl font-semibold leading-relaxed flex flex-wrap justify-center gap-1">
                        {diffResult.chars.map((c, idx) => (
                          <span
                            key={idx}
                            className={
                              c.matched
                                ? 'text-emerald-700'
                                : 'text-red-600 underline decoration-red-400 underline-offset-4'
                            }
                          >
                            {c.char}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div
                        className={`font-hanzi font-semibold text-slate-900 leading-relaxed ${
                          shadowSource === 'vocab'
                            ? 'text-4xl sm:text-5xl'
                            : 'text-2xl sm:text-3xl'
                        }`}
                      >
                        {currentShadow.hanzi}
                      </div>
                    )}

                    {(showPinyin || hintPinyin) && (
                      <div className="text-sm sm:text-base text-slate-500">
                        {currentShadow.pinyin}
                      </div>
                    )}
                    <div className="text-sm text-slate-700 font-medium">
                      {currentShadow.meaning}
                    </div>
                  </div>

                  {/* Microphone Button */}
                  <div className="flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={startRecording}
                      className={`inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl font-semibold text-sm transition-all cursor-pointer min-h-[52px] ${
                        isListening
                          ? 'bg-red-700 text-white ring-4 ring-red-200'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="w-5 h-5" />
                          <span>Đang thu âm... Bấm để dừng</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-5 h-5 text-red-400" />
                          <span>Bấm Micro để đọc (zh-CN)</span>
                        </>
                      )}
                    </button>

                    {!isSpeechSupported && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
                        Trình duyệt của bạn không hỗ trợ Web Speech Recognition. Bạn có
                        thể dùng Chrome/Edge hoặc nhập chữ Hán để kiểm tra thử bên dưới.
                      </p>
                    )}
                  </div>

                  {micError && (
                    <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900">
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                      <span>{micError}</span>
                    </div>
                  )}

                  {/* Fallback manual input when mic unavailable */}
                  {!isSpeechSupported && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={manualFallback}
                        onChange={(e) => setManualFallback(e.target.value)}
                        placeholder="Nhập chữ Hán để kiểm tra đối chiếu..."
                        className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-hanzi"
                      />
                      <button
                        type="button"
                        onClick={() => evaluateShadowTranscript(manualFallback)}
                        className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Chấm điểm
                      </button>
                    </div>
                  )}

                  {/* Scoring Result */}
                  {diffResult && (
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <div
                        className={`p-4 rounded-lg border flex flex-wrap items-center justify-between gap-4 ${
                          diffResult.accuracy >= 70
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : 'bg-red-50 border-red-200 text-red-950'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-sm font-semibold">
                            {diffResult.accuracy >= 70 ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                            ) : (
                              <XCircle className="w-5 h-5 text-red-700" />
                            )}
                            <span>
                              {diffResult.accuracy >= 70
                                ? 'Phát âm đạt chuẩn!'
                                : 'Cần luyện thêm các chữ màu đỏ'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-700">
                            Hệ thống nghe được:{' '}
                            <span className="font-hanzi text-sm font-medium">
                              “{spokenText}”
                            </span>
                          </div>
                        </div>

                        <div className="text-right tabular-nums">
                          <div className="text-xs text-slate-600">Độ chính xác</div>
                          <div className="text-2xl font-bold">{diffResult.accuracy}%</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setDiffResult(null);
                            setSpokenText('');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer min-h-[44px]"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>Đọc lại câu này</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleNextShadow}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
                        >
                          <span>
                            {currentIndex + 1 >= queue.length
                              ? 'Xem tổng kết'
                              : 'Câu tiếp theo'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )
          )}
        </>
      )}

      {/* Mode 5B: Phản xạ Hỏi - Đáp */}
      {subMode === 'qa' && currentQa && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Chủ đề: {currentQa.topic} · Câu hỏi {(qaIndex % QA_PROMPTS.length) + 1} /{' '}
              {QA_PROMPTS.length}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {!showPinyin && (
                <button
                  type="button"
                  onClick={() => setHintPinyin((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer min-h-[38px]"
                >
                  {hintPinyin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{hintPinyin ? 'Ẩn gợi ý Pinyin' : 'Xem gợi ý Pinyin'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => speakChinese(currentQa.questionHanzi, 0.95)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer min-h-[38px]"
              >
                <Volume2 className="w-4 h-4" />
                <span>Máy đọc câu hỏi</span>
              </button>
            </div>
          </div>

          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <div className="text-xs font-semibold text-slate-500">Câu hỏi phỏng vấn</div>
            <div className="font-hanzi text-2xl font-semibold text-slate-900 leading-relaxed">
              {currentQa.questionHanzi}
            </div>
            {(showPinyin || hintPinyin) && (
              <div className="text-sm text-slate-500">{currentQa.questionPinyin}</div>
            )}
            <div className="text-sm text-slate-700">{currentQa.questionMeaning}</div>
          </div>

          <div className="flex flex-col items-center gap-3 py-2">
            <button
              type="button"
              onClick={startRecording}
              className={`inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl font-semibold text-sm transition-all cursor-pointer min-h-[52px] ${
                isListening
                  ? 'bg-red-700 text-white ring-4 ring-red-200'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-5 h-5" />
                  <span>Đang nghe câu trả lời... Bấm để dừng</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5 text-red-400" />
                  <span>Trả lời bằng Micro (zh-CN)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSampleAnswer((v) => !v)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
            >
              {showSampleAnswer
                ? 'Ẩn mẫu câu trả lời gợi ý'
                : 'Xem mẫu câu trả lời chuẩn HSK 4'}
            </button>
          </div>

          {micError && (
            <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-900">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{micError}</span>
            </div>
          )}

          {!isSpeechSupported && (
            <div className="flex gap-2">
              <input
                type="text"
                value={manualFallback}
                onChange={(e) => setManualFallback(e.target.value)}
                placeholder="Nhập câu trả lời tiếng Trung của bạn..."
                className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg font-hanzi"
              />
              <button
                type="button"
                onClick={() => {
                  if (!manualFallback.trim()) return;
                  setQaTranscript(manualFallback);
                  setShowSampleAnswer(true);
                  onRecordAnswer(true, 10);
                }}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Gửi câu trả lời
              </button>
            </div>
          )}

          {qaTranscript && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1.5">
              <div className="text-xs font-semibold text-emerald-800">
                Câu trả lời của bạn (đã nhận diện)
              </div>
              <div className="font-hanzi text-lg text-slate-900 font-medium">
                {qaTranscript}
              </div>
              <div className="text-xs text-emerald-800">
                Từ khóa HSK 4 gợi ý nên dùng: {currentQa.keywords.join(' · ')}
              </div>
            </div>
          )}

          {showSampleAnswer && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Mẫu câu trả lời chuẩn HSK 4
                </span>
                <button
                  type="button"
                  onClick={() => speakChinese(currentQa.sampleAnswerHanzi, 0.9)}
                  aria-label="Nghe mẫu câu trả lời"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Nghe mẫu</span>
                </button>
              </div>
              <div className="font-hanzi text-lg font-semibold text-slate-900">
                {currentQa.sampleAnswerHanzi}
              </div>
              {(showPinyin || hintPinyin) && (
                <div className="text-sm text-slate-500">
                  {currentQa.sampleAnswerPinyin}
                </div>
              )}
              <div className="text-sm text-slate-700">
                {currentQa.sampleAnswerMeaning}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleNextQa}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
            >
              <span>Câu hỏi tiếp theo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
