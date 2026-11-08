import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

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
      .update({ ...input, updated_at: new Date().toISOString() })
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
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = new Date(Date.now() - days * 86400000).toISOString().split('T')[0];
  return listSymptoms(userId, startDate, endDate);
}
