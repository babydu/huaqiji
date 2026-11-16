import { IS_DEV } from '@/presets/env';

/**
 * 开发模式自动登录：IS_DEV 且会话恢复完成后仍无用户时，自动执行 devLogin
 * 进入开发演示数据态；已有会话则跳过，不打扰真实登录态。
 * auth 初始化是异步的，这里通过订阅等 loaded 就绪后再判断，避免竞态漏触发。
 * 生产构建 IS_DEV 为 false，此钩子完全静默，不产生任何网络请求。
 */

let devAutoLoginTriggered = false;

export function maybeDevAutoLogin(): void {
  if (!IS_DEV || devAutoLoginTriggered || typeof window === 'undefined') return;
  devAutoLoginTriggered = true;
  import('@/store/auth-store')
    .then(({ useAuthStore }) => {
      const tryAutoLogin = (): boolean => {
        const { user, loaded } = useAuthStore.getState();
        if (!loaded) return false;
        if (!user) {
          console.log('[dev-auto-login] 开发模式无会话，自动登录演示账号');
          useAuthStore
            .getState()
            .devLogin()
            .catch((e) => console.warn('[dev-auto-login] 自动登录失败:', e));
        }
        return true;
      };
      if (tryAutoLogin()) return;
      const unsubscribe = useAuthStore.subscribe(() => {
        if (tryAutoLogin()) unsubscribe();
      });
      // 兜底：auth 长时间未就绪时解除订阅，避免泄漏
      setTimeout(() => unsubscribe(), 15000);
    })
    .catch((e) => console.warn('[dev-auto-login] 模块加载失败:', e));
}
