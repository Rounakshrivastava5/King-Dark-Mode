import {
  DEFAULT_SETTINGS,
  NATIVE_DARK_KEY,
  SETTINGS_KEY,
  decide,
  loadNativeDarkCache,
  loadSettings,
  saveSettings,
  setSiteMode,
  siteKeyFromUrl,
  type DecisionReason,
  type NativeDarkCache,
  type Settings,
} from '../shared/settings';

type SliderKey = 'brightness' | 'contrast' | 'sepia' | 'grayscale';
const SLIDERS: SliderKey[] = ['brightness', 'contrast', 'sepia', 'grayscale'];

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

const globalToggle = $<HTMLInputElement>('#global');
const autoDetect = $<HTMLInputElement>('#autoDetect');
const siteName = $<HTMLSpanElement>('#site-name');
const siteStatus = $<HTMLSpanElement>('#site-status');
const siteSection = $<HTMLElement>('#site-section');
const unsupported = $<HTMLElement>('#unsupported');
const modeButtons = [...document.querySelectorAll<HTMLButtonElement>('.segmented button')];

const STATUS_TEXT: Record<DecisionReason, string> = {
  'global-off': 'Off everywhere',
  'site-off': 'Off for this site',
  'site-on': 'Dark (always)',
  'native-dark': 'Already dark, skipped',
  auto: 'Dark',
};

let settings: Settings = DEFAULT_SETTINGS;
let cache: NativeDarkCache = {};
let site: string | null = null;

function render(): void {
  globalToggle.checked = settings.enabled;
  autoDetect.checked = settings.autoDetect;

  for (const key of SLIDERS) {
    const input = $<HTMLInputElement>(`#${key}`);
    // Don't fight the user's drag with our own echo from storage.
    if (document.activeElement !== input) input.value = String(settings[key]);
    $<HTMLOutputElement>(`output[for="${key}"]`).value = `${settings[key]}%`;
  }

  siteSection.hidden = !site;
  unsupported.hidden = !!site;
  if (!site) return;

  siteName.textContent = site;
  const decision = decide(site, settings, cache[site]);
  siteStatus.textContent = STATUS_TEXT[decision.reason];
  siteStatus.classList.toggle('on', decision.active);

  const mode = settings.sites[site] ?? 'auto';
  for (const btn of modeButtons) {
    const selected = btn.dataset.mode === mode;
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-checked', String(selected));
  }
}

async function init(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  site = siteKeyFromUrl(tab?.url);
  [settings, cache] = await Promise.all([loadSettings(), loadNativeDarkCache()]);
  render();

  globalToggle.addEventListener('change', () => saveSettings({ enabled: globalToggle.checked }));
  autoDetect.addEventListener('change', () => saveSettings({ autoDetect: autoDetect.checked }));

  for (const key of SLIDERS) {
    const input = $<HTMLInputElement>(`#${key}`);
    input.addEventListener('input', () => saveSettings({ [key]: Number(input.value) }));
  }

  $<HTMLButtonElement>('#reset').addEventListener('click', () => {
    const patch: Partial<Settings> = {};
    for (const key of SLIDERS) patch[key] = DEFAULT_SETTINGS[key];
    void saveSettings(patch);
  });

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      if (!site) return;
      const mode = btn.dataset.mode;
      void setSiteMode(site, mode === 'on' || mode === 'off' ? mode : undefined);
    });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[SETTINGS_KEY]) {
      settings = { ...DEFAULT_SETTINGS, ...(changes[SETTINGS_KEY].newValue as Partial<Settings> | undefined) };
    }
    if (changes[NATIVE_DARK_KEY]) {
      cache = (changes[NATIVE_DARK_KEY].newValue as NativeDarkCache | undefined) ?? {};
    }
    render();
  });
}

void init();
