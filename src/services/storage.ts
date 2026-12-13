import { StudioState } from '../types';
import { INITIAL_PROVIDERS } from './providers';

const STORAGE_KEY = 'negar_studio_react_v1';
const IDB_NAME = 'negar_studio_media_v1';
const IDB_STORE = 'blobs';
const SCHEMA_VERSION = 6;

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function monthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

export function createDefaultState(): StudioState {
  const now = new Date().toISOString();
  const cid = `chat_${Date.now()}`;
  const ipid = `ip_${Date.now()}`;
  const vpid = `vp_${Date.now()}`;
  const providers = JSON.parse(JSON.stringify(INITIAL_PROVIDERS));
  for (const key of Object.keys(providers)) {
    providers[key].lastDayKey = todayKey();
    providers[key].lastMonthKey = monthKey();
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    lang: 'fa',
    theme: 'achaemenid-cyrus',
    font: 'vazirmatn',
    soundPack: 'neon',
    activeView: 'chat',
    activeProviderId: 'google',
    providers,
    defaults: {
      chat: 'gemini-4-hydrogen',
      live: 'gemini-4-live',
      image: 'flux-free',
      video: 'gemini-omni-1.2-flash',
    },
    chats: [
      {
        id: cid,
        title: 'گفت‌وگوی جدید',
        pinned: false,
        archived: false,
        modelId: 'gemini-4-hydrogen',
        previousInteractionId: null,
        useSearch: false,
        thinkingLevel: 'auto',
        messages: [],
        updatedAt: now,
      },
    ],
    activeChatId: cid,
    imageProjects: [
      {
        id: ipid,
        title: 'پروژه تصویر ۱',
        pinned: false,
        items: [],
        createdAt: now,
      },
    ],
    activeImgProjectId: ipid,
    videoProjects: [
      {
        id: vpid,
        title: 'پروژه ویدیو ۱',
        pinned: false,
        items: [],
        createdAt: now,
      },
    ],
    activeVidProjectId: vpid,
    memoryEnabled: true,
    memoryItems: [
      {
        id: 'mem_1',
        category: 'سبک و زبان',
        text: 'پاسخ‌ها به زبان فارسی روان، دقیق، کاربردی و بدون حاشیه‌پردازی باشد.',
        active: true,
        source: 'پیش‌فرض قابل ویرایش',
        createdAt: todayKey(),
      },
    ],
    subtitles: [
      { id: 'sub_1', start: 0.0, end: 3.0, text: 'این یک نمونه زیرنویس فارسی قابل ویرایش است' },
      { id: 'sub_2', start: 3.2, end: 6.5, text: 'با بارگذاری ویدیو یا صوت، زیرنویس زمان‌بندی‌شده بسازید' },
    ],
    ledger: [],
  };
}

// ============================================================
// IndexedDB Blob/DataURL Store (prevents localStorage 5MB overflow)
// ============================================================
function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB unavailable'));
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(key: string, value: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage errors gracefully
  }
}

async function idbGet(key: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function idbGarbageCollect(usedKeys: Set<string>): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        for (const k of keysReq.result) {
          if (typeof k === 'string' && !usedKeys.has(k)) {
            store.delete(k);
          }
        }
        resolve();
      };
      keysReq.onerror = () => resolve();
    });
  } catch {
    // non-fatal
  }
}

const dataUrlToIdbKey = new Map<string, string>();

function makeMediaKey(): string {
  return `media_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

async function dehydrateNode(node: any, usedKeys: Set<string>): Promise<any> {
  if (typeof node === 'string') {
    if (node.startsWith('data:') && node.length > 2048) {
      let key = dataUrlToIdbKey.get(node);
      if (!key) {
        key = makeMediaKey();
        dataUrlToIdbKey.set(node, key);
        await idbPut(key, node);
      }
      usedKeys.add(key);
      return `idb:${key}`;
    }
    if (node.startsWith('idb:')) {
      usedKeys.add(node.slice(4));
    }
    return node;
  }
  if (Array.isArray(node)) {
    return Promise.all(node.map((item) => dehydrateNode(item, usedKeys)));
  }
  if (node && typeof node === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = await dehydrateNode(v, usedKeys);
    }
    return out;
  }
  return node;
}

async function hydrateNode(node: any): Promise<any> {
  if (typeof node === 'string' && node.startsWith('idb:')) {
    const key = node.slice(4);
    const data = await idbGet(key);
    if (data) {
      dataUrlToIdbKey.set(data, key);
      return data;
    }
    return '';
  }
  if (Array.isArray(node)) {
    return Promise.all(node.map((item) => hydrateNode(item)));
  }
  if (node && typeof node === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = await hydrateNode(v);
    }
    return out;
  }
  return node;
}

export async function loadStudioState(): Promise<StudioState> {
  const def = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const saved = JSON.parse(raw);
    const hydrated = await hydrateNode(saved);

    // Merge providers cleanly while preserving user's selected models & quotas
    const mergedProviders: Record<string, any> = {};
    for (const pid of Object.keys(def.providers)) {
      const sp = hydrated?.providers?.[pid];
      if (sp) {
        const has3pKey = def.providers[pid].protocol !== 'gemini' && Boolean(String(sp.providerApiKey || '').trim());
        const migratedGoogleDefault =
          def.providers[pid].protocol === 'gemini' &&
          sp.tierId === 'google_pro' &&
          (sp.monthlyUsed || 0) === 0 &&
          (sp.dailyUsed || 0) === 0;
        mergedProviders[pid] = {
          ...def.providers[pid],
          ...sp,
          tierId: migratedGoogleDefault ? 'none' : sp.tierId || def.providers[pid].tierId,
          monthlyQuota: migratedGoogleDefault ? 0 : sp.monthlyQuota ?? 0,
          dailyQuota: migratedGoogleDefault ? 0 : sp.dailyQuota ?? 0,
          models: {
            chat: Array.isArray(sp.models?.chat) && sp.models.chat.length ? sp.models.chat : def.providers[pid].models.chat,
            live: Array.isArray(sp.models?.live) && sp.models.live.length ? sp.models.live : def.providers[pid].models.live,
            image: Array.isArray(sp.models?.image) && sp.models.image.length ? sp.models.image : def.providers[pid].models.image,
            video: Array.isArray(sp.models?.video) && sp.models.video.length ? sp.models.video : def.providers[pid].models.video,
          },
          balance: {
            ...def.providers[pid].balance,
            ...(sp.balance || {}),
            verified: false,
            live: has3pKey ? Boolean(sp.balance?.live) : false,
            remaining: has3pKey ? sp.balance?.remaining ?? null : null,
            total: has3pKey ? sp.balance?.total ?? null : null,
          },
        };
      } else {
        mergedProviders[pid] = def.providers[pid];
      }
    }

    // Check daily/monthly quota rollover
    const td = todayKey();
    const mk = monthKey();
    for (const p of Object.values(mergedProviders)) {
      if (p.lastDayKey !== td) {
        p.dailyUsed = 0;
        p.lastDayKey = td;
      }
      if (p.lastMonthKey !== mk) {
        p.monthlyUsed = 0;
        p.lastMonthKey = mk;
      }
    }

    const merged: StudioState = {
      ...def,
      ...hydrated,
      schemaVersion: SCHEMA_VERSION,
      providers: mergedProviders,
      defaults: { ...def.defaults, ...(hydrated?.defaults || {}) },
      chats: Array.isArray(hydrated?.chats) && hydrated.chats.length ? hydrated.chats : def.chats,
      imageProjects: Array.isArray(hydrated?.imageProjects) && hydrated.imageProjects.length ? hydrated.imageProjects : def.imageProjects,
      videoProjects: Array.isArray(hydrated?.videoProjects) && hydrated.videoProjects.length ? hydrated.videoProjects : def.videoProjects,
      memoryItems: Array.isArray(hydrated?.memoryItems) ? hydrated.memoryItems : def.memoryItems,
      subtitles: Array.isArray(hydrated?.subtitles) ? hydrated.subtitles : def.subtitles,
      ledger: Array.isArray(hydrated?.ledger) ? hydrated.ledger : [],
    };

    if (!merged.chats.some((c) => c.id === merged.activeChatId)) {
      merged.activeChatId = merged.chats[0].id;
    }
    if (!merged.imageProjects.some((p) => p.id === merged.activeImgProjectId)) {
      merged.activeImgProjectId = merged.imageProjects[0].id;
    }
    if (!merged.videoProjects.some((p) => p.id === merged.activeVidProjectId)) {
      merged.activeVidProjectId = merged.videoProjects[0].id;
    }

    return merged;
  } catch {
    return def;
  }
}

let saveQueue: Promise<void> = Promise.resolve();

export function saveStudioState(state: StudioState): void {
  saveQueue = saveQueue
    .then(async () => {
      const usedKeys = new Set<string>();
      const compact = await dehydrateNode(state, usedKeys);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      } catch {
        // Fallback: trim oldest ledger entries if tight
        compact.ledger = (compact.ledger || []).slice(-60);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
        } catch {
          // ignore
        }
      }
      await idbGarbageCollect(usedKeys);
    })
    .catch(() => {});
}

export function exportStudioBackup(state: StudioState): string {
  return JSON.stringify(state, null, 2);
}
