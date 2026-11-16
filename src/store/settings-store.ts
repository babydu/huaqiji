import { create } from 'zustand';
import * as settingsApi from '@/api/settings';
import type { UserSettings, UserSettingsInsert } from '@/api/settings';
import { useAuthStore } from '@/store/auth-store';

interface SettingsState {
  data: UserSettings | null;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  update: (input: Partial<UserSettingsInsert>) => Promise<UserSettings>;
  reset: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  data: null,
  loading: false,
  loaded: false,
  error: null,

  fetch: async () => {
    const user = useAuthStore.getState().user;
    if (get().loading) return;
    if (!user) {
      set({ data: null, loaded: true, loading: false, error: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const data = await settingsApi.getSettings(user.id);
      set({ data, loaded: true });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : '加载失败，请重试' });
    } finally {
      set({ loading: false });
    }
  },

  update: async (input) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('请先登录');
    const updated = await settingsApi.upsertSettings(user.id, input);
    set({ data: updated });
    return updated;
  },

  reset: () => set({ data: null, loading: false, loaded: false, error: null }),
}));

useAuthStore.subscribe((s, prev) => {
  if (prev.user && !s.user) useSettingsStore.getState().reset();
});
