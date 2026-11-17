import { supabase } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type PeriodReminder = Database['public']['Tables']['period_reminders']['Row'];

/**
 * 拉取当日未读的经期提醒（云端定时任务每天写入队列）。
 * 失败抛错由页面决定是否静默——首页已有本地预测横幅兜底，队列失败不阻塞页面。
 */
export async function listPendingReminders(userId: string, today: string): Promise<PeriodReminder[]> {
  const { data, error } = await supabase
    .from('period_reminders')
    .select('*')
    .eq('user_id', userId)
    .eq('remind_date', today)
    .eq('is_read', false)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`查询提醒失败: ${error.message}`);
  return data ?? [];
}

/** 将提醒标记为已读（写入确认：校验影响行数，防 RLS 拦截后误判成功） */
export async function markReminderRead(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('period_reminders')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  if (error) throw new Error(`更新提醒失败: ${error.message}`);
  if (!data || data.length === 0) throw new Error('更新提醒失败：未找到记录');
}
