// Shared settings model + storage helpers used by content script, popup and background.

/** Per-site user choice. Absent = "auto" (follow global + auto-detection). */
export type SiteMode = 'on' | 'off';

export interface Settings {
  /** Master switch. */
  enabled: boolean;
  /** Skip sites that already look dark. */
  autoDetect: boolean;
  /** Filter tuning, in percent. */
  brightness: number;
  contrast: number;
  sepia: number;
  grayscale: number;
  /** Explicit per-site overrides, keyed by site key (hostname or "file://"). */
  sites: Record<string, SiteMode>;
}

/** Cache of auto-detection results: site key -> page is natively dark. */
export type NativeDarkCache = Record<string, boolean>;

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  autoDetect: true,
  brightness: 100,
  contrast: 100,
  sepia: 0,
  grayscale: 0,
  sites: {},
};

export const SETTINGS_KEY = 'settings';
export const NATIVE_DARK_KEY = 'nativeDark';

export async function loadSettings(): Promise<Settings> {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(result[SETTINGS_KEY] as Partial<Settings> | undefined) };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await loadSettings()), ...patch };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

/** Set (or clear, with `undefined`) the override for one site. */
export async function setSiteMode(site: string, mode: SiteMode | undefined): Promise<void> {
  const settings = await loadSettings();
  const sites = { ...settings.sites };
  if (mode) sites[site] = mode;
  else delete sites[site];
  await saveSettings({ sites });
}

export async function loadNativeDarkCache(): Promise<NativeDarkCache> {
  const result = await chrome.storage.local.get(NATIVE_DARK_KEY);
  return (result[NATIVE_DARK_KEY] as NativeDarkCache | undefined) ?? {};
}

export async function setNativeDark(site: string, isDark: boolean): Promise<void> {
  const cache = await loadNativeDarkCache();
  if (cache[site] === isDark) return;
  cache[site] = isDark;
  await chrome.storage.local.set({ [NATIVE_DARK_KEY]: cache });
}

/** Key we store per-site settings under, or null for pages we can't touch. */
export function siteKeyFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.hostname;
    if (u.protocol === 'file:') return 'file://';
  } catch {
    /* invalid URL */
  }
  return null;
}

export type DecisionReason = 'global-off' | 'site-off' | 'site-on' | 'native-dark' | 'auto';

export interface Decision {
  active: boolean;
  reason: DecisionReason;
}

/** Single source of truth for "should this site be darkened right now?". */
export function decide(site: string, settings: Settings, nativeDark: boolean | undefined): Decision {
  if (!settings.enabled) return { active: false, reason: 'global-off' };
  const mode = settings.sites[site];
  if (mode === 'off') return { active: false, reason: 'site-off' };
  if (mode === 'on') return { active: true, reason: 'site-on' };
  if (settings.autoDetect && nativeDark) return { active: false, reason: 'native-dark' };
  return { active: true, reason: 'auto' };
}
