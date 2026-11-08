import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type Cycle = Database['public']['Tables']['cycles']['Row'];
export type CycleInsert = Database['public']['Tables']['cycles']['Insert'];
export type CycleUpdate = Database['public']['Tables']['cycles']['Update'];

export async function listCycles(userId: string): Promise<Cycle[]> {
  const { data, error } = await supabase
    .from('cycles')
    .select('*')
    .eq('user_id', userId)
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
    .update({ ...input, updated_at: new Date().toISOString() })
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
