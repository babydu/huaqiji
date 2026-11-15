/**
 * 示例数据生成器：一键载入的演示周期与症状记录。
 * 所有行带 is_sample 标记，可整体清除且不触碰用户真实数据；
 * 日期相对「今天」动态倒推，保证首页预测、日历标记与健康分析图表始终合理。
 * 演示效果设计：最近一次经期进行中（今天为第 3 天），折线趋势 5 点
 * （26/28/27/28/28），经期天数 4–6 天分布，症状覆盖痛经三级/经量三档/情绪五种/体温。
 */
import { addDays } from '@/lib/cycle-utils';
import type { CycleInsert } from '@/api/cycles';
import type { DailySymptomInsert } from '@/api/symptoms';

/** 示例周期定义：offsetStart 为开始日距今天数（负数），durationDays 为经期持续天数 */
const SAMPLE_CYCLES: { offsetStart: number; durationDays: number; ongoing?: boolean }[] = [
  { offsetStart: -139, durationDays: 4 },
  { offsetStart: -113, durationDays: 5 },
  { offsetStart: -85, durationDays: 5 },
  { offsetStart: -58, durationDays: 6 },
  { offsetStart: -30, durationDays: 5 },
  { offsetStart: -2, durationDays: 5, ongoing: true },
];

export function generateSampleCycleRows(userId: string, todayDate: string): CycleInsert[] {
  return SAMPLE_CYCLES.map((c) => ({
    user_id: userId,
    start_date: addDays(todayDate, c.offsetStart),
    end_date: c.ongoing ? null : addDays(todayDate, c.offsetStart + c.durationDays - 1),
    is_sample: true,
  }));
}

/** 示例症状定义：offset 为记录日距今天数 */
const SAMPLE_SYMPTOMS: {
  offset: number;
  flowLevel?: 'light' | 'medium' | 'heavy';
  painLevel?: 'none' | 'mild' | 'moderate' | 'severe';
  mood?: 'happy' | 'calm' | 'sad' | 'anxious' | 'irritable';
  temperature?: number;
}[] = [
  { offset: -2, flowLevel: 'heavy', painLevel: 'moderate', mood: 'irritable' },
  { offset: -1, flowLevel: 'heavy', painLevel: 'mild', mood: 'sad' },
  { offset: -30, flowLevel: 'light', painLevel: 'none', mood: 'calm' },
  { offset: -29, flowLevel: 'medium', painLevel: 'moderate', mood: 'irritable' },
  { offset: -28, flowLevel: 'medium', painLevel: 'severe', mood: 'anxious' },
  { offset: -57, flowLevel: 'heavy', painLevel: 'moderate', mood: 'sad' },
  { offset: -56, flowLevel: 'medium', painLevel: 'mild', mood: 'anxious' },
  { offset: -82, flowLevel: 'light', painLevel: 'none', mood: 'calm' },
  { offset: -60, temperature: 36.6 },
  { offset: -14, painLevel: 'none', mood: 'happy' },
];

export function generateSampleSymptomRows(userId: string, todayDate: string): DailySymptomInsert[] {
  return SAMPLE_SYMPTOMS.map((s) => ({
    user_id: userId,
    record_date: addDays(todayDate, s.offset),
    flow_level: s.flowLevel ?? null,
    pain_level: s.painLevel ?? null,
    mood: s.mood ?? null,
    temperature: s.temperature ?? null,
    is_sample: true,
  }));
}
