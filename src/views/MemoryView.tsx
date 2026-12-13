import React, { useMemo, useState } from 'react';
import { Brain, Plus, Search, Trash2, Edit3, ToggleLeft, ToggleRight } from 'lucide-react';
import { Lang, MemoryItem, ModalConfig, SoundPack, ToastItem } from '../types';
import { todayKey } from '../services/storage';
import { playSfx } from '../services/sfx';
import { SectionHero } from '../components/SectionHero';

interface MemoryViewProps {
  lang: Lang;
  soundPack: SoundPack;
  memoryEnabled: boolean;
  items: MemoryItem[];
  onToggleMemoryEnabled: (enabled: boolean) => void;
  onUpdateItems: (updater: (prev: MemoryItem[]) => MemoryItem[]) => void;
  onOpenModal: (cfg: ModalConfig) => void;
  onNotify: (msg: string, tone?: ToastItem['tone']) => void;
}

const CATEGORIES_FA = ['سبک و زبان', 'هویت کاربر', 'ترجیح پاسخ‌دهی', 'پروژه و سبک', 'دانش اختصاصی'];
const CATEGORIES_EN = ['Style & Tone', 'User Identity', 'Preferences', 'Projects & Brand', 'Domain Context'];

export const MemoryView: React.FC<MemoryViewProps> = ({
  lang,
  soundPack,
  memoryEnabled,
  items,
  onToggleMemoryEnabled,
  onUpdateItems,
  onOpenModal,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [newCategory, setNewCategory] = useState(lang === 'fa' ? CATEGORIES_FA[0] : CATEGORIES_EN[0]);
  const [newText, setNewText] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>(lang === 'fa' ? CATEGORIES_FA : CATEGORIES_EN);
    items.forEach((m) => set.add(m.category));
    return Array.from(set);
  }, [items, lang]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((m) => {
      if (selectedCategory !== 'ALL' && m.category !== selectedCategory) return false;
      if (q && !m.text.toLowerCase().includes(q) && !m.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, search, selectedCategory]);

  const activeCount = items.filter((i) => i.active).length;

  const handleAdd = () => {
    const text = newText.trim();
    if (!text) return;
    playSfx('success', soundPack);
    const item: MemoryItem = {
      id: `mem_${Date.now()}`,
      category: newCategory,
      text,
      active: true,
      source: lang === 'fa' ? 'ثبت دستی توسط کاربر' : 'Added manually',
      createdAt: todayKey(),
    };
    onUpdateItems((prev) => [item, ...prev]);
    setNewText('');
    onNotify(lang === 'fa' ? 'به حافظه دائمی نگار اضافه شد' : 'Added to persistent AI memory', 'ok');
  };

  const handleEdit = (item: MemoryItem) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'rename',
      title: lang === 'fa' ? 'ویرایش مورد حافظه' : 'Edit Memory Entry',
      defaultValue: item.text,
      confirmLabel: lang === 'fa' ? 'ذخیره تغییرات' : 'Save Changes',
      onConfirm: (val) => {
        if (!val) return;
        onUpdateItems((prev) => prev.map((m) => (m.id === item.id ? { ...m, text: val } : m)));
      },
    });
  };

  const handleDelete = (item: MemoryItem) => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'confirm',
      title: lang === 'fa' ? 'حذف از حافظه' : 'Delete Memory',
      message: lang === 'fa' ? 'این مورد از حافظه دائمی هوش مصنوعی حذف شود؟' : 'Remove this entry from AI memory?',
      confirmLabel: lang === 'fa' ? 'حذف' : 'Delete',
      onConfirm: () => {
        onUpdateItems((prev) => prev.filter((m) => m.id !== item.id));
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'حافظه دائمی و شخصی‌سازی‌شده نگار' : 'Persistent AI Memory & Context'}
        subtitle={
          lang === 'fa'
            ? 'اطلاعات و ترجیحات فعال این بخش به‌صورت خودکار در تمام گفت‌وگوها به مدل ارسال می‌شود و روی دستگاه شما ذخیره می‌ماند.'
            : 'Active entries here are injected into your chat instructions automatically and persisted locally on your device.'
        }
        actions={
          <button
            type="button"
            onClick={() => {
              playSfx('click', soundPack);
              onToggleMemoryEnabled(!memoryEnabled);
            }}
            className="studio-btn-secondary text-xs py-2"
          >
            {memoryEnabled ? (
              <ToggleRight className="w-4 h-4" style={{ color: 'var(--ok)' }} />
            ) : (
              <ToggleLeft className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            )}
            <span>
              {memoryEnabled
                ? lang === 'fa'
                  ? `حافظه فعال (${activeCount.toLocaleString('fa-IR')} مورد)`
                  : `Memory Active (${activeCount})`
                : lang === 'fa'
                  ? 'حافظه غیرفعال است'
                  : 'Memory Paused'}
            </span>
          </button>
        }
      />

      {/* Add new memory entry */}
      <div className="studio-card p-4 space-y-3">
        <h3 className="text-sm font-extrabold flex items-center gap-2">
          <Brain className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          {lang === 'fa' ? 'افزودن یادداشت یا ترجیح جدید به حافظه' : 'Add New Memory Note'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_auto] gap-2.5">
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="studio-select text-xs"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
            }}
            placeholder={
              lang === 'fa'
                ? 'مثلاً: من طراح گرافیک هستم و پاسخ‌های کوتاه با مثال عملی را ترجیح می‌دهم...'
                : 'e.g., I am a film director and prefer concise visual breakdowns...'
            }
            className="studio-input text-xs"
          />
          <button
            type="button"
            disabled={!newText.trim()}
            onClick={handleAdd}
            className="studio-btn-primary text-xs py-2 px-4"
          >
            <Plus className="w-4 h-4" />
            {lang === 'fa' ? 'ذخیره در حافظه' : 'Save Memory'}
          </button>
        </div>
      </div>

      {/* Filter & Memory List */}
      <div className="studio-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'fa' ? 'جستجو در حافظه...' : 'Search memory entries...'}
              className="studio-input ps-8 py-2 text-xs"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="studio-select text-xs w-auto py-2"
          >
            <option value="ALL">{lang === 'fa' ? 'همه دسته‌ها' : 'All Categories'}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center py-10 text-xs" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fa' ? 'موردی در حافظه یافت نشد.' : 'No memory items found.'}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: item.active ? 'var(--border-strong)' : 'var(--border)',
                  opacity: item.active ? 1 : 0.62,
                }}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <span style={{ color: 'var(--accent)' }}>{item.category}</span>
                    <span style={{ color: 'var(--text-muted)' }}>·</span>
                    <span style={{ color: 'var(--text-muted)' }}>{item.source}</span>
                    <span style={{ color: 'var(--text-muted)' }}>·</span>
                    <span className="font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      {item.createdAt}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                    {item.text}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('click', soundPack);
                      onUpdateItems((prev) =>
                        prev.map((m) => (m.id === item.id ? { ...m, active: !m.active } : m))
                      );
                    }}
                    className="studio-btn-secondary py-1.5 px-2.5 text-xs"
                  >
                    {item.active
                      ? lang === 'fa'
                        ? 'فعال'
                        : 'Active'
                      : lang === 'fa'
                        ? 'خاموش'
                        : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    className="studio-btn-secondary p-1.5"
                    title={lang === 'fa' ? 'ویرایش' : 'Edit'}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: 'var(--danger)' }}
                    title={lang === 'fa' ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
