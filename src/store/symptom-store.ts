import { create } from 'zustand';
import * as symptomsApi from '@/api/symptoms';
import type { DailySymptom, DailySymptomInsert } from '@/api/symptoms';
import { useAuthStore } from '@/store/auth-store';
import { generateSampleSymptomRows } from '@/lib/sample-data';

interface SymptomState {
  items: DailySymptom[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  fetchRange: (startDate: string, endDate: string) => Promise<void>;
  fetchRecent: (days?: number) => Promise<void>;
  getByDate: (date: string) => Promise<DailySymptom | null>;
  save: (date: string, input: Partial<DailySymptomInsert>) => Promise<DailySymptom>;
  loadSampleData: (todayDate: string) => Promise<void>;
  clearSampleData: () => Promise<void>;
  reset: () => void;
}

export const useSymptomStore = create<SymptomState>((set, get) => ({
  items: [],
  loading: false,
  loaded: false,
  error: null,

  fetchRange: async (startDate, endDate) => {
    const user = useAuthStore.getState().user;
    if (get().loading) return;
    if (!user) {
      set({ items: [], loaded: true, loading: false, error: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const items = await symptomsApi.listSymptoms(user.id, startDate, endDate);
      set({ items, loaded: true });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : '加载失败，请重试' });
    } finally {
      set({ loading: false });
    }
  },

  fetchRecent: async (days = 7) => {
    const user = useAuthStore.getState().user;
    if (get().loading) return;
    if (!user) {
      set({ items: [], loaded: true, loading: false, error: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const items = await symptomsApi.listRecentSymptoms(user.id, days);
      set({ items, loaded: true });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : '加载失败，请重试' });
    } finally {
      set({ loading: false });
    }
  },

  getByDate: async (date) => {
    const user = useAuthStore.getState().user;
    if (!user) return null;
    return symptomsApi.getSymptomByDate(user.id, date);
  },

  save: async (date, input) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('请先登录');
    const saved = await symptomsApi.upsertSymptom(user.id, date, input);
    const existing = get().items.findIndex(i => i.record_date === date);
    if (existing >= 0) {
      const newItems = [...get().items];
      newItems[existing] = saved;
      set({ items: newItems });
    } else {
      set({ items: [saved, ...get().items] });
    }
    return saved;
  },

  loadSampleData: async (todayDate) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('请先登录');
    set({ loading: true });
    try {
      await symptomsApi.insertSampleSymptoms(generateSampleSymptomRows(user.id, todayDate));
      const items = await symptomsApi.listRecentSymptoms(user.id, 90);
      set({ items, loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  clearSampleData: async () => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('请先登录');
    set({ loading: true });
    try {
      await symptomsApi.deleteSampleSymptoms(user.id);
      const items = await symptomsApi.listRecentSymptoms(user.id, 90);
      set({ items, loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  reset: () => set({ items: [], loading: false, loaded: false, error: null }),
}));

useAuthStore.subscribe((s, prev) => {
  if (prev.user && !s.user) useSymptomStore.getState().reset();
});
