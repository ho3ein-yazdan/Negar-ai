import React from 'react';
import { Lang } from '../types';

interface SectionHeroProps {
  title: string;
  subtitle: string;
  lang: Lang;
  actions?: React.ReactNode;
}

function ImmortalGuardSvg({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 86"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <line x1="14" y1="8" x2="14" y2="82" stroke="#d4af37" strokeWidth="2.6" strokeLinecap="round" />
      <polygon points="14,2 10,12 18,12" fill="#f5dc86" />
      <circle cx="14" cy="81" r="3" fill="#d4af37" />
      <rect x="27" y="10" width="22" height="10" rx="3" fill="#d4af37" />
      <rect x="25" y="18" width="26" height="4" rx="1.5" fill="#1e5aa8" />
      <circle cx="38" cy="29" r="8" fill="#c98f5b" />
      <path d="M31 32 Q38 41 45 32 L43 39 Q38 44 33 39 Z" fill="#1f160d" />
      <path d="M24 41 L52 41 L55 77 L21 77 Z" fill="#1e4b8f" stroke="#d4af37" strokeWidth="2" />
      <path d="M38 41 L38 77" stroke="#d4af37" strokeWidth="1.8" strokeDasharray="3 3" />
      <ellipse cx="47" cy="57" rx="9" ry="13" fill="#9a4a24" stroke="#d4af37" strokeWidth="2" />
      <circle cx="47" cy="57" r="3.5" fill="#f5dc86" />
    </svg>
  );
}

export const SectionHero: React.FC<SectionHeroProps> = ({ title, subtitle, lang, actions }) => {
  return (
    <div className="section-hero">
      <div className="achaemenid-ornament" aria-hidden="true">
        {lang === 'fa' ? 'پندار نیک · گفتار نیک · کردار نیک' : 'Good Thoughts · Good Words · Good Deeds'}
      </div>
      <ImmortalGuardSvg className="achaemenid-hero-guards guard-right" />
      <ImmortalGuardSvg className="achaemenid-hero-guards guard-left" />
      <div className="min-w-0 flex-1">
        <h2
          className="text-[17.5px] font-extrabold tracking-tight leading-snug"
          style={{ color: 'var(--text-primary)', textWrap: 'balance' }}
        >
          {title}
        </h2>
        <p className="text-[12.5px] mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
};
