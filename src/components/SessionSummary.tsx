import { CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { SessionSummaryData } from '../types';
import { speakChinese } from '../utils/speech';

interface SessionSummaryProps {
  summary: SessionSummaryData;
  showPinyin: boolean;
  onRetryMistakes: () => void;
  onStartNewSession: () => void;
}

export default function SessionSummary({
  summary,
  showPinyin,
  onRetryMistakes,
  onStartNewSession,
}: SessionSummaryProps) {
  const accuracy =
    summary.totalQuestions > 0
      ? Math.round((summary.correctCount / summary.totalQuestions) * 100)
      : 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Tổng kết phiên luyện tập · {summary.modeLabel}
          </p>
          <h2 className="text-2xl font-bold text-slate-900 mt-1">
            {accuracy >= 80
              ? 'Kết quả xuất sắc!'
              : accuracy >= 50
                ? 'Tiến bộ rất tốt!'
                : 'Hãy ôn kỹ lại các câu sai nhé!'}
          </h2>
        </div>

        <div className="flex items-center gap-6 tabular-nums">
          <div>
            <div className="text-xs text-slate-500">Độ chính xác</div>
            <div className="text-2xl font-bold text-slate-900">{accuracy}%</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Số câu đúng</div>
            <div className="text-2xl font-bold text-emerald-700">
              {summary.correctCount}/{summary.totalQuestions}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Điểm cộng</div>
            <div className="text-2xl font-bold text-red-700">+{summary.earnedPoints}</div>
          </div>
          {typeof summary.durationSeconds === 'number' && (
            <div>
              <div className="text-xs text-slate-500">Thời gian</div>
              <div className="text-2xl font-bold text-slate-900">
                {summary.durationSeconds}s
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3 mt-6">
        {summary.mistakes.length > 0 && (
          <button
            type="button"
            onClick={onRetryMistakes}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 transition-colors cursor-pointer min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Luyện lại ngay các câu sai ({summary.mistakes.length})</span>
          </button>
        )}
        <button
          type="button"
          onClick={onStartNewSession}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer min-h-[44px]"
        >
          <span>Làm phiên mới</span>
        </button>
      </div>

      {/* Mistakes List */}
      <div className="mt-8">
        {summary.mistakes.length === 0 ? (
          <div className="flex items-center gap-3 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span className="text-sm font-medium">
              Hoàn hảo! Bạn không làm sai câu nào trong phiên này.
            </span>
          </div>
        ) : (
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Danh sách các mục cần ghi nhớ ({summary.mistakes.length})
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {summary.mistakes.map((m, index) => (
                <div
                  key={`${m.id}-${index}`}
                  className="p-4 bg-white flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span className="font-hanzi text-lg font-semibold text-slate-900">
                        {m.hanzi}
                      </span>
                      {showPinyin && (
                        <span className="text-sm text-slate-500">{m.pinyin}</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 pl-6">
                      Nghĩa đúng: <span className="font-medium">{m.meaning}</span>
                    </p>
                    {m.userAnswer && (
                      <p className="text-xs text-red-700 pl-6">
                        Bạn đã chọn/nhập: {m.userAnswer}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakChinese(m.hanzi)}
                    aria-label={`Nghe phát âm ${m.hanzi}`}
                    className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
