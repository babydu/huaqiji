import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';
import { addDays, toDateStr } from '@/lib/cycle-utils';

export type DailySymptom = Database['public']['Tables']['daily_symptoms']['Row'];
export type DailySymptomInsert = Database['public']['Tables']['daily_symptoms']['Insert'];
export type DailySymptomUpdate = Database['public']['Tables']['daily_symptoms']['Update'];

export async function listSymptoms(userId: string, startDate: string, endDate: string): Promise<DailySymptom[]> {
  const { data, error } = await supabase
    .from('daily_symptoms')
    .select('*')
    .eq('user_id', userId)
    .gte('record_date', startDate)
    .lte('record_date', endDate)
    .order('record_date', { ascending: false });
  if (error) throw new Error(`查询症状记录失败: ${error.message}`);
  return data ?? [];
}

export async function getSymptomByDate(userId: string, date: string): Promise<DailySymptom | null> {
  const { data, error } = await supabase
    .from('daily_symptoms')
    .select('*')
    .eq('user_id', userId)
    .eq('record_date', date)
    .maybeSingle();
  if (error) throw new Error(`查询症状记录失败: ${error.message}`);
  return data;
}

export async function upsertSymptom(userId: string, date: string, input: Partial<DailySymptomInsert>): Promise<DailySymptom> {
  /* 原子 upsert（ON CONFLICT user_id+record_date）：旧「先查后插」在并发保存时
     两个请求都判定不存在 → 第二个 insert 撞唯一键返回 409；单请求合并写入根治。
     冲突时只更新传入列（patch 语义不变），并强制 is_sample:false 防清除示例误删补录 */
  const { data, error } = await supabase
    .from('daily_symptoms')
    .upsert(
      { ...input, user_id: userId, record_date: date, is_sample: false, updated_at: new Date().toISOString() },
      { onConflict: 'user_id,record_date' },
    )
    .select('*')
    .single();
  if (error) throw new Error(`保存症状记录失败: ${error.message}`);
  if (!data) throw new Error('保存症状记录失败：未返回数据');
  return data;
}

export async function listRecentSymptoms(userId: string, days: number = 7): Promise<DailySymptom[]> {
  // 本地时区算术（toISOString 是 UTC，凌晨会偏差一天）
  const endDate = toDateStr(new Date());
  const startDate = addDays(endDate, -days);
  return listSymptoms(userId, startDate, endDate);
}

/** 批量插入示例症状（is_sample 标记行，可整体清除） */
export async function insertSampleSymptoms(rows: DailySymptomInsert[]): Promise<void> {
  const { error } = await supabase.from('daily_symptoms').insert(rows);
  if (error) throw new Error(`载入示例症状失败: ${error.message}`);
}

/** 按标记清除当前用户的全部示例症状，真实记录不受影响 */
export async function deleteSampleSymptoms(userId: string): Promise<void> {
  const { error } = await supabase
    .from('daily_symptoms')
    .delete()
    .eq('user_id', userId)
    .eq('is_sample', true);
  if (error) throw new Error(`清除示例症状失败: ${error.message}`);
}
