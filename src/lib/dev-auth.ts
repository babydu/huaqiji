import { supabase } from '@/supabase/client';
import type { User } from '@supabase/supabase-js';
import { IS_DEV } from '@/presets/env';

const DEV_USER_EMAIL = 'dev-test@meoo.local';
const DEV_USER_PASSWORD = 'devtest123';

/**
 * 开发模式快速登录：自动注册/登录测试账号
 * 仅在开发环境使用，生产环境不暴露此入口
 */
export async function devQuickLogin(): Promise<User | null> {
  // 先尝试登录
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: DEV_USER_EMAIL,
    password: DEV_USER_PASSWORD,
  });

  if (signInData?.session) {
    return signInData.session.user;
  }

  // 登录失败则注册
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: DEV_USER_EMAIL,
    password: DEV_USER_PASSWORD,
    options: { data: { username: 'dev-test' } },
  });

  if (signUpError) {
    throw new Error(`开发账号注册失败: ${signUpError.message}`);
  }

  return signUpData.user;
}

/**
 * 判断是否为开发模式免登录状态
 */
export function isDevMode(): boolean {
  return IS_DEV && typeof window !== 'undefined' && (window as any).__DEV_MODE__ === true;
}

/**
 * 启用开发模式（绕过登录检查）
 */
export function enableDevMode(): void {
  if (typeof window !== 'undefined') {
    (window as any).__DEV_MODE__ = true;
  }
}
