// Background service worker: keyboard shortcuts + first-run setup.
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  decide,
  loadNativeDarkCache,
  loadSettings,
  saveSettings,
  setSiteMode,
  siteKeyFromUrl,
} from '../shared/settings';

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(SETTINGS_KEY);
  if (!existing[SETTINGS_KEY]) await chrome.storage.local.set({ [SETTINGS_KEY]: DEFAULT_SETTINGS });
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-global') {
    const settings = await loadSettings();
    await saveSettings({ enabled: !settings.enabled });
    return;
  }

  if (command === 'toggle-site') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const site = siteKeyFromUrl(tab?.url);
    if (!site) return;
    const [settings, cache] = await Promise.all([loadSettings(), loadNativeDarkCache()]);
    if (!settings.enabled) {
      // Global is off: turning a site "on" should actually make it dark.
      await saveSettings({ enabled: true });
      await setSiteMode(site, 'on');
      return;
    }
    const { active } = decide(site, settings, cache[site]);
    await setSiteMode(site, active ? 'off' : 'on');
  }
});
