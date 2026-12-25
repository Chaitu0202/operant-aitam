import { useEffect, useState } from 'react';

const STORED = 'netra-theme';

function savedTheme(): boolean {
  try {
    return localStorage.getItem(STORED) === 'dark';
  } catch {
    // Storage can be blocked. The theme then lasts until the page is closed.
    return false;
  }
}

/** Light or dark, remembered in this browser. */
export function useTheme() {
  const [darkTheme, setDarkTheme] = useState(savedTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
    try {
      localStorage.setItem(STORED, darkTheme ? 'dark' : 'light');
    } catch {
      // See savedTheme.
    }
  }, [darkTheme]);

  return { darkTheme, setDarkTheme, toggleTheme: () => setDarkTheme((dark) => !dark) };
}
