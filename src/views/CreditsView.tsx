import React, { useMemo, useState } from 'react';
import { RefreshCw, Coins, Trash2, Activity, Layers, CheckCircle2 } from 'lucide-react';
import { Lang, LedgerEntry, ModalConfig, ProviderConfig, SoundPack } from '../types';
import { ACCOUNT_TIERS } from '../services/providers';
import { playSfx } from '../services/sfx';
import { SectionHero } from '../components/SectionHero';

interface CreditsViewProps {
  lang: Lang;
  soundPack: SoundPack;
  provider: ProviderConfig;
  ledger: LedgerEntry[];
  onRefreshProvider: () => Promise<void>;
  onChangeTier: (tierId: string, monthly: number, daily: number) => void;
  onClearLedger: () => void;
  onOpenSettings: () => void;
  onOpenModal: (cfg: ModalConfig) => void;
}

export const CreditsView: React.FC<CreditsViewProps> = ({
  lang,
  soundPack,
  provider,
  ledger,
  onRefreshProvider,
  onChangeTier,
  onClearLedger,
  onOpenSettings,
  onOpenModal,
}) => {
  const [syncing, setSyncing] = useState(false);
  const [taskFilter, setTaskFilter] = useState<string>('ALL');

  const numLocale = lang === 'fa' ? 'fa-IR' : 'en-US';
  const tierList = provider.protocol === 'gemini' ? ACCOUNT_TIERS.google : ACCOUNT_TIERS.other;

  const hasKey = provider.protocol === 'gemini' || Boolean(provider.providerApiKey?.trim());
  const isConnected = hasKey && Boolean(provider.balance.verified || (provider.balance.live && provider.balance.remaining !== null));
  const hasLiveBalance = isConnected && provider.balance.live && provider.balance.remaining !== null;
  const hasLocalQuota =
    isConnected &&
    provider.tierId !== 'none' &&
    provider.tierId !== 'payg' &&
    (provider.monthlyQuota > 0 || provider.dailyQuota > 0);

  const remainingMonthly = Math.max(0, (provider.monthlyQuota || 0) - (provider.monthlyUsed || 0));
  const remainingDaily = Math.max(0, (provider.dailyQuota || 0) - (provider.dailyUsed || 0));

  const filteredLedger = useMemo(() => {
    return [...ledger]
      .reverse()
      .filter((entry) => (taskFilter === 'ALL' ? true : entry.task === taskFilter));
  }, [ledger, taskFilter]);

  const handleSync = async () => {
    if (syncing) return;
    playSfx('click', soundPack);
    setSyncing(true);
    try {
      await onRefreshProvider();
    } finally {
      setTimeout(() => setSyncing(false), 350);
    }
  };

  const handleConfirmClear = () => {
    playSfx('modal', soundPack);
    onOpenModal({
      mode: 'confirm',
      title: lang === 'fa' ? 'پاکسازی گزارش مصرف' : 'Clear Usage Ledger',
      message:
        lang === 'fa'
          ? 'تمام ردیف‌های گزارش مصرف محلی پاک شوند؟'
          : 'Clear all recorded local usage ledger entries?',
      confirmLabel: lang === 'fa' ? 'پاکسازی' : 'Clear',
      onConfirm: onClearLedger,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <SectionHero
        lang={lang}
        title={lang === 'fa' ? 'مدیریت اعتبار، گزارش مصرف و استعلام قیمت لحظه‌ای' : 'Credits, Usage Ledger & Live Pricing'}
        subtitle={
          lang === 'fa'
            ? 'پایش دقیق کردیت‌های ماهانه و روزانه، جدول تعرفه لحظه‌ای مدل‌ها و سابقه عملیات استودیو'
            : 'Monitor monthly and daily quotas, inspect live model pricing, and audit your studio usage ledger'
        }
        actions={
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="studio-btn-primary text-xs py-2 px-3.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {lang === 'fa' ? 'به‌روزرسانی و استعلام قیمت زنده' : 'Sync Live Balance & Pricing'}
          </button>
        }
      />

      {!isConnected && (
        <div
          className="studio-card p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <div className="space-y-1 text-xs">
            <div className="font-extrabold" style={{ color: 'var(--warn)' }}>
              {lang === 'fa' ? 'وضعیت: متصل نیست — کلید API فعال یافت نشد' : 'Status: Not Connected — No Active API Key Verified'}
            </div>
            <p style={{ color: 'var(--text-secondary)' }}>
              {provider.protocol === 'gemini'
                ? lang === 'fa'
                  ? 'هیچ کلید پیش‌فرضی روی کد قرار ندارد. برای فعال‌سازی Google Gemini مقدار GEMINI_API_KEY را در فایل .env سرور تنظیم کنید یا به بخش تنظیمات بروید.'
                  : 'No default API key is bundled. Configure GEMINI_API_KEY in your server .env file or switch to another provider in Settings.'
                : lang === 'fa'
                  ? 'هنوز کلید API برای این ارائه‌دهنده وارد نکرده‌اید. به محض وارد کردن کلید، موجودی و مدل‌های شما به‌صورت زنده استعلام گرفته می‌شوند.'
                  : 'Enter your API key in Settings to automatically query live balance and available models.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="studio-btn-secondary text-xs py-2 shrink-0"
          >
            {lang === 'fa' ? 'ورود به تنظیمات اتصال' : 'Open Connection Settings'}
          </button>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="studio-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'fa' ? 'موجودی / وضعیت API' : 'Balance / API Status'}
          </div>
          <div
            className="text-2xl font-extrabold font-mono-num mt-1.5"
            style={{ color: isConnected ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {!isConnected
              ? lang === 'fa'
                ? 'متصل نیست'
                : 'Not Connected'
              : hasLiveBalance
                ? provider.balance.remaining!.toLocaleString(numLocale)
                : hasLocalQuota
                  ? remainingMonthly.toLocaleString(numLocale)
                  : lang === 'fa'
                    ? 'متصل'
                    : 'Connected'}
          </div>
          <div className="text-[11px] font-mono-num mt-1" style={{ color: 'var(--text-muted)' }}>
            {!isConnected
              ? lang === 'fa'
                ? 'پس از اتصال کلید API استعلام می‌شود'
                : 'Queried once an API key is active'
              : hasLiveBalance
                ? `${provider.balance.unit}${provider.balance.total !== null ? ` / ${provider.balance.total.toLocaleString(numLocale)}` : ''}`
                : hasLocalQuota
                  ? lang === 'fa'
                    ? `سقف ماهانه: ${provider.monthlyQuota.toLocaleString('fa-IR')} ${provider.balance.unit}`
                    : `Quota: ${provider.monthlyQuota.toLocaleString('en-US')} ${provider.balance.unit}`
                  : provider.balance.note || (lang === 'fa' ? 'اتصال زنده تایید شد' : 'Live API verified')}
          </div>
        </div>

        <div className="studio-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'fa' ? 'سهمیه روزانه باقی‌مانده' : 'Daily Remaining'}
          </div>
          <div
            className="text-2xl font-extrabold font-mono-num mt-1.5"
            style={{ color: isConnected ? 'var(--accent-2)' : 'var(--text-muted)' }}
          >
            {!isConnected || !hasLocalQuota ? '--' : remainingDaily.toLocaleString(numLocale)}
          </div>
          <div className="text-[11px] font-mono-num mt-1" style={{ color: 'var(--text-muted)' }}>
            {!isConnected
              ? lang === 'fa'
                ? 'بدون کلید متصل'
                : 'No active API key'
              : hasLocalQuota
                ? lang === 'fa'
                  ? `مصرف امروز: ${provider.dailyUsed.toLocaleString('fa-IR')} از ${provider.dailyQuota.toLocaleString('fa-IR')}`
                  : `Used today: ${provider.dailyUsed} / ${provider.dailyQuota}`
                : lang === 'fa'
                  ? `مصرف ثبت‌شده امروز: ${provider.dailyUsed.toLocaleString('fa-IR')}`
                  : `Logged today: ${provider.dailyUsed}`}
          </div>
        </div>

        <div className="studio-card p-4">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'fa' ? 'کل توکن پردازش‌شده' : 'Total Tokens Processed'}
          </div>
          <div className="text-2xl font-extrabold font-mono-num mt-1.5" style={{ color: 'var(--text-primary)' }}>
            {(provider.totalTokens || 0).toLocaleString(numLocale)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fa' ? provider.nameFa : provider.nameEn}
          </div>
        </div>

        <div className="studio-card p-4">
          <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'fa' ? 'رهگیری سهمیه محلی (اختیاری)' : 'Optional Local Quota Tracker'}
          </div>
          <select
            value={provider.tierId}
            disabled={!isConnected}
            onChange={(e) => {
              const found = tierList.find((t) => t.id === e.target.value);
              if (found) onChangeTier(found.id, found.monthly, found.daily);
            }}
            className="studio-select text-xs disabled:opacity-55"
          >
            {tierList.map((t) => (
              <option key={t.id} value={t.id}>
                {lang === 'fa' ? t.labelFa : t.labelEn}
              </option>
            ))}
          </select>
          {provider.balance.updatedAt && (
            <div className="text-[10.5px] font-mono-num mt-2" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fa' ? 'آخرین استعلام:' : 'Synced:'}{' '}
              {new Date(provider.balance.updatedAt).toLocaleTimeString(numLocale)}
            </div>
          )}
        </div>
      </div>

      {/* Live Pricing Inquiry Table */}
      <div className="studio-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {lang === 'fa' ? 'جدول استعلام قیمت لحظه‌ای مدل‌ها' : 'Live Model Pricing Inquiry Table'}
          </h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {provider.balance.note ||
              (lang === 'fa'
                ? 'تعرفه‌های Google Flow و Interactions API'
                : 'Google Flow & Interactions API pricing')}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b text-start" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                <th className="py-2.5 px-3 text-start font-bold">{lang === 'fa' ? 'شناسه مدل' : 'Model ID'}</th>
                <th className="py-2.5 px-3 text-start font-bold">{lang === 'fa' ? 'دسته' : 'Category'}</th>
                <th className="py-2.5 px-3 text-start font-bold">{lang === 'fa' ? 'تعرفه / توضیح' : 'Pricing Note'}</th>
                <th className="py-2.5 px-3 text-start font-bold">{lang === 'fa' ? 'سطح' : 'Tier'}</th>
              </tr>
            </thead>
            <tbody>
              {(provider.livePricing.length > 0
                ? provider.livePricing
                : [
                    { id: 'gemini-4-hydrogen', category: 'chat', pricingNote: 'رایگان در AI Studio Free Tier · بسیار سریع', tier: 'Free / Pay-as-you-go' },
                    { id: 'flux-free', category: 'image', pricingNote: '۰ کردیت · موتور رایگان بدون نیاز به Billing', tier: 'Free' },
                    { id: 'gemini-nano-banana-2.1', category: 'image', pricingNote: '۰ کردیت در Google Flow · نیازمند کلید Paid', tier: 'Paid API' },
                    { id: 'gemini-omni-1.2-flash', category: 'video', pricingNote: 'Flow: 360p (20cr) · 720p 15s (60cr) · 4K (+50cr)', tier: 'Paid API' },
                    { id: 'gemini-4-live', category: 'live', pricingNote: 'مکالمه صوتی زنده WebSocket (v1beta)', tier: 'Free / Paid' },
                    { id: 'gemini-4-live-translate', category: 'live', pricingNote: 'ترجمه صوتی هم‌زمان (v1beta)', tier: 'Free / Paid' },
                    { id: 'gemini-3.8-flash-lite-tts', category: 'audio', pricingNote: 'گویندگی WAV سریع (v1beta)', tier: 'Free / Paid' },
                    { id: 'gemini-3.5-transcribe', category: 'audio', pricingNote: 'رونویسی دقیق صوت (v1beta)', tier: 'Free / Paid' },
                  ]
              ).map((row) => (
                <tr
                  key={row.id}
                  className="border-b transition-colors"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <td className="py-2.5 px-3 font-mono-num font-bold" style={{ color: 'var(--text-primary)' }}>
                    {row.id}
                  </td>
                  <td className="py-2.5 px-3 font-semibold" style={{ color: 'var(--accent-2)' }}>
                    {row.category}
                  </td>
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-secondary)' }}>
                    {row.pricingNote}
                  </td>
                  <td className="py-2.5 px-3 font-mono-num" style={{ color: 'var(--text-muted)' }}>
                    {row.tier}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Usage Ledger */}
      <div className="studio-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Activity className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            {lang === 'fa' ? 'دفترچه گزارش مصرف' : 'Usage Ledger'} ({filteredLedger.length})
          </h3>
          <div className="flex items-center gap-2">
            <select
              value={taskFilter}
              onChange={(e) => setTaskFilter(e.target.value)}
              className="studio-select text-xs py-1.5 w-auto"
            >
              <option value="ALL">{lang === 'fa' ? 'همه بخش‌ها' : 'All Tasks'}</option>
              <option value="chat">{lang === 'fa' ? 'گفت‌وگو' : 'Chat'}</option>
              <option value="image">{lang === 'fa' ? 'تصویر' : 'Image'}</option>
              <option value="video">{lang === 'fa' ? 'ویدیو' : 'Video'}</option>
              <option value="edit">{lang === 'fa' ? 'ویرایش AI' : 'AI Edit'}</option>
              <option value="subtitle">{lang === 'fa' ? 'زیرنویس' : 'Subtitles'}</option>
              <option value="tts">{lang === 'fa' ? 'گویندگی TTS' : 'TTS'}</option>
              <option value="transcribe">{lang === 'fa' ? 'رونویسی' : 'Transcribe'}</option>
            </select>
            {ledger.length > 0 && (
              <button
                type="button"
                onClick={handleConfirmClear}
                className="studio-btn-danger py-1.5 px-2.5 text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {lang === 'fa' ? 'پاکسازی' : 'Clear'}
              </button>
            )}
          </div>
        </div>

        {filteredLedger.length === 0 ? (
          <div className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Coins className="w-6 h-6 mx-auto mb-2 opacity-50" />
            {lang === 'fa' ? 'هنوز عملیاتی در گزارش مصرف ثبت نشده است.' : 'No usage entries recorded yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'زمان' : 'Time'}</th>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'بخش' : 'Task'}</th>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'مدل' : 'Model'}</th>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'کردیت' : 'Credits'}</th>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'توکن' : 'Tokens'}</th>
                  <th className="py-2 px-3 text-start">{lang === 'fa' ? 'وضعیت' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.map((entry) => (
                  <tr key={entry.id} className="border-b" style={{ borderColor: 'var(--border)' }}>
                    <td className="py-2 px-3 font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      {new Date(entry.timestamp).toLocaleTimeString(numLocale)}
                    </td>
                    <td className="py-2 px-3 font-semibold">{entry.task}</td>
                    <td className="py-2 px-3 font-mono-num">{entry.model}</td>
                    <td className="py-2 px-3 font-mono-num font-bold" style={{ color: 'var(--accent)' }}>
                      {entry.credits.toLocaleString(numLocale)}
                    </td>
                    <td className="py-2 px-3 font-mono-num">{entry.tokens.toLocaleString(numLocale)}</td>
                    <td className="py-2 px-3">
                      <span
                        className="inline-flex items-center gap-1 font-bold"
                        style={{
                          color:
                            entry.status === 'ok'
                              ? 'var(--ok)'
                              : entry.status === 'cancelled'
                                ? 'var(--warn)'
                                : 'var(--danger)',
                        }}
                      >
                        {entry.status === 'ok' && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {entry.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
