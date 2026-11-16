-- user_settings: 新增 last_reminded_at（每日提醒去重）+ 补全 DELETE RLS 策略
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS last_reminded_at TIMESTAMPTZ;

CREATE POLICY users_delete_own_settings ON public.user_settings
  FOR DELETE USING (auth.uid() = user_id);
