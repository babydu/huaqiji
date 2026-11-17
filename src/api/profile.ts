import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(`查询用户资料失败: ${error.message}`);
  return data;
}

export async function updateProfile(userId: string, input: ProfileUpdate): Promise<Profile> {
  // 白名单透传：客户端只允许改昵称与头像；role 等敏感列不接受客户端写入
  // （与数据库列级 GRANT 双保险，管理员变更只能走服务端 SQL 操作）
  const payload: ProfileUpdate = { nickname: input.nickname, avatar_url: input.avatar_url };
  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();
  if (error) throw new Error(`更新用户资料失败: ${error.message}`);
  if (!data) throw new Error('更新用户资料失败：未找到记录');
  return data;
}

/** 是否系统管理员（profiles.role = 'admin'，由服务端 RLS 与管理入口共同消费） */
export function isAdminProfile(profile: Profile | null): boolean {
  return profile?.role === 'admin';
}
