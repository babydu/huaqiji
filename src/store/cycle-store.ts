import { create } from 'zustand';
import * as cyclesApi from '@/api/cycles';
import type { Cycle, CycleInsert, CycleUpdate } from '@/api/cycles';
import { useAuthStore } from '@/store/auth-store';

interface CycleState {
  items: Cycle[];
  loading: boolean;
  loaded: boolean;
  fetch: () => Promise<void>;
  add: (input: CycleInsert) => Promise<Cycle>;
  update: (id: string, input: CycleUpdate) => Promise<Cycle>;
  remove: (id: string) => Promise<void>;
  reset: () => void;
  getLatestCycle: () => Cycle | null;
  getAverageCycleLength: () => number | null;
  predictNextPeriod: () => { date: string; daysUntil: number } | null;
  getOvulationDate: () => string | null;
}

export const useCycleStore = create<CycleState>((set, get) => ({
  items: [],
  loading: false,
  loaded: false,

  fetch: async () => {
    const user = useAuthStore.getState().user;
    if (get().loading) return;
    if (!user) {
      // 开发模式：无用户时返回空数据
      set({ items: [], loaded: true, loading: false });
      return;
    }
    set({ loading: true });
    try {
      const items = await cyclesApi.listCycles(user.id);
      set({ items, loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  add: async (input) => {
    const created = await cyclesApi.createCycle(input);
    set({ items: [created, ...get().items].sort((a, b) => b.start_date.localeCompare(a.start_date)) });
    return created;
  },

  update: async (id, input) => {
    const updated = await cyclesApi.updateCycle(id, input);
    set({ items: get().items.map(c => c.id === id ? updated : c) });
    return updated;
  },

  remove: async (id) => {
    await cyclesApi.deleteCycle(id);
    set({ items: get().items.filter(c => c.id !== id) });
  },

  reset: () => set({ items: [], loading: false, loaded: false }),

  getLatestCycle: () => {
    const items = get().items;
    if (items.length === 0) return null;
    return items[0];
  },

  getAverageCycleLength: () => {
    const items = get().items;
    if (items.length < 2) return null;
    const sorted = [...items].sort((a, b) => a.start_date.localeCompare(b.start_date));
    let total = 0;
    let count = 0;
    for (let i = 1; i < sorted.length; i++) {
      const prev = new Date(sorted[i - 1].start_date).getTime();
      const curr = new Date(sorted[i].start_date).getTime();
      const diff = Math.round((curr - prev) / 86400000);
      if (diff >= 20 && diff <= 45) {
        total += diff;
        count++;
      }
    }
    return count > 0 ? Math.round(total / count) : null;
  },

  predictNextPeriod: () => {
    const items = get().items;
    if (items.length < 2) return null;
    const avgLength = get().getAverageCycleLength();
    if (!avgLength) return null;
    const latest = get().getLatestCycle();
    if (!latest) return null;
    const latestStart = new Date(latest.start_date).getTime();
    const nextDate = new Date(latestStart + avgLength * 86400000);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysUntil = Math.round((nextDate.getTime() - today.getTime()) / 86400000);
    return {
      date: nextDate.toISOString().split('T')[0],
      daysUntil,
    };
  },

  getOvulationDate: () => {
    const prediction = get().predictNextPeriod();
    if (!prediction) return null;
    const nextPeriod = new Date(prediction.date).getTime();
    const ovulation = new Date(nextPeriod - 14 * 86400000);
    return ovulation.toISOString().split('T')[0];
  },
}));

useAuthStore.subscribe((s, prev) => {
  if (prev.user && !s.user) useCycleStore.getState().reset();
});
