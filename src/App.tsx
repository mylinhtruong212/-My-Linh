import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  Database,
  Download,
  ExternalLink,
  Headphones,
  Keyboard,
  Layers,
  ListChecks,
  Mic,
  X,
} from 'lucide-react';
import Navbar from './components/Navbar';
import DataVault from './components/DataVault';
import QuizMode from './components/modes/QuizMode';
import MatchingMode from './components/modes/MatchingMode';
import TypingMode from './components/modes/TypingMode';
import ListeningMode from './components/modes/ListeningMode';
import SpeakingMode from './components/modes/SpeakingMode';
import FlashcardMode from './components/modes/FlashcardMode';
import KhaoBaiMode from './components/modes/KhaoBaiMode';
import { DEFAULT_VOCAB } from './data/hskVocab';
import { DEFAULT_SENTENCES } from './data/hskSentences';
import {
  AppTab,
  LevelFilter,
  MasteryStatus,
  SentenceItem,
  VocabItem,
} from './types';
import { downloadStandaloneHtml } from './utils/exportHtml';
import {
  loadCustomSentences,
  loadCustomVocab,
  loadDeletedIds,
  loadEditedSentences,
  loadEditedVocab,
  loadMastery,
  loadShowPinyin,
  loadStats,
  saveCustomSentences,
  saveCustomVocab,
  saveDeletedIds,
  saveEditedSentences,
  saveEditedVocab,
  saveMastery,
  saveShowPinyin,
  saveStats,
  UserStats,
} from './utils/storage';

const TABS: { id: AppTab; label: string; icon: typeof ListChecks }[] = [
  { id: 'quiz', label: 'Trắc nghiệm', icon: ListChecks },
  { id: 'matching', label: 'Ghép thẻ', icon: Layers },
  { id: 'typing', label: 'Gõ Pinyin, Nghĩa & Hán tự', icon: Keyboard },
  { id: 'listening', label: 'Luyện Nghe', icon: Headphones },
  { id: 'speaking', label: 'Luyện Nói AI', icon: Mic },
  { id: 'flashcards', label: 'Flashcards 3D', icon: BookOpen },
  { id: 'khao', label: 'Khảo bài (Không Pinyin)', icon: ClipboardCheck },
  { id: 'vault', label: 'Kho Dữ Liệu', icon: Database },
];

function matchesLevelFilter(
  level: string,
  isCustom: boolean | undefined,
  filter: LevelFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'custom') return Boolean(isCustom) || level === 'Cá nhân';
  if (filter === 'hsk4') return level === 'HSK 4';
  if (filter === 'hsk1-3') {
    return level === 'HSK 1' || level === 'HSK 2' || level === 'HSK 3';
  }
  return true;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('quiz');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [showPinyin, setShowPinyin] = useState<boolean>(() => loadShowPinyin());

  const [customVocab, setCustomVocab] = useState<VocabItem[]>(() => loadCustomVocab());
  const [customSentences, setCustomSentences] = useState<SentenceItem[]>(() =>
    loadCustomSentences()
  );
  const [editedVocab, setEditedVocab] = useState<Record<string, VocabItem>>(() =>
    loadEditedVocab()
  );
  const [editedSentences, setEditedSentences] = useState<Record<string, SentenceItem>>(
    () => loadEditedSentences()
  );
  const [deletedIds, setDeletedIds] = useState<string[]>(() => loadDeletedIds());
  const [masteryMap, setMasteryMap] = useState<Record<string, MasteryStatus>>(() =>
    loadMastery()
  );
  const [stats, setStats] = useState<UserStats>(() => loadStats());
  const [isExportingHtml, setIsExportingHtml] = useState(false);
  const [exportedHtml, setExportedHtml] = useState<string | null>(null);
  const [exportBlobUrl, setExportBlobUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copiedHtml, setCopiedHtml] = useState(false);

  // Persist changes to LocalStorage
  useEffect(() => {
    saveShowPinyin(showPinyin);
  }, [showPinyin]);

  useEffect(() => {
    saveCustomVocab(customVocab);
  }, [customVocab]);

  useEffect(() => {
    saveCustomSentences(customSentences);
  }, [customSentences]);

  useEffect(() => {
    saveEditedVocab(editedVocab);
  }, [editedVocab]);

  useEffect(() => {
    saveEditedSentences(editedSentences);
  }, [editedSentences]);

  useEffect(() => {
    saveDeletedIds(deletedIds);
  }, [deletedIds]);

  useEffect(() => {
    saveMastery(masteryMap);
  }, [masteryMap]);

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  const deletedSet = useMemo(() => new Set(deletedIds), [deletedIds]);

  const allVocab = useMemo(() => {
    const builtIn = DEFAULT_VOCAB.filter((v) => !deletedSet.has(v.id)).map(
      (v) => editedVocab[v.id] ?? v
    );
    return [...customVocab, ...builtIn];
  }, [customVocab, editedVocab, deletedSet]);

  const allSentences = useMemo(() => {
    const builtIn = DEFAULT_SENTENCES.filter((s) => !deletedSet.has(s.id)).map(
      (s) => editedSentences[s.id] ?? s
    );
    return [...customSentences, ...builtIn];
  }, [customSentences, editedSentences, deletedSet]);

  const filteredVocab = useMemo(
    () =>
      allVocab.filter((v) => matchesLevelFilter(v.level, v.isCustom, levelFilter)),
    [allVocab, levelFilter]
  );

  const filteredSentences = useMemo(
    () =>
      allSentences.filter((s) => matchesLevelFilter(s.level, s.isCustom, levelFilter)),
    [allSentences, levelFilter]
  );

  const handleRecordAnswer = useCallback((isCorrect: boolean, points: number) => {
    setStats((prev) => {
      const nextStreak = isCorrect ? prev.streak + 1 : 0;
      return {
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        score: prev.score + (isCorrect ? points : 0),
      };
    });
  }, []);

  const handleSetMastery = useCallback((id: string, status: MasteryStatus) => {
    setMasteryMap((prev) => ({ ...prev, [id]: status }));
  }, []);

  const handleAddVocab = useCallback((item: Omit<VocabItem, 'id'>) => {
    const newItem: VocabItem = {
      ...item,
      id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isCustom: true,
    };
    setCustomVocab((prev) => [newItem, ...prev]);
  }, []);

  const handleBulkAddVocab = useCallback((items: Omit<VocabItem, 'id'>[]) => {
    const now = Date.now();
    const mapped: VocabItem[] = items.map((item, idx) => ({
      ...item,
      id: `cv-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      isCustom: true,
    }));
    setCustomVocab((prev) => [...mapped, ...prev]);
  }, []);

  const handleAddSentence = useCallback((item: Omit<SentenceItem, 'id'>) => {
    const newItem: SentenceItem = {
      ...item,
      id: `cs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isCustom: true,
    };
    setCustomSentences((prev) => [newItem, ...prev]);
  }, []);

  const handleBulkAddSentences = useCallback((items: Omit<SentenceItem, 'id'>[]) => {
    const now = Date.now();
    const mapped: SentenceItem[] = items.map((item, idx) => ({
      ...item,
      id: `cs-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      isCustom: true,
    }));
    setCustomSentences((prev) => [...mapped, ...prev]);
  }, []);

  const handleEditVocab = useCallback(
    (updated: VocabItem) => {
      if (customVocab.some((v) => v.id === updated.id)) {
        setCustomVocab((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      } else {
        setEditedVocab((prev) => ({ ...prev, [updated.id]: updated }));
      }
    },
    [customVocab]
  );

  const handleEditSentence = useCallback(
    (updated: SentenceItem) => {
      if (customSentences.some((s) => s.id === updated.id)) {
        setCustomSentences((prev) =>
          prev.map((s) => (s.id === updated.id ? updated : s))
        );
      } else {
        setEditedSentences((prev) => ({ ...prev, [updated.id]: updated }));
      }
    },
    [customSentences]
  );

  const handleDeleteVocab = useCallback(
    (id: string) => {
      if (customVocab.some((v) => v.id === id)) {
        setCustomVocab((prev) => prev.filter((v) => v.id !== id));
      } else {
        setDeletedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
    },
    [customVocab]
  );

  const handleDeleteSentence = useCallback(
    (id: string) => {
      if (customSentences.some((s) => s.id === id)) {
        setCustomSentences((prev) => prev.filter((s) => s.id !== id));
      } else {
        setDeletedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
    },
    [customSentences]
  );

  const handleRestoreDefaults = useCallback(() => {
    setDeletedIds([]);
  }, []);

  useEffect(() => {
    return () => {
      if (exportBlobUrl) {
        URL.revokeObjectURL(exportBlobUrl);
      }
    };
  }, [exportBlobUrl]);

  const handleExportHtml = useCallback(async () => {
    setIsExportingHtml(true);
    setExportError(null);
    setCopiedHtml(false);
    const res = await downloadStandaloneHtml();
    setIsExportingHtml(false);

    if (res.ok && res.html) {
      if (exportBlobUrl) {
        URL.revokeObjectURL(exportBlobUrl);
      }
      const url = URL.createObjectURL(
        new Blob([res.html], { type: 'text/html;charset=utf-8' })
      );
      setExportBlobUrl(url);
      setExportedHtml(res.html);
    } else {
      setExportError(res.error || 'Không thể xuất file HTML.');
    }
  }, [exportBlobUrl]);

  const handleCopyExportedHtml = useCallback(async () => {
    if (!exportedHtml) return;
    try {
      await navigator.clipboard.writeText(exportedHtml);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2500);
    } catch {
      setExportError('Trình duyệt chặn tự sao chép; hãy bấm Tải file HTML.');
    }
  }, [exportedHtml]);

  const handleCloseExportModal = useCallback(() => {
    setExportedHtml(null);
    setExportError(null);
    setCopiedHtml(false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        levelFilter={levelFilter}
        onChangeLevel={setLevelFilter}
        showPinyin={showPinyin}
        onTogglePinyin={() => setShowPinyin((v) => !v)}
        streak={stats.streak}
        score={stats.score}
        customCount={customVocab.length + customSentences.length}
      />

      {/* Mode Switcher Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <nav
            aria-label="Chế độ luyện tập"
            className="flex items-center gap-1 overflow-x-auto py-2"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                    active
                      ? 'bg-red-700 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Workspace */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Subtle context summary line */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            Đang học:{' '}
            <strong className="text-slate-800">{filteredVocab.length}</strong> từ vựng
            <span aria-hidden="true"> · </span>
            <strong className="text-slate-800">{filteredSentences.length}</strong> câu dài
            hội thoại
          </div>
          <div className="flex items-center gap-4">
            <span>
              Kỷ lục chuỗi đúng:{' '}
              <strong className="text-slate-800 tabular-nums">{stats.bestStreak}</strong>
            </span>
            <button
              type="button"
              disabled={isExportingHtml}
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-red-700" />
              <span>{isExportingHtml ? 'Đang xuất...' : 'Xuất 1 file HTML'}</span>
            </button>
          </div>
        </div>

        {exportError && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-3 text-xs sm:text-sm text-red-800">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              aria-label="Đóng thông báo"
              className="p-1 text-red-700 hover:bg-red-100 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {exportedHtml && exportBlobUrl && (
          <div className="mb-6 bg-white border border-slate-300 rounded-xl p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Đã đóng gói 1 file HTML duy nhất (HanNgu-Master.html)
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  File đã gộp sẵn giao diện, toàn bộ 7 chế độ học và các từ vựng bạn đã thêm/sửa.
                  Bạn có thể mở trực tiếp trên máy hoặc đổi tên thành{' '}
                  <code className="text-red-700 font-semibold">index.html</code> để tải lên GitHub.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseExportModal}
                aria-label="Đóng khung xuất file"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={exportBlobUrl}
                download="HanNgu-Master.html"
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-red-800 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Tải xuống HanNgu-Master.html</span>
              </a>
              <button
                type="button"
                onClick={handleCopyExportedHtml}
                className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-900 text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copiedHtml ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedHtml ? 'Đã sao chép mã HTML' : 'Sao chép toàn bộ mã HTML'}</span>
              </button>
              <a
                href="/hanngu-master.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở bản HTML gốc</span>
              </a>
            </div>
          </div>
        )}

        {activeTab === 'quiz' && (
          <QuizMode
            filteredVocab={filteredVocab}
            allVocab={allVocab}
            showPinyin={showPinyin}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'matching' && (
          <MatchingMode
            filteredVocab={filteredVocab}
            showPinyin={showPinyin}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'typing' && (
          <TypingMode
            filteredVocab={filteredVocab}
            showPinyin={showPinyin}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'listening' && (
          <ListeningMode
            filteredVocab={filteredVocab}
            allVocab={allVocab}
            filteredSentences={filteredSentences}
            allSentences={allSentences}
            showPinyin={showPinyin}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'speaking' && (
          <SpeakingMode
            filteredVocab={filteredVocab}
            filteredSentences={filteredSentences}
            showPinyin={showPinyin}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardMode
            filteredVocab={filteredVocab}
            showPinyin={showPinyin}
            masteryMap={masteryMap}
            onSetMastery={handleSetMastery}
          />
        )}

        {activeTab === 'khao' && (
          <KhaoBaiMode
            filteredVocab={filteredVocab}
            allVocab={allVocab}
            onRecordAnswer={handleRecordAnswer}
          />
        )}

        {activeTab === 'vault' && (
          <DataVault
            vocabList={allVocab}
            sentenceList={allSentences}
            showPinyin={showPinyin}
            masteryMap={masteryMap}
            deletedCount={deletedIds.length}
            onAddVocab={handleAddVocab}
            onAddSentence={handleAddSentence}
            onBulkAddVocab={handleBulkAddVocab}
            onBulkAddSentences={handleBulkAddSentences}
            onEditVocab={handleEditVocab}
            onEditSentence={handleEditSentence}
            onDeleteVocab={handleDeleteVocab}
            onDeleteSentence={handleDeleteSentence}
            onRestoreDefaults={handleRestoreDefaults}
            onExportHtml={handleExportHtml}
            isExportingHtml={isExportingHtml}
          />
        )}
      </main>
    </div>
  );
}
