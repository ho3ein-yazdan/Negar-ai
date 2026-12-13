import React, { useRef, useState } from 'react';
import {
  Globe,
  ShieldCheck,
  Copy,
  RefreshCw,
  Download,
  Upload,
  Palette,
  Type as TypeIcon,
  Volume2,
  Server,
  Check,
  ExternalLink,
} from 'lucide-react';
import { sanitizeHref } from '../services/urlSafety';
import {
  FontId,
  Lang,
  ModalConfig,
  ProviderConfig,
  SoundPack,
  StudioState,
  ThemeId,
  ToastItem,
} from '../types';
import { CLOUDFLARE_WORKER_CODE, FONTS, THEMES } from '../services/providers';
import { exportStudioBackup } from '../services/storage';
import { playSfx } from '../services/sfx';
import { SectionHero } from '../components/SectionHero';

interface SettingsViewProps {
  state: StudioState;
  activeProvider: ProviderConfig;
  onSelectProvider: (id: string) => void;
  onUpdateProvider: (id: string, patch: Partial<ProviderConfig>) => void;
  onUpdateDefaults: (patch: Partial<StudioState['defaults']>) => void;
  onSyncProvider: () => Promise<void>;
  onSelectTheme: (id: ThemeId) => void;
  onSelectFont: (id: FontId) => void;
  onSelectSoundPack: (pack: SoundPack) => void;
  onToggleLang: (lang: Lang) => void;
  onImportBackup: (imported: Partial<StudioState>) => void;
  onOpenModal: (cfg: ModalConfig) => void;
  onNotify: (msg: string, tone?: ToastItem['tone']) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  activeProvider,
  onSelectProvider,
  onUpdateProvider,
  onUpdateDefaults,
  onSyncProvider,
  onSelectTheme,
  onSelectFont,
  onSelectSoundPack,
  onToggleLang,
  onImportBackup,
  onOpenModal,
  onNotify,
}) => {
  const { lang, soundPack } = state;
  const [syncing, setSyncing] = useState(false);
  const [workerUrlDraft, setWorkerUrlDraft] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const providersList = Object.values(state.providers);
  const intlProviders = providersList.filter((p) => p.region === 'intl');
  const irProviders = providersList.filter((p) => p.region === 'ir');

  const handleSync = async () => {
    if (syncing) return;
    playSfx('click', soundPack);
    setSyncing(true);
    try {
      await onSyncProvider();
    } finally {
      setTimeout(() => setSyncing(false), 350);
    }
  };

  const handleApplyWorker = () => {
    const clean = workerUrlDraft.trim().replace(/\/+$/, '');
    if (!clean) return;
    onUpdateProvider(activeProvider.id, {
      baseUrl: clean.endsWith('/v1beta') ? clean : `${clean}/v1beta`,
    });
    setWorkerUrlDraft('');
    playSfx('success', soundPack);
    onNotify(
      lang === 'fa'
        ? 'آدرس Cloudflare Worker با موفقیت ذخیره شد.'
        : 'Cloudflare Worker URL applied.',
      'ok'
    );
  };

  const handleExportJson = () => {
    const json = exportStudioBackup(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `negar-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    playSfx('success', soundPack);
    onNotify(lang === 'fa' ? 'فایل پشتیبان دانلود شد' : 'Backup JSON downloaded', 'ok');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
        onOpenModal({
          mode: 'confirm',
          title: lang === 'fa' ? 'بازیابی فایل پشتیبان' : 'Restore Backup',
          message:
            lang === 'fa'
              ? 'اطلاعات چت‌ها، پروژه‌ها و حافظه از فایل انتخاب‌شده بازیابی شود؟'
              : 'Restore chats, projects, and AI memory from this backup file?',
          confirmLabel: lang === 'fa' ? 'بازیابی' : 'Restore',
          onConfirm: () => onImportBackup(parsed),
        });
      } catch {
        onNotify(lang === 'fa' ? 'فایل JSON معتبر نیست.' : 'Invalid backup JSON file.', 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'تنظیمات اتصال، نت ملی، تم‌های ایرانی و پشتیبان‌گیری' : 'Providers, Iran Net, Themes & Backup'}
        subtitle={
          lang === 'fa'
            ? 'مدیریت ارائه‌دهندگان بین‌المللی و ایرانی (نت ملی)، Cloudflare Worker، مدل‌های پیش‌فرض، ۱۱ تم و ۱۲ فونت فارسی'
            : 'Manage Google Gemini, Iranian National Net gateways, Cloudflare Worker proxy, default models, 11 themes, and 12 Persian fonts'
        }
        actions={
          <button
            type="button"
            onClick={() => {
              playSfx('click', soundPack);
              onSelectProvider(activeProvider.region === 'ir' ? 'google' : 'avalai');
              onNotify(
                activeProvider.region === 'ir'
                  ? lang === 'fa'
                    ? 'اتصال به Google Gemini بازگشت'
                    : 'Switched back to Google Gemini'
                  : lang === 'fa'
                    ? 'حالت نت ملی ایران (AvalAI) فعال شد'
                    : 'Iran National Net (AvalAI) selected',
                'info'
              );
            }}
            className="studio-btn-secondary text-xs py-2"
          >
            <Globe className="w-3.5 h-3.5" />
            {activeProvider.region === 'ir'
              ? lang === 'fa'
                ? 'بازگشت به Google Gemini'
                : 'Switch to Google Gemini'
              : lang === 'fa'
                ? 'سوئیچ سریع به نت ملی ایران'
                : 'Quick Switch: Iran Net'}
          </button>
        }
      />

      {/* Provider Selection */}
      <div className="studio-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Server className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {lang === 'fa' ? 'انتخاب درگاه هوش مصنوعی' : 'AI Provider Gateway'}
          </h3>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="studio-btn-primary text-xs py-1.5 px-3"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {lang === 'fa' ? 'همگام‌سازی مدل‌ها (بدون ریست انتخاب شما)' : 'Sync Models (Preserves Selection)'}
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fa' ? 'درگاه‌های بین‌المللی' : 'International Providers'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {intlProviders.map((p) => {
                const active = p.id === activeProvider.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      playSfx('click', soundPack);
                      onSelectProvider(p.id);
                    }}
                    className="text-start p-3 rounded-2xl border transition-all cursor-pointer"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold" style={{ color: 'var(--text-primary)' }}>
                        {lang === 'fa' ? p.nameFa : p.nameEn}
                      </span>
                      {active && <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />}
                    </div>
                    <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'fa' ? p.descFa : p.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold mb-2" style={{ color: 'var(--accent-2)' }}>
              {lang === 'fa' ? 'ارائه‌دهندگان ایرانی (نت ملی · بدون نیاز به VPN)' : 'Iranian National Net Providers (No VPN)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {irProviders.map((p) => {
                const active = p.id === activeProvider.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      playSfx('click', soundPack);
                      onSelectProvider(p.id);
                    }}
                    className="text-start p-3 rounded-2xl border transition-all cursor-pointer"
                    style={{
                      background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold" style={{ color: 'var(--text-primary)' }}>
                        {lang === 'fa' ? p.nameFa : p.nameEn}
                      </span>
                      {active && <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />}
                    </div>
                    <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'fa' ? p.descFa : p.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Provider Configuration */}
        <div
          className="rounded-2xl p-4 border space-y-3"
          style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs font-extrabold" style={{ color: 'var(--text-primary)' }}>
              {lang === 'fa' ? `تنظیمات اتصال: ${activeProvider.nameFa}` : `Connection: ${activeProvider.nameEn}`}
            </div>
            {sanitizeHref(activeProvider.studioUrl) && (
              <a
                href={sanitizeHref(activeProvider.studioUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold underline"
                style={{ color: 'var(--accent-2)' }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'پنل رسمی ارائه‌دهنده' : 'Provider Portal'}
              </a>
            )}
          </div>

          {activeProvider.protocol === 'gemini' ? (
            <div
              className="flex items-start gap-2.5 p-3 rounded-xl border text-xs"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-strong)' }}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--ok)' }} />
              <div className="space-y-1">
                <div className="font-bold" style={{ color: 'var(--text-primary)' }}>
                  {lang === 'fa'
                    ? 'اتصال مستقیم و امن از طریق سرور Google Gemini فعال است'
                    : 'Server-Managed Google Gemini Connection Active'}
                </div>
                <p style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa'
                    ? 'کلید GEMINI_API_KEY به‌صورت امن روی سرور (.env) نگهداری می‌شود و در مرورگر ذخیره نمی‌گردد. برای دسترسی بدون تحریم‌شکن در ایران می‌توانید از آدرس Cloudflare Worker زیر استفاده کنید.'
                    : 'Your GEMINI_API_KEY is stored strictly on the server (.env) and never exposed in browser storage. You can optionally route requests through a custom Base URL or Cloudflare Worker below.'}
                </p>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa'
                  ? `توکن دسترسی اختصاصی ${activeProvider.nameFa} (ذخیره محلی در مرورگر شما)`
                  : `${activeProvider.nameEn} Access Token (Stored locally)`}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  dir="ltr"
                  value={activeProvider.providerApiKey}
                  onChange={(e) => onUpdateProvider(activeProvider.id, { providerApiKey: e.target.value })}
                  placeholder={lang === 'fa' ? 'توکن API ارائه‌دهنده را وارد کنید...' : 'Enter provider API key...'}
                  className="studio-input text-xs font-mono-num flex-1"
                />
                <button
                  type="button"
                  disabled={!activeProvider.providerApiKey.trim() || syncing}
                  onClick={handleSync}
                  className="studio-btn-primary text-xs py-2 px-3.5 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {lang === 'fa' ? 'تایید و استعلام کردیت' : 'Verify & Query Credits'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                {lang === 'fa' ? 'آدرس Base URL / پروکسی' : 'Base URL / Proxy Endpoint'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={activeProvider.baseUrl}
                onChange={(e) => onUpdateProvider(activeProvider.id, { baseUrl: e.target.value })}
                className="studio-input text-xs font-mono-num"
              />
            </div>

            {activeProvider.protocol === 'gemini' && (
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {lang === 'fa' ? 'اعمال سریع آدرس Cloudflare Worker شما' : 'Quick-Apply Cloudflare Worker URL'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={workerUrlDraft}
                    onChange={(e) => setWorkerUrlDraft(e.target.value)}
                    placeholder="https://my-gemini-proxy.workers.dev"
                    className="studio-input text-xs font-mono-num flex-1"
                  />
                  <button
                    type="button"
                    disabled={!workerUrlDraft.trim()}
                    onClick={handleApplyWorker}
                    className="studio-btn-secondary text-xs py-2 shrink-0"
                  >
                    {lang === 'fa' ? 'اعمال' : 'Apply'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Cloudflare Worker Proxy Generator */}
        <details className="rounded-2xl border p-3.5" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border)' }}>
          <summary className="cursor-pointer text-xs font-extrabold flex items-center justify-between select-none">
            <span>
              {lang === 'fa'
                ? 'کد آماده Cloudflare Worker Proxy (با هدرهای Api-Revision و x-goog-api-key برای اتصال بدون VPN در ایران)'
                : 'Cloudflare Worker Proxy Template (Includes Api-Revision & x-goog-api-key CORS Headers)'}
            </span>
          </summary>
          <div className="mt-3 space-y-2">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(CLOUDFLARE_WORKER_CODE).catch(() => {});
                  playSfx('success', soundPack);
                  onNotify(lang === 'fa' ? 'کد Cloudflare Worker کپی شد!' : 'Worker script copied!', 'ok');
                }}
                className="studio-btn-primary text-xs py-1.5 px-3"
              >
                <Copy className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'کپی کل کد Worker' : 'Copy Worker Code'}
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-3 rounded-xl border text-[11px] font-mono-num overflow-x-auto max-h-[240px] leading-relaxed"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            >
              {CLOUDFLARE_WORKER_CODE}
            </pre>
          </div>
        </details>
      </div>

      {/* Default Models */}
      <div className="studio-card p-4 space-y-3">
        <h3 className="text-sm font-extrabold">
          {lang === 'fa' ? 'مدل‌های پیش‌فرض استودیو' : 'Default Studio Models'}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'fa' ? 'مدل پیش‌فرض چت' : 'Default Chat Model'}
            </label>
            <select
              value={state.defaults.chat}
              onChange={(e) => onUpdateDefaults({ chat: e.target.value })}
              className="studio-select text-xs font-mono-num"
            >
              {Array.from(new Set([state.defaults.chat, ...activeProvider.models.chat])).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'fa' ? 'مدل پیش‌فرض تصویر' : 'Default Image Model'}
            </label>
            <select
              value={state.defaults.image}
              onChange={(e) => onUpdateDefaults({ image: e.target.value })}
              className="studio-select text-xs font-mono-num"
            >
              {Array.from(new Set([state.defaults.image, ...activeProvider.models.image])).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              {lang === 'fa' ? 'مدل پیش‌فرض ویدیو' : 'Default Video Model'}
            </label>
            <select
              value={state.defaults.video}
              onChange={(e) => onUpdateDefaults({ video: e.target.value })}
              className="studio-select text-xs font-mono-num"
            >
              {Array.from(new Set([state.defaults.video, ...activeProvider.models.video])).map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Appearance: Language, Sound Pack, 11 Themes, 12 Fonts */}
      <div className="studio-card p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-extrabold mb-2">
              {lang === 'fa' ? 'زبان و جهت رابط کاربری' : 'Interface Language & Direction'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onToggleLang('fa')}
                className="py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                style={{
                  background: lang === 'fa' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: lang === 'fa' ? 'var(--border-strong)' : 'var(--border)',
                  color: lang === 'fa' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                فارسی (RTL)
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className="py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                style={{
                  background: lang === 'en' ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: lang === 'en' ? 'var(--border-strong)' : 'var(--border)',
                  color: lang === 'en' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                English (LTR)
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-extrabold mb-2 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              {lang === 'fa' ? 'افکت صوتی کلیک‌ها (Web Audio SFX)' : 'UI Sound Effects (Web Audio SFX)'}
            </h3>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'neon', fa: 'نئون', en: 'Neon' },
                  { id: 'studio', fa: 'استودیو', en: 'Studio' },
                  { id: 'soft', fa: 'ملایم', en: 'Soft' },
                  { id: 'off', fa: 'خاموش', en: 'Off' },
                ] as const
              ).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onSelectSoundPack(sp.id);
                    if (sp.id !== 'off') playSfx('tab', sp.id);
                  }}
                  className="py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{
                    background: soundPack === sp.id ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: soundPack === sp.id ? 'var(--border-strong)' : 'var(--border)',
                    color: soundPack === sp.id ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {lang === 'fa' ? sp.fa : sp.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 11 Themes Inline Preview */}
        <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-extrabold mb-2.5 flex items-center gap-1.5">
            <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {lang === 'fa' ? '۱۱ تم اختصاصی ایرانی و هخامنشی' : '11 Iranian & Ancient Persian Themes'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {THEMES.map((t) => {
              const active = state.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playSfx('click', soundPack);
                    onSelectTheme(t.id);
                  }}
                  className="text-start p-3 rounded-xl border transition-all cursor-pointer"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                  }}
                >
                  <div className="flex items-center gap-1.5 mb-1.5">
                    {t.colors.map((c, idx) => (
                      <span key={idx} className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ background: c }} />
                    ))}
                  </div>
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                    {lang === 'fa' ? t.nameFa : t.nameEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 12 Persian Fonts Inline Preview */}
        <div className="pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-extrabold mb-2.5 flex items-center gap-1.5">
            <TypeIcon className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {lang === 'fa' ? '۱۲ فونت فارسی' : '12 Persian Fonts'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {FONTS.map((f) => {
              const active = state.font === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    playSfx('click', soundPack);
                    onSelectFont(f.id);
                  }}
                  className="text-start p-3 rounded-xl border transition-all cursor-pointer"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--border-strong)' : 'var(--border)',
                    fontFamily: f.css,
                  }}
                >
                  <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                    {lang === 'fa' ? f.nameFa : f.nameEn}
                  </div>
                  <div className="text-[10.5px] mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                    {f.styleFa}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Offline Backup / Restore */}
      <div className="studio-card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold">
            {lang === 'fa' ? 'پشتیبان‌گیری و بازیابی کامل (IndexedDB + JSON)' : 'Local Backup & Restore (JSON)'}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'fa'
              ? 'تمامی چت‌ها، تصاویر، ویدیوها و حافظه به‌صورت خودکار در IndexedDB مرورگر شما ذخیره می‌شوند.'
              : 'All chats, media projects, and AI memory are stored offline-first in IndexedDB and localStorage.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button type="button" onClick={handleExportJson} className="studio-btn-primary text-xs py-2">
            <Download className="w-3.5 h-3.5" />
            {lang === 'fa' ? 'دانلود پشتیبان' : 'Export JSON'}
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="studio-btn-secondary text-xs py-2"
          >
            <Upload className="w-3.5 h-3.5" />
            {lang === 'fa' ? 'بازیابی فایل' : 'Import JSON'}
          </button>
        </div>
      </div>
    </div>
  );
};
