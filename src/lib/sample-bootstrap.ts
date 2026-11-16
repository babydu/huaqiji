/**
 * 新用户示例数据引导：登录就绪且账号无任何经期/症状记录时，
 * 自动载入示例数据（is_sample 标记行）并弹窗告知。
 * user_settings.sample_seeded 保证每个账号只自动引导一次——
 * 用户主动清除示例后不会被再次塞回；失败静默（首页空态按钮可兜底）。
 * 订阅 auth-store 而非挂一次性 useEffect：登录、微信一键注册、dev 自动登录、
 * 登出后切换账号等所有路径都会触发；同账号幂等（sample_seeded 短路）。
 */
import Taro from '@tarojs/taro';
import * as cyclesApi from '@/api/cycles';
import * as symptomsApi from '@/api/symptoms';
import { getSettings, upsertSettings } from '@/api/settings';
import { generateSampleCycleRows, generateSampleSymptomRows } from '@/lib/sample-data';
import { addDays, toDateStr } from '@/lib/cycle-utils';

let lastHandledUserId: string | null = null;

function notifySampleReady(): void {
  Taro.showModal({
    title: '示例数据已就绪',
    content:
      '已为你的账号预置了一份示例周期与症状记录，方便快速了解经期记录、预测和健康分析功能。正式记录后以真实数据为准；示例数据可随时在「我的」页一键清除。',
    confirmText: '开始使用',
    showCancel: false,
  });
}

async function runBootstrap(userId: string): Promise<void> {
  const settings = await getSettings(userId);
  if (settings?.sample_seeded) return;

  const today = toDateStr(new Date());
  const [cycles, symptoms] = await Promise.all([
    cyclesApi.listCycles(userId),
    symptomsApi.listSymptoms(userId, '2000-01-01', addDays(today, 1)),
  ]);

  if (cycles.length > 0 || symptoms.length > 0) {
    // 已有记录的账号：只补标记，不再自动引导
    await upsertSettings(userId, { sample_seeded: true });
    return;
  }

  await cyclesApi.insertSampleCycles(generateSampleCycleRows(userId, today));
  await symptomsApi.insertSampleSymptoms(generateSampleSymptomRows(userId, today));
  await upsertSettings(userId, { sample_seeded: true });

  // 刷新已打开页面的 store，让首页/日历立即呈现示例数据
  const [{ useCycleStore }, { useSymptomStore }] = await Promise.all([
    import('@/store/cycle-store'),
    import('@/store/symptom-store'),
  ]);
  await Promise.all([
    useCycleStore.getState().fetch(),
    useSymptomStore.getState().fetchRecent(90),
  ]);

  notifySampleReady();
}

/** app 启动时挂一次：auth 就绪且有用户即触发；切换账号后对新账号再次触发 */
export function maybeSeedSampleData(): void {
  import('@/store/auth-store')
    .then(({ useAuthStore }) => {
      const handle = (userId: string | null): boolean => {
        if (!userId) return false;
        if (lastHandledUserId === userId) return true;
        lastHandledUserId = userId;
        runBootstrap(userId).catch((e) =>
          console.warn('[sample-bootstrap] 示例数据引导失败:', e),
        );
        return true;
      };

      const { user, loaded } = useAuthStore.getState();
      if (loaded && handle(user?.id ?? null)) return;
      // auth 尚未就绪（getSession 恢复中）：订阅等待，就绪后触发
      useAuthStore.subscribe((s) => {
        if (s.loaded) handle(s.user?.id ?? null);
      });
    })
    .catch((e) => console.warn('[sample-bootstrap] 模块加载失败:', e));
}
