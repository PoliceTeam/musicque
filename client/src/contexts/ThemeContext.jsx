import React, { createContext, useState, useEffect, useContext, useMemo } from 'react';
import { theme } from 'antd';
import { resolveSeason } from '../utils/season';

export const ThemeContext = createContext();

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};

// Bảng màu Spotify — phải khớp với biến CSS trong styles/spotify.css
const SPOTIFY_GREEN = '#1db954';

const lightTokens = {
  colorPrimary: SPOTIFY_GREEN,
  colorLink: SPOTIFY_GREEN,
  colorBgBase: '#ffffff',
  colorBgContainer: '#ffffff',
  colorBgElevated: '#ffffff',
  colorBgLayout: '#e9ecf0',
  colorText: '#14161a',
  colorTextSecondary: '#59606b',
  colorTextTertiary: '#757c88',
  colorBorder: '#d8dce3',
  colorBorderSecondary: '#e9ebef',
  colorError: '#e22134',
};

const darkTokens = {
  colorPrimary: SPOTIFY_GREEN,
  colorLink: SPOTIFY_GREEN,
  colorBgBase: '#121212',
  colorBgContainer: '#181818',
  colorBgElevated: '#282828',
  colorBgLayout: '#000000',
  colorText: '#ffffff',
  colorTextSecondary: '#b3b3b3',
  colorTextTertiary: '#7a7a7a',
  colorBorder: '#2a2a2a',
  colorBorderSecondary: '#242424',
  colorError: '#e22134',
};

const readSeason = () => {
  let storage = null;
  try {
    storage = typeof window !== 'undefined' && window.localStorage?.getItem ? window.localStorage : null;
  } catch {
    storage = null;
  }
  return resolveSeason(new Date(), {
    dev: import.meta.env.DEV,
    search: typeof window === 'undefined' ? '' : window.location.search,
    storage,
  });
};

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Mùa lễ (christmas / newyear / null) — đọc lại mỗi phút để tự đổi lúc nửa đêm.
  const [season, setSeason] = useState(() => readSeason());
  useEffect(() => {
    const timer = setInterval(() => setSeason(readSeason()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (season) document.documentElement.setAttribute('data-season', season);
    else document.documentElement.removeAttribute('data-season');
  }, [season]);

  const antdTheme = useMemo(
    () => ({
      algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      token: {
        ...(isDark ? darkTokens : lightTokens),
        borderRadius: 8,
        fontFamily: "'BeVietnamPro', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      },
      components: {
        // Nút bo tròn hoàn toàn như Spotify
        Button: { borderRadius: 500, borderRadiusLG: 500, borderRadiusSM: 500, fontWeight: 600 },
        Input: { borderRadius: 6 },
        Card: { borderRadiusLG: 12 },
        Tabs: { horizontalItemPadding: '8px 0', horizontalItemGutter: 20 },
      },
    }),
    [isDark],
  );

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, antdTheme, season }}>
      {children}
    </ThemeContext.Provider>
  );
};
