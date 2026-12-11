import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { HskLevel, MasteryStatus, SentenceItem, VocabItem } from '../types';
import { speakChinese } from '../utils/speech';

interface DataVaultProps {
  vocabList: VocabItem[];
  sentenceList: SentenceItem[];
  showPinyin: boolean;
  masteryMap: Record<string, MasteryStatus>;
  deletedCount: number;
  onAddVocab: (item: Omit<VocabItem, 'id'>) => void;
  onAddSentence: (item: Omit<SentenceItem, 'id'>) => void;
  onBulkAddVocab: (items: Omit<VocabItem, 'id'>[]) => void;
  onBulkAddSentences: (items: Omit<SentenceItem, 'id'>[]) => void;
  onDeleteVocab: (id: string) => void;
  onDeleteSentence: (id: string) => void;
  onRestoreDefaults: () => void;
}

type VaultView = 'vocab' | 'sentence';
type FormTab = 'single' | 'bulk';
type ImportTarget = 'vocab' | 'sentence';

export default function DataVault({
  vocabList,
  sentenceList,
  showPinyin,
  masteryMap,
  deletedCount,
  onAddVocab,
  onAddSentence,
  onBulkAddVocab,
  onBulkAddSentences,
  onDeleteVocab,
  onDeleteSentence,
  onRestoreDefaults,
}: DataVaultProps) {
  const [vaultView, setVaultView] = useState<VaultView>('vocab');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'custom' | 'hsk4' | 'hsk1-3'>('all');

  // Add / Import Panel State
  const [formTab, setFormTab] = useState<FormTab>('single');
  const [singleTarget, setSingleTarget] = useState<ImportTarget>('vocab');
  const [hanzi, setHanzi] = useState('');
  const [pinyin, setPinyin] = useState('');
  const [meaning, setMeaning] = useState('');
  const [exampleHanzi, setExampleHanzi] = useState('');
  const [exampleMeaning, setExampleMeaning] = useState('');
  const [topic, setTopic] = useState('Giao tiếp');
  const [level, setLevel] = useState<HskLevel>('Cá nhân');

  // Bulk import state
  const [bulkTarget, setBulkTarget] = useState<ImportTarget>('vocab');
  const [bulkText, setBulkText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const filteredVocab = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vocabList.filter((v) => {
      if (filterKind === 'custom' && !v.isCustom && v.level !== 'Cá nhân') return false;
      if (filterKind === 'hsk4' && v.level !== 'HSK 4') return false;
      if (
        filterKind === 'hsk1-3' &&
        v.level !== 'HSK 1' &&
        v.level !== 'HSK 2' &&
        v.level !== 'HSK 3'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.hanzi.toLowerCase().includes(q) ||
        v.pinyin.toLowerCase().includes(q) ||
        v.meaning.toLowerCase().includes(q)
      );
    });
  }, [vocabList, searchQuery, filterKind]);

  const filteredSentences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sentenceList.filter((s) => {
      if (filterKind === 'custom' && !s.isCustom && s.level !== 'Cá nhân') return false;
      if (filterKind === 'hsk4' && s.level !== 'HSK 4') return false;
      if (
        filterKind === 'hsk1-3' &&
        s.level !== 'HSK 1' &&
        s.level !== 'HSK 2' &&
        s.level !== 'HSK 3'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.hanzi.toLowerCase().includes(q) ||
        s.pinyin.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q) ||
        s.topic.toLowerCase().includes(q)
      );
    });
  }, [sentenceList, searchQuery, filterKind]);

  const handleSingleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!hanzi.trim() || !pinyin.trim() || !meaning.trim()) return;

    if (singleTarget === 'vocab') {
      onAddVocab({
        hanzi: hanzi.trim(),
        pinyin: pinyin.trim(),
        meaning: meaning.trim(),
        level,
        exampleHanzi: exampleHanzi.trim(),
        examplePinyin: '',
        exampleMeaning: exampleMeaning.trim(),
        isCustom: true,
      });
      setVaultView('vocab');
      setFeedbackMsg(`Đã thêm từ vựng “${hanzi.trim()}” vào kho cá nhân.`);
    } else {
      onAddSentence({
        hanzi: hanzi.trim(),
        pinyin: pinyin.trim(),
        meaning: meaning.trim(),
        topic: topic.trim() || 'Cá nhân',
        level,
        isCustom: true,
      });
      setVaultView('sentence');
      setFeedbackMsg('Đã thêm câu dài mới vào kho cá nhân.');
    }

    setHanzi('');
    setPinyin('');
    setMeaning('');
    setExampleHanzi('');
    setExampleMeaning('');
  };

  const handleBulkSubmit = (e: FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return;

    if (bulkTarget === 'vocab') {
      const parsed: Omit<VocabItem, 'id'>[] = [];
      for (const line of lines) {
        const parts = line.split('|').map((p) => p.trim());
        if (parts.length >= 3 && parts[0] && parts[1] && parts[2]) {
          parsed.push({
            hanzi: parts[0],
            pinyin: parts[1],
            meaning: parts[2],
            level: 'Cá nhân',
            exampleHanzi: parts[3] || '',
            examplePinyin: '',
            exampleMeaning: parts[4] || '',
            isCustom: true,
          });
        }
      }
      if (parsed.length > 0) {
        onBulkAddVocab(parsed);
        setVaultView('vocab');
        setBulkText('');
        setFeedbackMsg(
          `Đã nhập thành công ${parsed.length}/${lines.length} từ vựng vào kho.`
        );
      } else {
        setFeedbackMsg(
          'Không đọc được dòng hợp lệ nào. Hãy dùng đúng định dạng: Chữ Hán | Pinyin | Nghĩa tiếng Việt'
        );
      }
    } else {
      const parsed: Omit<SentenceItem, 'id'>[] = [];
      for (const line of lines) {
        const parts = line.split('|').map((p) => p.trim());
        if (parts.length >= 3 && parts[0] && parts[1] && parts[2]) {
          parsed.push({
            hanzi: parts[0],
            pinyin: parts[1],
            meaning: parts[2],
            topic: parts[3] || 'Cá nhân',
            level: 'Cá nhân',
            isCustom: true,
          });
        }
      }
      if (parsed.length > 0) {
        onBulkAddSentences(parsed);
        setVaultView('sentence');
        setBulkText('');
        setFeedbackMsg(
          `Đã nhập thành công ${parsed.length}/${lines.length} câu dài vào kho.`
        );
      } else {
        setFeedbackMsg(
          'Không đọc được dòng hợp lệ nào. Hãy dùng đúng định dạng: Chữ Hán | Pinyin | Nghĩa tiếng Việt'
        );
      }
    }
  };

  const insertBulkExample = () => {
    if (bulkTarget === 'vocab') {
      setBulkText(
        '爱情 | àiqíng | Tình yêu\n加班 | jiābān | Tăng ca, làm thêm giờ\n耐心 | nàixīn | Kiên nhẫn'
      );
    } else {
      setBulkText(
        '不管发生什么事，我都会支持你。 | Bùguǎn fāshēng shénme shì, wǒ dōu huì zhīchí nǐ. | Bất kể xảy ra chuyện gì, tôi cũng sẽ ủng hộ bạn.\n今天的面试让我学到了很多东西。 | Jīntiān de miànshì ràng wǒ xuédào le hěn duō dōngxi. | Buổi phỏng vấn hôm nay giúp tôi học được rất nhiều điều.'
      );
    }
  };

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Add Single & Bulk Import */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">Nạp dữ liệu cá nhân</h2>
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFormTab('single')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                formTab === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Thêm từng mục
            </button>
            <button
              type="button"
              onClick={() => setFormTab('bulk')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                formTab === 'bulk'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nhập hàng loạt
            </button>
          </div>
        </div>

        {feedbackMsg && (
          <div className="flex items-start gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {formTab === 'single' ? (
          <form onSubmit={handleSingleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Loại dữ liệu
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSingleTarget('vocab')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    singleTarget === 'vocab'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Từ vựng
                </button>
                <button
                  type="button"
                  onClick={() => setSingleTarget('sentence')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    singleTarget === 'sentence'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Câu dài / Hội thoại
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Chữ Hán *
              </label>
              <input
                type="text"
                required
                value={hanzi}
                onChange={(e) => setHanzi(e.target.value)}
                placeholder={
                  singleTarget === 'vocab' ? 'Ví dụ: 经验' : 'Nhập câu dài tiếng Trung...'
                }
                className="w-full px-3.5 py-2.5 text-sm font-hanzi border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Pinyin *
                </label>
                <input
                  type="text"
                  required
                  value={pinyin}
                  onChange={(e) => setPinyin(e.target.value)}
                  placeholder="Ví dụ: jīngyàn"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Cấp độ
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as HskLevel)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                >
                  <option value="Cá nhân">Cá nhân</option>
                  <option value="HSK 4">HSK 4</option>
                  <option value="HSK 3">HSK 3</option>
                  <option value="HSK 2">HSK 2</option>
                  <option value="HSK 1">HSK 1</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nghĩa tiếng Việt *
              </label>
              <input
                type="text"
                required
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
                placeholder="Nhập nghĩa tiếng Việt..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
              />
            </div>

            {singleTarget === 'vocab' ? (
              <div className="grid grid-cols-1 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Câu ví dụ (Chữ Hán - tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    value={exampleHanzi}
                    onChange={(e) => setExampleHanzi(e.target.value)}
                    placeholder="Ví dụ minh họa..."
                    className="w-full px-3.5 py-2 text-sm font-hanzi border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nghĩa câu ví dụ (tuỳ chọn)
                  </label>
                  <input
                    type="text"
                    value={exampleMeaning}
                    onChange={(e) => setExampleMeaning(e.target.value)}
                    placeholder="Dịch nghĩa câu ví dụ..."
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Chủ đề
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Ví dụ: Công việc, Phỏng vấn, Tình yêu..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 transition-colors cursor-pointer min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>
                {singleTarget === 'vocab' ? 'Lưu vào kho Từ vựng' : 'Lưu vào kho Câu dài'}
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleBulkSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Nạp danh sách vào kho:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBulkTarget('vocab')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    bulkTarget === 'vocab'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Kho Từ vựng
                </button>
                <button
                  type="button"
                  onClick={() => setBulkTarget('sentence')}
                  className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    bulkTarget === 'sentence'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Kho Câu dài
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600">
                  Cú pháp mỗi dòng: <code className="text-red-700">Chữ Hán | Pinyin | Nghĩa</code>
                </label>
                <button
                  type="button"
                  onClick={insertBulkExample}
                  className="text-xs font-medium text-red-700 hover:text-red-800 underline cursor-pointer"
                >
                  Chèn mẫu thử
                </button>
              </div>
              <textarea
                rows={7}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'幸福 | xìngfú | Hạnh phúc\n浪漫 | làngmàn | Lãng mạn'}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700 font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={!bulkText.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-lg hover:bg-red-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer min-h-[44px]"
            >
              <Upload className="w-4 h-4" />
              <span>
                Nhập hàng loạt vào {bulkTarget === 'vocab' ? 'Từ vựng' : 'Câu dài'}
              </span>
            </button>
          </form>
        )}
      </section>

      {/* Right Column: Searchable Vault Table / List */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setVaultView('vocab')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                vaultView === 'vocab'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Từ vựng ({vocabList.length})
            </button>
            <button
              type="button"
              onClick={() => setVaultView('sentence')}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                vaultView === 'sentence'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Câu dài &amp; Hội thoại ({sentenceList.length})
            </button>
          </div>

          {deletedCount > 0 && (
            <button
              type="button"
              onClick={onRestoreDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Khôi phục {deletedCount} mục đã ẩn</span>
            </button>
          )}
        </div>

        {/* Search & Sub-filter */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo chữ Hán, Pinyin hoặc nghĩa tiếng Việt..."
              className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
            />
          </div>
          <select
            value={filterKind}
            onChange={(e) =>
              setFilterKind(e.target.value as 'all' | 'custom' | 'hsk4' | 'hsk1-3')
            }
            aria-label="Lọc danh sách kho dữ liệu"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
          >
            <option value="all">Tất cả cấp độ</option>
            <option value="hsk4">HSK 4</option>
            <option value="hsk1-3">HSK 1-3</option>
            <option value="custom">Mục cá nhân</option>
          </select>
        </div>

        {/* Item List */}
        {vaultView === 'vocab' ? (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg max-h-[640px] overflow-y-auto">
            {filteredVocab.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                Không tìm thấy từ vựng phù hợp.
              </div>
            ) : (
              filteredVocab.map((item) => {
                const status = masteryMap[item.id];
                return (
                  <div
                    key={item.id}
                    className="p-4 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="font-hanzi text-xl font-semibold text-slate-900">
                          {item.hanzi}
                        </span>
                        {showPinyin && (
                          <span className="text-sm text-slate-500">{item.pinyin}</span>
                        )}
                        <span className="text-xs text-slate-400">
                          {item.level}
                          {status === 'known'
                            ? ' · Đã thuộc'
                            : status === 'review'
                              ? ' · Cần ôn lại'
                              : ''}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-800">
                        {item.meaning}
                      </div>
                      {item.exampleHanzi && (
                        <div className="text-xs text-slate-500 pt-0.5 space-y-0.5">
                          <div className="font-hanzi text-slate-700">
                            {item.exampleHanzi}
                          </div>
                          {item.exampleMeaning && <div>{item.exampleMeaning}</div>}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakChinese(item.hanzi)}
                        aria-label={`Nghe ${item.hanzi}`}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteVocab(item.id)}
                        aria-label={`Xóa ${item.hanzi}`}
                        className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg max-h-[640px] overflow-y-auto">
            {filteredSentences.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                Không tìm thấy câu dài phù hợp.
              </div>
            ) : (
              filteredSentences.map((s) => (
                <div
                  key={s.id}
                  className="p-4 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-slate-400">
                      {s.level} · {s.topic}
                    </div>
                    <div className="font-hanzi text-base sm:text-lg font-medium text-slate-900 leading-relaxed">
                      {s.hanzi}
                    </div>
                    {showPinyin && (
                      <div className="text-xs sm:text-sm text-slate-500">{s.pinyin}</div>
                    )}
                    <div className="text-sm text-slate-700">{s.meaning}</div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => speakChinese(s.hanzi)}
                      aria-label="Nghe câu dài"
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSentence(s.id)}
                      aria-label="Xóa câu dài"
                      className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
