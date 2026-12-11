import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ThemeState {
  mode: 'light' | 'dark';
  toggleMode: () => void;
  setMode: (mode: 'light' | 'dark') => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: (() => {
        if (typeof window !== 'undefined') {
          const stored = localStorage.getItem('theme-mode');
          if (stored === 'light' || stored === 'dark') return stored;
          // 未手动选择主题时统一使用浅色，避免 Edge 等浏览器因系统深色模式显示深绿背景。
          return 'light';
        }
        return 'light';
      })(),
      toggleMode: () => set((state) => ({ mode: state.mode === 'light' ? 'dark' : 'light' })),
      setMode: (mode) => set({ mode }),
    }),
    {
      name: 'theme-mode',
    }
  )
);
