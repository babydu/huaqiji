import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';
import { addDays, toDateStr } from '@/lib/cycle-utils';

export type Cycle = Database['public']['Tables']['cycles']['Row'];
export type CycleInsert = Database['public']['Tables']['cycles']['Insert'];
export type CycleUpdate = Database['public']['Tables']['cycles']['Update'];

export async function listCycles(userId: string): Promise<Cycle[]> {
  // 24 个月窗口：均值计算与日历回看足够，避免长期用户全量拉取
  const windowStart = addDays(toDateStr(new Date()), -730);
  const { data, error } = await supabase
    .from('cycles')
    .select('*')
    .eq('user_id', userId)
    .gte('start_date', windowStart)
    .order('start_date', { ascending: false });
  if (error) throw new Error(`查询经期记录失败: ${error.message}`);
  return data ?? [];
}

export async function createCycle(input: CycleInsert): Promise<Cycle> {
  const { data, error } = await supabase
    .from('cycles')
    .insert(input)
    .select('*')
    .single();
  if (error) throw new Error(`创建经期记录失败: ${error.message}`);
  if (!data) throw new Error('创建经期记录失败：未返回数据');
  return data;
}

export async function updateCycle(id: string, input: CycleUpdate): Promise<Cycle> {
  const { data, error } = await supabase
    .from('cycles')
    // 用户补录过的示例行转为真实记录（与 daily_symptoms 同口径），避免被「清除示例」误删
    .update({ ...input, is_sample: false, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(`更新经期记录失败: ${error.message}`);
  if (!data) throw new Error('更新经期记录失败：未找到记录');
  return data;
}

export async function deleteCycle(id: string): Promise<void> {
  const { error } = await supabase
    .from('cycles')
    .delete()
    .eq('id', id);
  if (error) throw new Error(`删除经期记录失败: ${error.message}`);
}

/** 批量插入示例周期（is_sample 标记行，可整体清除） */
export async function insertSampleCycles(rows: CycleInsert[]): Promise<void> {
  const { error } = await supabase.from('cycles').insert(rows);
  if (error) throw new Error(`载入示例周期失败: ${error.message}`);
}

/** 按标记清除当前用户的全部示例周期，真实记录不受影响 */
export async function deleteSampleCycles(userId: string): Promise<void> {
  const { error } = await supabase
    .from('cycles')
    .delete()
    .eq('user_id', userId)
    .eq('is_sample', true);
  if (error) throw new Error(`清除示例周期失败: ${error.message}`);
}
