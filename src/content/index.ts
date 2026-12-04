// Content script: runs at document_start on every page and applies the dark filter.
import {
  DEFAULT_SETTINGS,
  NATIVE_DARK_KEY,
  SETTINGS_KEY,
  decide,
  loadNativeDarkCache,
  loadSettings,
  setNativeDark,
  siteKeyFromUrl,
  type NativeDarkCache,
  type Settings,
} from '../shared/settings';
import { buildCss } from './css';
import { detectNativeDark } from './detect';

const STYLE_ID = 'king-dark-mode-style';

const site = siteKeyFromUrl(location.href);

let settings: Settings | null = null;
let nativeDark: boolean | undefined;
let styleEl: HTMLStyleElement | null = null;

function render(): void {
  if (!site || !settings) return;
  const { active } = decide(site, settings, nativeDark);
  if (active) applyStyle(buildCss(settings));
  else removeStyle();
}

function applyStyle(css: string): void {
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = STYLE_ID;
  }
  if (styleEl.textContent !== css) styleEl.textContent = css;
  // Attach directly to <html> (not <head>): frameworks that re-render <head>
  // are less likely to wipe it, and <head> may not exist yet at document_start.
  if (!styleEl.isConnected) document.documentElement.appendChild(styleEl);
}

function removeStyle(): void {
  styleEl?.remove();
}

/** Re-attach our <style> if the page removes it (e.g. SPA hydration). */
function guardStyle(): void {
  new MutationObserver(() => {
    if (styleEl && !styleEl.isConnected && settings && site && decide(site, settings, nativeDark).active) {
      document.documentElement.appendChild(styleEl);
    }
  }).observe(document.documentElement, { childList: true });
}

// ---------------- native dark detection ----------------

function runDetection(): void {
  if (!site || !settings?.autoDetect) return;
  // Measure with our stylesheet disabled so we see the site's own colors.
  const sheet = styleEl?.sheet;
  if (sheet) sheet.disabled = true;
  const isDark = detectNativeDark();
  if (sheet) sheet.disabled = false;

  if (isDark === null || isDark === nativeDark) return;
  nativeDark = isDark;
  render();
  void setNativeDark(site, isDark); // cache for instant decision on next visit
}

let detectTimer: number | undefined;
function scheduleDetection(delay = 300): void {
  clearTimeout(detectTimer);
  detectTimer = window.setTimeout(runDetection, delay);
}

function watchForThemeChanges(): void {
  // Sites usually switch themes by toggling a class/attribute on <html> or <body>.
  const opts: MutationObserverInit = {
    attributes: true,
    attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode', 'data-mode', 'theme'],
  };
  const observer = new MutationObserver(() => scheduleDetection());
  observer.observe(document.documentElement, opts);
  const observeBody = () => document.body && observer.observe(document.body, opts);
  if (document.body) observeBody();
  else document.addEventListener('DOMContentLoaded', observeBody, { once: true });

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => scheduleDetection());
}

// ---------------- boot ----------------

async function init(): Promise<void> {
  if (!site) return;
  const [s, cache] = await Promise.all([loadSettings(), loadNativeDarkCache()]);
  settings = s;
  nativeDark = cache[site];
  render();
  guardStyle();

  // Detect once the DOM exists, again after full load (late CSS / JS themes).
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => scheduleDetection(0), { once: true });
  } else {
    scheduleDetection(0);
  }
  window.addEventListener('load', () => scheduleDetection(500), { once: true });
  watchForThemeChanges();

  // Live updates from the popup / shortcuts.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[SETTINGS_KEY]) {
      settings = { ...DEFAULT_SETTINGS, ...(changes[SETTINGS_KEY].newValue as Partial<Settings> | undefined) };
      render();
    }
    if (changes[NATIVE_DARK_KEY] && site) {
      const next = (changes[NATIVE_DARK_KEY].newValue as NativeDarkCache | undefined)?.[site];
      if (next !== nativeDark) {
        nativeDark = next;
        render();
      }
    }
  });
}

void init();
