import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

const DARK_MODE_KEY = 'smp:dark-mode';

function loadInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(DARK_MODE_KEY);
    if (saved !== null) return saved === 'true';
    return Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches,
    );
  } catch {
    return false;
  }
}

export interface BannerMessage {
  kind: 'success' | 'error';
  text: string;
}

export interface UiState {
  darkMode: boolean;
  banner: BannerMessage | null;
}

const initialState: UiState = {
  darkMode: loadInitialDarkMode(),
  banner: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleDarkMode(state) {
      state.darkMode = !state.darkMode;
      try {
        localStorage.setItem(DARK_MODE_KEY, String(state.darkMode));
      } catch {
        // ignore
      }
    },
    showBanner(state, action: PayloadAction<BannerMessage>) {
      state.banner = action.payload;
    },
    clearBanner(state) {
      state.banner = null;
    },
  },
});

export const { toggleDarkMode, showBanner, clearBanner } = uiSlice.actions;
export default uiSlice.reducer;
