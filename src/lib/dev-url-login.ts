import { IS_DEV } from '@/presets/env';

/**
 * 开发模式 URL 自动登录：URL 携带 ?devlogin=1（search 或 hash query 均可识别）时
 * 自动执行 devLogin，供截图 / 自动化通道在无法点击按钮的场景建立开发会话。
 * 生产构建 IS_DEV 为 false，此钩子完全静默，不产生任何网络请求。
 */

let devUrlLoginTriggered = false;

function readDevloginFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const search = window.location.search;
  const hash = window.location.hash;
  const qIndex = hash.indexOf('?');
  const hashQuery = qIndex >= 0 ? hash.slice(qIndex + 1) : '';
  return [search, hashQuery].some((qs) => {
    if (!qs) return false;
    try {
      return new URLSearchParams(qs).get('devlogin') === '1';
    } catch {
      return false;
    }
  });
}

export function maybeDevUrlLogin(): void {
  if (!IS_DEV || devUrlLoginTriggered || !readDevloginFlag()) return;
  devUrlLoginTriggered = true;
  console.log('[dev-url-login] 检测到 ?devlogin=1，自动执行开发登录');
  import('@/store/auth-store')
    .then(({ useAuthStore }) => useAuthStore.getState().devLogin())
    .catch((e) => console.warn('[dev-url-login] 开发登录失败:', e));
}
