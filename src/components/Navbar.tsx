import { Award, Eye, EyeOff, Flame } from 'lucide-react';
import { LevelFilter } from '../types';

interface NavbarProps {
  levelFilter: LevelFilter;
  onChangeLevel: (level: LevelFilter) => void;
  showPinyin: boolean;
  onTogglePinyin: () => void;
  streak: number;
  score: number;
  customCount: number;
}

const LEVEL_OPTIONS: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'hsk1-3', label: 'HSK 1-3' },
  { value: 'hsk4', label: 'HSK 4' },
  { value: 'custom', label: 'Từ cá nhân' },
];

export default function Navbar({
  levelFilter,
  onChangeLevel,
  showPinyin,
  onTogglePinyin,
  streak,
  score,
  customCount,
}: NavbarProps) {
  return (
    <header className="bg-white border-b border-slate-200 md:sticky md:top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Brand Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            aria-hidden="true"
            className="w-9 h-9 rounded-lg bg-red-700 text-white flex items-center justify-center font-hanzi font-bold text-lg select-none"
          >
            汉
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            HánNgữ Master
          </span>
        </div>

        {/* Level Filter Segmented Control */}
        <div
          role="group"
          aria-label="Bộ lọc cấp độ"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
        >
          {LEVEL_OPTIONS.map((opt) => {
            const active = levelFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeLevel(opt.value)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
                {opt.value === 'custom' && customCount > 0 ? ` (${customCount})` : ''}
              </button>
            );
          })}
        </div>

        {/* Controls & Score Counters */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0 ml-auto md:ml-0">
          <button
            type="button"
            onClick={onTogglePinyin}
            aria-pressed={showPinyin}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
              showPinyin
                ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {showPinyin ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{showPinyin ? 'Gợi ý Pinyin: Bật' : 'Gợi ý Pinyin: Tắt'}</span>
          </button>

          <div className="flex items-center gap-3 text-sm text-slate-700 tabular-nums whitespace-nowrap shrink-0">
            <div
              className="flex items-center gap-1"
              title="Chuỗi trả lời đúng liên tiếp"
            >
              <Flame
                className={`w-4 h-4 ${streak > 0 ? 'text-amber-600' : 'text-slate-400'}`}
              />
              <span className="font-semibold text-slate-900">{streak}</span>
              <span className="hidden sm:inline text-xs text-slate-500">chuỗi</span>
            </div>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <div className="flex items-center gap-1" title="Tổng điểm tích lũy">
              <Award className="w-4 h-4 text-red-700" />
              <span className="font-semibold text-slate-900">{score}</span>
              <span className="hidden sm:inline text-xs text-slate-500">điểm</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
