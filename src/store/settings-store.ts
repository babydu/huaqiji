import { create } from 'zustand';
import * as settingsApi from '@/api/settings';
import type { UserSettings, UserSettingsInsert } from '@/api/settings';
import { useAuthStore } from '@/store/auth-store';

interface SettingsState {
  data: UserSettings | null;
  loading: boolean;
  loaded: boolean;
  fetch: () => Promise<void>;
  update: (input: Partial<UserSettingsInsert>) => Promise<UserSettings>;
  reset: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  data: null,
  loading: false,
  loaded: false,

  fetch: async () => {
    const user = useAuthStore.getState().user;
    if (get().loading) return;
    if (!user) {
      set({ data: null, loaded: true, loading: false });
      return;
    }
    set({ loading: true });
    try {
      const data = await settingsApi.getSettings(user.id);
      set({ data, loaded: true });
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

  reset: () => set({ data: null, loading: false, loaded: false }),
}));

useAuthStore.subscribe((s, prev) => {
  if (prev.user && !s.user) useSettingsStore.getState().reset();
});
