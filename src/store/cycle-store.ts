import { create } from 'zustand';
import * as cyclesApi from '@/api/cycles';
import type { Cycle, CycleInsert, CycleUpdate } from '@/api/cycles';
import { useAuthStore } from '@/store/auth-store';
import { generateSampleCycleRows } from '@/lib/sample-data';
import {
  addDays,
  daysBetween,
  toDateStr,
  predictNextPeriodStart,
  MIN_CYCLE_LENGTH,
  MAX_CYCLE_LENGTH,
} from '@/lib/cycle-utils';

interface CycleState {
  items: Cycle[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  fetch: () => Promise<void>;
  add: (input: CycleInsert) => Promise<Cycle>;
  update: (id: string, input: CycleUpdate) => Promise<Cycle>;
  remove: (id: string) => Promise<void>;
  loadSampleData: (todayDate: string) => Promise<void>;
  clearSampleData: () => Promise<void>;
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
  error: null,

  fetch: async () => {
    const user = useAuthStore.getState().user;
    if (get().loading) return;
    if (!user) {
      // 开发模式：无用户时返回空数据
      set({ items: [], loaded: true, loading: false, error: null });
      return;
    }
    set({ loading: true, error: null });
    try {
      const items = await cyclesApi.listCycles(user.id);
      set({ items, loaded: true });
    } catch (e) {
      // 记录错误供页面渲染「加载失败 + 重试」，不再静默吞掉
      set({ error: e instanceof Error ? e.message : '加载失败，请重试' });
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

  loadSampleData: async (todayDate) => {
    const user = useAuthStore.getState().user;
    if (!user) throw new Error('请先登录');
    set({ loading: true });
    try {
      await cyclesApi.insertSampleCycles(generateSampleCycleRows(user.id, todayDate));
      const items = await cyclesApi.listCycles(user.id);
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
      await cyclesApi.deleteSampleCycles(user.id);
      const items = await cyclesApi.listCycles(user.id);
      set({ items, loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  reset: () => set({ items: [], loading: false, loaded: false, error: null }),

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
      const diff = daysBetween(sorted[i - 1].start_date, sorted[i].start_date);
      if (diff >= MIN_CYCLE_LENGTH && diff <= MAX_CYCLE_LENGTH) {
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
    const today = toDateStr(new Date());
    const nextDate = predictNextPeriodStart(latest.start_date, avgLength, today);
    return {
      date: nextDate,
      daysUntil: daysBetween(today, nextDate),
    };
  },

  getOvulationDate: () => {
    const prediction = get().predictNextPeriod();
    if (!prediction) return null;
    return addDays(prediction.date, -14);
  },
}));

useAuthStore.subscribe((s, prev) => {
  if (prev.user && !s.user) useCycleStore.getState().reset();
});
