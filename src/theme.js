const storageKey = 'hashtogether-theme';

function preferredTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function loadTheme() {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') return { theme: saved, error: '' };
    if (saved) console.warn('Ignoring an unsupported saved theme preference.');
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    return { theme: preferredTheme(), error: 'Your browser blocked saved preferences. Theme changes will apply only to this visit.' };
  }
  return { theme: preferredTheme(), error: '' };
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(storageKey, theme);
    return { theme, error: '' };
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    return { theme, error: 'The theme changed, but your browser could not save the preference for future visits.' };
  }
}
