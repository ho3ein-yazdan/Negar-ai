import React, { useEffect, useState } from 'react';
import { RefreshCw, Coins, Unplug, CheckCircle2 } from 'lucide-react';
import { Lang, ProviderConfig } from '../types';

interface TopbarCreditsPillProps {
  provider: ProviderConfig;
  lang: Lang;
  onRefresh: () => Promise<void>;
  onOpenCredits: () => void;
}

export const TopbarCreditsPill: React.FC<TopbarCreditsPillProps> = ({
  provider,
  lang,
  onRefresh,
  onOpenCredits,
}) => {
  const [refreshing, setRefreshing] = useState(false);

  const has3pKey = provider.protocol === 'gemini' || Boolean(provider.providerApiKey?.trim());
  const isConnected = has3pKey && Boolean(provider.balance.verified || (provider.balance.live && provider.balance.remaining !== null));

  useEffect(() => {
    if (!has3pKey) return;
    const timer = window.setInterval(() => {
      onRefresh().catch(() => {});
    }, 30000);
    return () => window.clearInterval(timer);
  }, [has3pKey, onRefresh]);

  const handleManualRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setRefreshing(false), 380);
    }
  };

  const hasLiveBalance = isConnected && provider.balance.live && provider.balance.remaining !== null;
  const hasLocalQuota =
    isConnected &&
    provider.tierId !== 'none' &&
    provider.tierId !== 'payg' &&
    (provider.monthlyQuota > 0 || provider.dailyQuota > 0);

  const remainingMonthly = Math.max(0, (provider.monthlyQuota || 0) - (provider.monthlyUsed || 0));
  const remainingDaily = Math.max(0, (provider.dailyQuota || 0) - (provider.dailyUsed || 0));
  const displayRemaining = hasLiveBalance
    ? provider.balance.remaining!
    : provider.monthlyQuota > 0
      ? remainingMonthly + remainingDaily
      : remainingDaily;

  const numLocale = lang === 'fa' ? 'fa-IR' : 'en-US';
  const unitLabel = lang === 'fa' ? provider.balance.unit || 'کردیت' : 'cr';

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-xl border cursor-pointer transition-colors shrink-0"
      style={{
        background: 'var(--bg-elevated)',
        borderColor: isConnected ? 'var(--border)' : 'var(--border)',
      }}
      onClick={onOpenCredits}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onOpenCredits();
      }}
      title={
        isConnected
          ? lang === 'fa'
            ? 'مشاهده جزئیات مصرف و استعلام قیمت'
            : 'View credits & live pricing'
          : lang === 'fa'
            ? 'کلید API هنوز متصل نشده است — برای تنظیم کلیک کنید'
            : 'No API key connected yet — click to inspect'
      }
    >
      {!isConnected ? (
        <>
          <Unplug className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <span className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
            {lang === 'fa' ? 'متصل نیست' : 'Not Connected'}
          </span>
        </>
      ) : hasLiveBalance || hasLocalQuota ? (
        <>
          <Coins className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span className="font-bold font-mono-num" style={{ color: 'var(--text-primary)' }}>
              {displayRemaining.toLocaleString(numLocale)}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>{unitLabel}</span>
            <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
            <span className="hidden sm:inline text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fa'
                ? `مصرف امروز: ${(provider.dailyUsed || 0).toLocaleString('fa-IR')}`
                : `Today: ${provider.dailyUsed || 0}`}
            </span>
          </div>
        </>
      ) : (
        <>
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ok)' }} />
          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span className="font-bold" style={{ color: 'var(--ok)' }}>
              {lang === 'fa' ? 'API متصل' : 'API Connected'}
            </span>
            {(provider.dailyUsed || 0) > 0 && (
              <>
                <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="hidden sm:inline text-[11px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'fa'
                    ? `امروز: ${(provider.dailyUsed || 0).toLocaleString('fa-IR')}`
                    : `Today: ${provider.dailyUsed || 0}`}
                </span>
              </>
            )}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={handleManualRefresh}
        className="p-1 rounded-lg transition-colors hover:opacity-80 cursor-pointer"
        style={{ color: 'var(--accent-2)' }}
        aria-label={lang === 'fa' ? 'بررسی و استعلام اعتبار' : 'Verify & refresh credits'}
      >
        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
};
