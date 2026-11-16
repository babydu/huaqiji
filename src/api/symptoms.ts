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
  const existing = await getSymptomByDate(userId, date);
  if (existing) {
    const { data, error } = await supabase
      .from('daily_symptoms')
      .update({ ...input, is_sample: false, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(`更新症状记录失败: ${error.message}`);
    if (!data) throw new Error('更新症状记录失败：未返回数据');
    return data;
  }
  const { data, error } = await supabase
    .from('daily_symptoms')
    .insert({ ...input, user_id: userId, record_date: date })
    .select('*')
    .single();
  if (error) throw new Error(`创建症状记录失败: ${error.message}`);
  if (!data) throw new Error('创建症状记录失败：未返回数据');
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
