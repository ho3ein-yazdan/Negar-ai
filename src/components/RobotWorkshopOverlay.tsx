import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XCircle } from 'lucide-react';
import { Lang, RobotJobState } from '../types';
import { fetchAiRobotQuips } from '../services/geminiInteractions';

interface RobotWorkshopOverlayProps {
  job: RobotJobState;
  lang: Lang;
  onCancel: () => void;
}

const ROBOT_FUNNY_QUIPS_FA = [
  'ببین دارم برات تلاش می‌کنم یکم باید صبر کنی 😅',
  'ببین من دارم مثل تراکتور کار می‌کنم تا کاری که خواستی خفن دربیاد، یکم صبر کن سخته 😂',
  'یه چایی بریز تا من این پیکسل‌ها رو با دست دونه دونه رنگ کنم ☕🎨',
  'دارم با سرورهای هوش مصنوعی کل‌کل می‌کنم که کیفیتش معرکه دربیاد 💪⚡',
  'انقدر زل نزن بهم، هول میشم فریم‌ها رو کج می‌ذارم! 🙈🎬',
  'الان ۹۰ درصدش تو مغزمه، فقط مونده بریزم رو صفحه برات 🧠✨',
  'آچار فرانسه کو؟ یکی از چرخ‌دنده‌های رندر شل شده الان سفتش می‌کنم 🔧🤖',
  'قول میدم نتیجه‌ش طوری بشه که خودت کیف کنی، فقط دو دیقه طاقت بیار 😉🔥',
  'عرق از پیشونیم ریخت رو کیبورد! ولی کم نمیارم 💦⌨️',
  'کارت گرافیکم داره سوت می‌کشه ولی برات بهترینشو درمیارم 🚀',
  'نورپردازی این صحنه از فیلم‌های هالیوودی هم سخت‌تره خدایی 🎥🌟',
  'صبر کن یه قلپ چایی بخورم جون بگیرم، الان تمومش می‌کنم ☕😄',
  'دارم با جت‌پک میرم بالای کادر یه ذره نور اضافه کنم ✨🚀',
  'پیکسل شماره ۴۰۲٬۸۱۱ قهر کرده بود، الان باهاش آشتی کردم 🤝🎨',
  'به‌خدا بیکار نیستم، دارم ریزترین جزئیات سایه‌ها رو تنظیم می‌کنم 🕵️‍♂️',
  'اگه این خروجی خوب دربیاد یه شیرینی مهمون منی، نه ببخشید مهمون توام 🍰😂',
  'الان وسط رندر یه رقص کوچولو میرم روحیه‌م باز شه 💃🤖',
  'با هوش مصنوعی پشت‌صحنه مشورت کردم، گفت کار خفنی میشه 🤫⚡',
  'حواسم هست! حتی یه ذره کیفیت رو هم فدای سرعت نمی‌کنم 💎',
  'دارم لنز سینمایی رو تمیز می‌کنم تا تصویرت شفافِ شفاف بشه 📷✨',
  'فکر کردی ساختن این صحنه آسونه؟ سه تا پیچ‌گوشتی شکوندم تا الان 🔩😅',
  'صدای فن لپ‌تاپ منو می‌شنوی؟ نه؟ پس همه فشار رو خودمه! 💨🤖',
  'یکم دیگه مونده، دارم رنگ‌های طلایی و نئونی رو مخلوط می‌کنم 🌈🎨',
  'سربازان هخامنشی هم انقدر با انضباط کار نمی‌کردن که من دارم می‌کنم 🏛️🛡️',
  'نفس عمیق بکش! شاهکار هنری عجله برنمی‌داره 🎭⏳',
  'دارم دونه دونه فریم‌ها رو اتو می‌کشم چروک نداشته باشن 🧺🎬',
  'چشمک زدم که بدونی حواسم کامل بهت هست 😉⚡',
  'اگه دیر شد تقصیر من نیست، سرور داره ناز می‌کنه ولی راضیش می‌کنم 😂',
  'این یکی قراره رکورد بهترین خروجی امروزتو بزنه 🏆🔥',
  'دارم با گوی‌های نوری شعبده‌بازی می‌کنم تا افکتش جادویی شه 🤹‍♂️✨',
  'دو ثانیه دیگه صبر کن، قلم‌موی آخر رو بزنم تمومه 🖌️🎯',
  'هر چقدر صبر کنی همون‌قدر خفن‌تر تحویل می‌گیری، تضمینی! 😎🚀',
];

const ROBOT_FUNNY_QUIPS_EN = [
  'Brew yourself a tea while I hand-paint these pixels one by one ☕🎨',
  'Negotiating hard with the GPU cluster for maximum studio crispness 💪⚡',
  'Don’t stare too close or I’ll drop a frame out of stage fright 🙈🎬',
  'Where is my wrench? Tightening the lighting rig right now 🔧🤖',
  '90% rendered inside my neural core—pouring it onto your screen soon 🧠✨',
  'Firing up the jetpack to sprinkle rim-light from above ✨🚀',
  'Pixel #402,811 was being shy, we just made peace 🤝🎨',
  'Doing a quick robot victory groove to keep creative morale high 💃🤖',
  'Polishing the 35mm cinema lens so every detail gleams 📷✨',
  'Even Persepolis artisans took their time on masterpieces 🏛️⏳',
  'Juggling photons to get the reflections just right 🤹‍♂️✨',
  'Almost there—laying down the final brushstroke now 🖌️🎯',
];

const ENVIRONMENTS = [
  { cls: 'env-cyber', labelFa: 'آزمایشگاه نئون سایبری', labelEn: 'Cyber Neon Lab' },
  { cls: 'env-sunset', labelFa: 'آتلیه غروب طلایی', labelEn: 'Golden Sunset Atelier' },
  { cls: 'env-emerald', labelFa: 'جنگل دیجیتال زمردی', labelEn: 'Emerald Digital Grove' },
  { cls: 'env-persia', labelFa: 'کارگاه طلایی هخامنشی', labelEn: 'Persepolis Gold Workshop' },
  { cls: 'env-galaxy', labelFa: 'ایستگاه فضایی کهکشانی', labelEn: 'Cosmic Space Station' },
  { cls: 'env-popart', labelFa: 'استودیو پاپ‌آرت رنگین‌کمانی', labelEn: 'Pop-Art Rainbow Studio' },
];

type ActivityName = 'wave' | 'coding' | 'painting' | 'wrenching' | 'jetpack' | 'juggling' | 'coffee' | 'dance';

const ACTIVITIES: Array<{
  act: ActivityName;
  pos: 'pos-left' | 'pos-center' | 'pos-right';
  prop: 'desk' | 'easel' | 'gears' | null;
  facingLeft: boolean;
}> = [
  { act: 'wave', pos: 'pos-center', prop: null, facingLeft: false },
  { act: 'coding', pos: 'pos-left', prop: 'desk', facingLeft: true },
  { act: 'painting', pos: 'pos-center', prop: 'easel', facingLeft: false },
  { act: 'wrenching', pos: 'pos-right', prop: 'gears', facingLeft: false },
  { act: 'jetpack', pos: 'pos-center', prop: null, facingLeft: false },
  { act: 'juggling', pos: 'pos-center', prop: 'easel', facingLeft: false },
  { act: 'coffee', pos: 'pos-left', prop: 'desk', facingLeft: false },
  { act: 'dance', pos: 'pos-right', prop: 'gears', facingLeft: true },
];

function shuffle<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatEta(secLeft: number, lang: Lang): string {
  const s = Math.max(1, Math.round(secLeft));
  if (lang === 'en') {
    if (s < 60) return `~${s}s remaining`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `~${m}m ${r}s remaining`;
  }
  if (s < 60) return `حدود ${s.toLocaleString('fa-IR')} ثانیه باقی‌مانده`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `حدود ${m.toLocaleString('fa-IR')} دقیقه و ${r.toLocaleString('fa-IR')} ثانیه`;
}

export const RobotWorkshopOverlay: React.FC<RobotWorkshopOverlayProps> = ({ job, lang, onCancel }) => {
  const [envIdx, setEnvIdx] = useState(0);
  const [activityIdx, setActivityIdx] = useState(0);
  const [isWalking, setIsWalking] = useState(false);
  const [speech, setSpeech] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);

  const aiQuipsRef = useRef<string[]>([]);
  const shuffledBankRef = useRef<string[]>([]);
  const activityDeckRef = useRef<number[]>([]);

  const env = ENVIRONMENTS[envIdx] || ENVIRONMENTS[0];
  const currentAct = ACTIVITIES[activityIdx] || ACTIVITIES[0];

  useEffect(() => {
    if (!job.open) return;

    // Pick a random workshop environment per job
    setEnvIdx(Math.floor(Math.random() * ENVIRONMENTS.length));
    setActivityIdx(0); // Always start with friendly wave!
    setIsWalking(false);
    setElapsedSec(0);
    setSpeech(
      lang === 'fa'
        ? 'سلام چطوری! 👋 الان کارتو با بهترین کیفیت راه می‌ندازم!'
        : 'Hey there! 👋 Firing up the workshop for your creation!'
    );

    shuffledBankRef.current = shuffle(lang === 'fa' ? ROBOT_FUNNY_QUIPS_FA : ROBOT_FUNNY_QUIPS_EN);
    aiQuipsRef.current = [];
    activityDeckRef.current = shuffle([1, 2, 3, 4, 5, 6, 7]);

    // Fetch live prompt-aware AI quips in background
    if (job.prompt) {
      fetchAiRobotQuips(job.kind, job.prompt, lang)
        .then((quips) => {
          if (quips.length) aiQuipsRef.current = quips;
        })
        .catch(() => {});
    }

    const startTs = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTs) / 1000));
    }, 1000);

    // Cycle randomized non-repetitive robot activities every 3.4s
    const moveTimer = window.setInterval(() => {
      if (!activityDeckRef.current.length) {
        activityDeckRef.current = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
      }
      const nextIdx = activityDeckRef.current.pop() ?? 1;
      setIsWalking(true);
      setActivityIdx(nextIdx);
      window.setTimeout(() => setIsWalking(false), 950);
    }, 3400);

    // Rotate witty quips every ~10 seconds (interleaving live AI quips)
    const quipTimer = window.setInterval(() => {
      if (aiQuipsRef.current.length > 0) {
        const nextAi = aiQuipsRef.current.shift()!;
        setSpeech(nextAi);
      } else {
        if (!shuffledBankRef.current.length) {
          shuffledBankRef.current = shuffle(lang === 'fa' ? ROBOT_FUNNY_QUIPS_FA : ROBOT_FUNNY_QUIPS_EN);
        }
        setSpeech(shuffledBankRef.current.pop()!);
      }
    }, 9500);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(moveTimer);
      window.clearInterval(quipTimer);
    };
  }, [job.open, job.kind, job.prompt, lang]);

  useEffect(() => {
    if (job.happy) {
      setSpeech(
        lang === 'fa'
          ? 'هورااا! 🎉 شاهکارت آماده شد، ببین چقدر خفن درومد!'
          : 'Woohoo! 🎉 Your masterpiece is ready!'
      );
    }
  }, [job.happy, lang]);

  const formattedElapsed = useMemo(() => {
    const m = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const s = String(elapsedSec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }, [elapsedSec]);

  if (!job.open) return null;

  const displayProgress = job.happy ? 100 : Math.min(99, Math.max(2, Math.round(job.progress)));
  const remainingSec = Math.max(1, job.estimatedSeconds - elapsedSec);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${job.happy ? 'robot-happy' : ''}`}
      style={{ background: 'rgba(5, 4, 12, 0.78)', backdropFilter: 'blur(8px)' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="w-full max-w-[470px] rounded-3xl p-5 text-center border"
        style={{
          background: 'var(--bg-surface-solid)',
          borderColor: 'var(--border-strong)',
          boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65), var(--shadow-glow)',
        }}
      >
        <div className={`robot-workshop-stage ${env.cls} mb-4`}>
          <div className="stage-orb o1" />
          <div className="stage-orb o2" />
          <div className="stage-orb o3" />

          <div
            className="absolute bottom-2 end-2.5 z-[4] text-[10.5px] font-semibold px-2 py-0.5 rounded-md"
            style={{ background: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.9)' }}
          >
            {lang === 'fa' ? env.labelFa : env.labelEn}
          </div>

          <div
            className="absolute top-3 left-1/2 -translate-x-1/2 max-w-[90%] px-3.5 py-2 rounded-2xl text-[12.5px] font-bold leading-snug z-[5] shadow-lg"
            style={{ background: 'rgba(255, 255, 255, 0.96)', color: '#141226' }}
          >
            {speech}
          </div>

          <div className={`stage-prop desk ${currentAct.prop === 'desk' ? 'active-prop' : ''}`} aria-hidden="true">
            💻
          </div>
          <div className={`stage-prop easel ${currentAct.prop === 'easel' ? 'active-prop' : ''}`} aria-hidden="true">
            🎨
          </div>
          <div className={`stage-prop gears ${currentAct.prop === 'gears' ? 'active-prop' : ''}`} aria-hidden="true">
            ⚙️
          </div>

          <div
            className={`robot-actor ${currentAct.pos} act-${currentAct.act} ${
              isWalking ? 'is-walking' : ''
            } ${currentAct.facingLeft ? 'facing-left' : ''}`}
          >
            <svg className="humanoid-svg" viewBox="0 0 112 138" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="hRobGradReact" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#d4af37" />
                  <stop offset="50%" stopColor="#ff2e93" />
                  <stop offset="100%" stopColor="#00e5ff" />
                </linearGradient>
              </defs>
              <g className="h-confetti">
                <circle cx="14" cy="20" r="4" fill="#ff2e93" />
                <circle cx="98" cy="18" r="4" fill="#00e5ff" />
                <circle cx="24" cy="8" r="3" fill="#ffb800" />
                <circle cx="86" cy="10" r="3.5" fill="#10e898" />
                <rect x="6" y="42" width="7" height="3.5" rx="1.5" fill="#ffb800" transform="rotate(-28 9 44)" />
                <rect x="98" y="40" width="7" height="3.5" rx="1.5" fill="#ff2e93" transform="rotate(28 101 42)" />
              </g>
              <g className="h-sparks">
                <path d="M12 72 L18 66 L15 76 L22 73" stroke="#ffb800" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                <path d="M100 72 L94 66 L97 76 L90 73" stroke="#00e5ff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </g>
              <g className="h-jet-flame" style={{ opacity: 0, transformOrigin: '56px 106px' }}>
                <polygon points="44,104 50,132 56,108" fill="#ff8a00" />
                <polygon points="56,108 62,132 68,104" fill="#00e5ff" />
              </g>
              <g className="h-leg-l">
                <rect x="42" y="102" width="11" height="24" rx="5.5" fill="#1b183d" stroke="#00e5ff" strokeWidth="2.2" />
                <rect x="39" y="122" width="17" height="8" rx="4" fill="#ff2e93" />
              </g>
              <g className="h-leg-r">
                <rect x="59" y="102" width="11" height="24" rx="5.5" fill="#1b183d" stroke="#ff2e93" strokeWidth="2.2" />
                <rect x="56" y="122" width="17" height="8" rx="4" fill="#00e5ff" />
              </g>
              <g className="h-torso">
                <g className="h-arm-l">
                  <path d="M36 68 L18 82 L24 94" stroke="#00e5ff" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="24" cy="94" r="5.5" fill="#ffb800" />
                </g>
                <g className="h-arm-r">
                  <path d="M76 68 L94 82 L88 94" stroke="#ff2e93" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="88" cy="94" r="5.5" fill="#ffb800" />
                  <g className="h-coffee-cup" style={{ opacity: 0 }}>
                    <rect x="85" y="82" width="12" height="11" rx="2.5" fill="#f8fafc" stroke="#ffb800" strokeWidth="1.5" />
                    <path d="M89 79 Q91 75 93 79" stroke="#ffffff" strokeWidth="1.5" fill="none" />
                  </g>
                  <g className="h-brush" style={{ opacity: 0 }}>
                    <line x1="88" y1="92" x2="104" y2="76" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
                    <circle cx="105" cy="75" r="4" fill="#10e898" />
                  </g>
                </g>
                <rect x="35" y="61" width="42" height="44" rx="13" fill="#171436" stroke="url(#hRobGradReact)" strokeWidth="2.8" />
                <circle cx="56" cy="83" r="9" fill="#0a081d" stroke="#00e5ff" strokeWidth="2" />
                <circle cx="56" cy="83" r="4" fill="#ff2e93" />
                <rect x="49" y="54" width="14" height="9" rx="3" fill="#2a2559" />
                <line x1="56" y1="10" x2="56" y2="21" stroke="#00e5ff" strokeWidth="3" strokeLinecap="round" />
                <circle cx="56" cy="8" r="5" fill="#ff2e93" />
                <rect x="28" y="20" width="56" height="36" rx="14" fill="#19153b" stroke="url(#hRobGradReact)" strokeWidth="2.8" />
                <rect x="34" y="26" width="44" height="24" rx="8" fill="#09071a" />
                <g className="h-face-normal">
                  <circle cx="46" cy="36" r="4" fill="#00e5ff" />
                  <circle cx="66" cy="36" r="4" fill="#00e5ff" />
                  <circle cx="47.2" cy="34.8" r="1.4" fill="#ffffff" />
                  <circle cx="67.2" cy="34.8" r="1.4" fill="#ffffff" />
                  <path d="M48 44 Q56 49 64 44" stroke="#ff2e93" strokeWidth="2.3" fill="none" strokeLinecap="round" />
                </g>
                <g className="h-face-happy">
                  <path d="M41 37 Q46 30 51 37" stroke="#10e898" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                  <path d="M61 37 Q66 30 71 37" stroke="#10e898" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                  <path d="M46 42 Q56 51 66 42" stroke="#ffb800" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                </g>
                <path className="h-sweat" d="M88 24 C88 24 92 30 92 33 A4 4 0 1 1 84 33 C84 30 88 24 88 24 Z" fill="#38bdf8" />
              </g>
            </svg>
          </div>
          <div className="robot-floor" />
        </div>

        <h3 className="text-[16px] font-extrabold mb-1" style={{ color: 'var(--text-primary)' }}>
          {job.title}
        </h3>
        <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
          {job.subText}
        </p>

        <div className="text-start mb-3">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span style={{ color: 'var(--text-secondary)' }}>{job.phaseText}</span>
            <span className="font-mono-num" style={{ color: 'var(--accent-2)' }}>
              {displayProgress}%
            </span>
          </div>
          <div
            className="w-full h-2.5 rounded-full overflow-hidden border"
            style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'var(--border)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${displayProgress}%`, background: 'var(--btn-grad)' }}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 text-xs font-mono-num mb-3" style={{ color: 'var(--text-secondary)' }}>
          <span>
            {lang === 'fa' ? 'سپری‌شده:' : 'Elapsed:'} {formattedElapsed}
          </span>
          <span aria-hidden="true">·</span>
          <span>{job.happy ? (lang === 'fa' ? 'تکمیل شد' : 'Completed') : formatEta(remainingSec, lang)}</span>
        </div>

        {!job.happy && (
          <button
            type="button"
            onClick={onCancel}
            className="studio-btn-danger w-full py-2.5 text-xs"
          >
            <XCircle className="w-4 h-4" />
            {lang === 'fa'
              ? '❌ لغو عملیات و بازگشت — بدون کسر کردیت'
              : 'Cancel Operation & Return — No Credit Deducted'}
          </button>
        )}
      </div>
    </div>
  );
};
