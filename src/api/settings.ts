import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type UserSettings = Database['public']['Tables']['user_settings']['Row'];
export type UserSettingsInsert = Database['public']['Tables']['user_settings']['Insert'];
export type UserSettingsUpdate = Database['public']['Tables']['user_settings']['Update'];

export async function getSettings(userId: string): Promise<UserSettings | null> {
  const { data, error } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`查询设置失败: ${error.message}`);
  return data;
}

export async function upsertSettings(userId: string, input: Partial<UserSettingsInsert>): Promise<UserSettings> {
  const existing = await getSettings(userId);
  if (existing) {
    const { data, error } = await supabase
      .from('user_settings')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(`更新设置失败: ${error.message}`);
    if (!data) throw new Error('更新设置失败：未返回数据');
    return data;
  }
  const { data, error } = await supabase
    .from('user_settings')
    .insert({ ...input, user_id: userId })
    .select('*')
    .single();
  if (error) throw new Error(`创建设置失败: ${error.message}`);
  if (!data) throw new Error('创建设置失败：未返回数据');
  return data;
}
