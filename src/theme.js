// Light / dark theme. The choice is saved in this browser; the first visit follows the system setting.
const KEY = 'outreach_theme';

export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* storage can be blocked */ }
}
