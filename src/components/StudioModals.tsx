import React, { useEffect, useState } from 'react';
import { Check, X, Palette, Type as TypeIcon, CheckCircle2 } from 'lucide-react';
import { FontId, Lang, ModalConfig, ThemeId, ToastItem } from '../types';
import { FONTS, THEMES } from '../services/providers';

interface StudioModalProps {
  modal: ModalConfig | null;
  lang: Lang;
  onClose: () => void;
}

export const StudioModal: React.FC<StudioModalProps> = ({ modal, lang, onClose }) => {
  const [inputVal, setInputVal] = useState('');

  useEffect(() => {
    if (modal) setInputVal(modal.defaultValue || '');
  }, [modal]);

  if (!modal) return null;

  const handleConfirm = () => {
    const cb = modal.onConfirm;
    const val = modal.mode === 'rename' ? inputVal.trim() : undefined;
    onClose();
    cb?.(val);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 4, 12, 0.72)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl p-5 border"
        style={{
          background: 'var(--bg-surface-solid)',
          borderColor: 'var(--border-strong)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            {modal.mode === 'success' && <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--ok)' }} />}
            <h3 className="text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
              {modal.title}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg cursor-pointer" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {modal.message && (
          <p className="text-sm leading-relaxed mb-4 whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>
            {modal.message}
          </p>
        )}

        {modal.mode === 'rename' && (
          <input
            type="text"
            autoFocus
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputVal.trim()) handleConfirm();
            }}
            className="studio-input mb-4"
            placeholder={lang === 'fa' ? 'نام جدید را بنویسید...' : 'Enter new name...'}
          />
        )}

        <div className="flex items-center justify-end gap-2">
          {(modal.mode === 'confirm' || modal.mode === 'rename') && (
            <button type="button" onClick={onClose} className="studio-btn-secondary">
              {modal.cancelLabel || (lang === 'fa' ? 'انصراف' : 'Cancel')}
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={modal.mode === 'rename' && !inputVal.trim()}
            className="studio-btn-primary"
          >
            {modal.confirmLabel || (lang === 'fa' ? 'تایید' : 'OK')}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ThemePickerModalProps {
  open: boolean;
  currentTheme: ThemeId;
  lang: Lang;
  onSelect: (id: ThemeId) => void;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  open,
  currentTheme,
  lang,
  onSelect,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 4, 12, 0.72)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-3xl p-5 border max-h-[85vh] overflow-y-auto"
        style={{ background: 'var(--bg-surface-solid)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-extrabold">
              {lang === 'fa' ? 'گالری ۱۱ تم اختصاصی ایرانی و هخامنشی' : '11 Iranian & Ancient Persian Themes'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="studio-btn-secondary px-2.5 py-2">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {THEMES.map((t) => {
            const active = t.id === currentTheme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelect(t.id)}
                className="text-start p-3.5 rounded-2xl border transition-all cursor-pointer"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    {t.colors.map((c, idx) => (
                      <span
                        key={idx}
                        className="w-4 h-4 rounded-full border border-white/20"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                  {active && <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />}
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {lang === 'fa' ? t.nameFa : t.nameEn}
                </div>
                <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? t.catFa : t.catEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface FontPickerModalProps {
  open: boolean;
  currentFont: FontId;
  lang: Lang;
  onSelect: (id: FontId) => void;
  onClose: () => void;
}

export const FontPickerModal: React.FC<FontPickerModalProps> = ({
  open,
  currentFont,
  lang,
  onSelect,
  onClose,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 4, 12, 0.72)', backdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-3xl p-5 border max-h-[85vh] overflow-y-auto"
        style={{ background: 'var(--bg-surface-solid)', borderColor: 'var(--border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TypeIcon className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <h3 className="text-base font-extrabold">
              {lang === 'fa' ? 'انتخاب از میان ۱۲ فونت فارسی' : 'Choose From 12 Persian Fonts'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="studio-btn-secondary px-2.5 py-2">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FONTS.map((f) => {
            const active = f.id === currentFont;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelect(f.id)}
                className="text-start p-3.5 rounded-2xl border transition-all cursor-pointer"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                  fontFamily: f.css,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{lang === 'fa' ? f.nameFa : f.nameEn}</span>
                  {active && <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />}
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {f.styleFa}
                </div>
                <div className="text-[13px] mt-2 pt-2 border-t" style={{ borderColor: 'var(--border)', color: 'var(--text-primary)' }}>
                  استودیو نگار — هنر و هوش مصنوعی
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ToastStack: React.FC<{ toasts: ToastItem[]; onDismiss: (id: string) => void }> = ({
  toasts,
  onDismiss,
}) => {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-4 end-4 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((t) => {
        const borderCol =
          t.tone === 'ok'
            ? 'var(--ok)'
            : t.tone === 'error'
              ? 'var(--danger)'
              : t.tone === 'warn'
                ? 'var(--warn)'
                : 'var(--border-strong)';
        return (
          <div
            key={t.id}
            onClick={() => onDismiss(t.id)}
            className="pointer-events-auto cursor-pointer px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-xl"
            style={{
              background: 'var(--bg-surface-solid)',
              borderColor: borderCol,
              color: 'var(--text-primary)',
            }}
          >
            {t.message}
          </div>
        );
      })}
    </div>
  );
};
