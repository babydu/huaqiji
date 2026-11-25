import { useEffect, useMemo, useState } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useShareAppMessage } from '@tarojs/taro';
import { Calendar } from '@/components/Calendar';
import { CycleStatusCard } from '@/components/CycleStatusCard';
import { useCycleStore } from '@/store/cycle-store';
import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { getDayInfo, daysBetween, hexToRgba, getPredictionHint, getPredictionConfidence, computeStreakDays, toDateStr } from '@/lib/cycle-utils';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { listPendingReminders, markReminderRead, type PeriodReminder } from '@/api/reminders';
import { QuickRecordChips } from '@/components/QuickRecordChips';
import { CycleReviewCard } from '@/components/CycleReviewCard';
import { useSymptomStore } from '@/store/symptom-store';
import { IS_DEV } from '@/presets/env';
import { useTheme } from '@/store/theme-store';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function getTodayLabel() {
  const now = new Date();
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${now.getMonth() + 1}月${now.getDate()}日 星期${weekdays[now.getDay()]}`;
}

function formatMonthDay(dateStr: string | null | undefined) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export default function IndexPage() {
  const { COLOR, ILLUSTRATION, themeKey } = useTheme();
  const { user, loaded: authLoaded } = useAuthStore();
  const {
    items: cycles,
    loaded,
    error: cycleError,
    fetch: fetchCycles,
    clearSampleData: clearSampleCycles,
    getAverageCycleLength,
    predictNextPeriod,
    getOvulationDate,
  } = useCycleStore();
  const { data: settings, error: settingsError, fetch: fetchSettings } = useSettingsStore();
  const {
    items: symptoms,
    fetchRecent: fetchRecentSymptoms,
    clearSampleData: clearSampleSymptoms,
  } = useSymptomStore();

  useEffect(() => {
    if (authLoaded && !user) {
      if (IS_DEV) {
        fetchCycles();
        fetchSettings();
        fetchRecentSymptoms(90);
        return;
      }
      redirectToLogin('/pages/index/index');
      return;
    }
    if (user) {
      fetchCycles();
      fetchSettings();
      fetchRecentSymptoms(90);
    }
  }, [authLoaded, user]);

  // 分享给好友
  useShareAppMessage(() => ({
    title: '花期记 · 贴心记录每个周期',
    path: '/pages/index/index',
    imageUrl: ILLUSTRATION.heroBloom,
  }));

  // 当日已手动关闭的经期提醒（存储键值为当天日期，次日自动重新出现）
  const [reminderClosed, setReminderClosed] = useState(
    () => Taro.getStorageSync('period_reminder_dismissed') === toDateStr(new Date()),
  );
  const dismissReminder = () => {
    Taro.setStorageSync('period_reminder_dismissed', toDateStr(new Date()));
    setReminderClosed(true);
  };

  // 云端提醒队列：定时任务每日检查并写入，打开小程序时弹出当日未读提醒；
  // 读取失败静默（本地预测横幅兜底），确认后标记已读防止重复打扰
  const [queuedReminder, setQueuedReminder] = useState<PeriodReminder | null>(null);
  useEffect(() => {
    if (!user) return;
    const today = toDateStr(new Date());
    listPendingReminders(user.id, today)
      .then((rows) => {
        if (rows.length === 0) return;
        const first = rows[0];
        setQueuedReminder(first);
        Taro.showModal({
          title: '经期临近提醒',
          content: first.message,
          confirmText: '知道了',
          showCancel: false,
          success: () => {
            markReminderRead(first.id).catch(() => {
              console.warn('[index] 提醒标记已读失败，可能重复弹出');
            });
            setQueuedReminder(null);
            // 云端提醒已确认，当日不再重复弹本地预测横幅
            dismissReminder();
          },
        });
      })
      .catch((e) => {
        console.warn('[index] 提醒队列读取失败，走本地预测横幅兜底:', e instanceof Error ? e.message : e);
      });
  }, [user]);

  const avgCycleLength = getAverageCycleLength();
  const avgPeriodLength = settings?.default_period_days || 5;
  const prediction = predictNextPeriod();
  const ovulationDate = getOvulationDate();

  const currentPhase = useMemo(() => {
    const info = getDayInfo(toDateStr(new Date()), { cycles, avgCycleLength, avgPeriodLength });
    return info;
  }, [cycles, avgCycleLength, avgPeriodLength]);

  const cycleDay = useMemo(() => {
    if (cycles.length === 0) return null;
    const sorted = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
    const latest = sorted[0];
    const today = toDateStr(new Date());
    if (today < latest.start_date) return null;
    return daysBetween(latest.start_date, today) + 1;
  }, [cycles]);

  const hasSampleData = cycles.some((c) => c.is_sample);

  const predictionHint = getPredictionHint(cycles, !!prediction);
  /* 置信度量化：定性提示优先（波动大/样本少），常态显示「预测误差约 ±X 天」 */
  const confidence = getPredictionConfidence(cycles);
  const statusHint = predictionHint.show ? predictionHint.text : confidence?.note;

  const todayStr = toDateStr(new Date());
  const streakDays = computeStreakDays(
    symptoms.filter((s) => !s.is_sample).map((s) => s.record_date),
    todayStr,
  );
  // 过滤示例数据，避免示例态下显示"今天已记录 ✓"与"当前展示示例数据"横幅矛盾
  const todaySymptom = symptoms.find((s) => s.record_date === todayStr && !s.is_sample);

  /* 周期回顾：最近一次已结束的经期，结束后 7 天内展示；按周期开始日存 Storage，每周期只出现一次 */
  const reviewCycle = useMemo(() => {
    const done = [...cycles]
      .filter((c) => c.end_date)
      .sort((a, b) => (a.end_date! < b.end_date! ? 1 : -1));
    const last = done[0];
    if (!last || !last.end_date) return null;
    const sinceEnd = daysBetween(last.end_date, todayStr);
    return sinceEnd >= 0 && sinceEnd <= 7 ? last : null;
  }, [cycles, todayStr]);
  const [reviewHidden, setReviewHidden] = useState(false);
  const reviewDismissedBefore = reviewCycle
    ? Taro.getStorageSync('cycle_review_dismissed') === reviewCycle.start_date
    : false;

  /* 示例态转化出口：清除示例后直达记录页，把「看示例」的用户推向真实记录 */
  const startRealRecord = async () => {
    try {
      const { confirm } = await Taro.showModal({
        title: '开始真实记录',
        content: '将清除当前示例数据，开始记录你的真实周期。如需恢复示例，可在「我的」页重新载入。',
        confirmText: '开始',
        cancelText: '取消',
      });
      if (!confirm) return;
      Taro.showLoading({ title: '整理中...', mask: true });
      await Promise.all([clearSampleCycles(), clearSampleSymptoms()]);
      Taro.hideLoading();
      console.log('[index] 示例数据已清除，引导进入真实记录');
      Taro.switchTab({ url: '/pages/record/index' });
    } catch (e) {
      Taro.hideLoading();
      Taro.showToast({ title: e instanceof Error ? e.message : '操作失败，请重试', icon: 'none' });
    }
  };

  // 经期提醒横幅：开关开启 + 预测临近（0-3 天）+ 非经期进行中 + 当日未手动关闭
  const daysUntil = prediction?.daysUntil ?? null;
  const showReminderBanner = Boolean(
    settings?.remind_enabled &&
      daysUntil !== null &&
      daysUntil >= 0 &&
      daysUntil <= 3 &&
      currentPhase.phase !== 'period' &&
      !reminderClosed,
  );

  const loadError = cycleError || settingsError;
  const handleRetry = () => {
    fetchCycles();
    fetchSettings();
  };

  if (!authLoaded || !loaded) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className={`min-h-screen page-gradient-head pb-6 theme-${themeKey}`}>
      {/* 轻头部：问候 + 花簇插画 */}
      <View className="px-5 pt-6 pb-2 flex items-start justify-between">
        <View className="flex-1 pt-3">
          <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
            {getGreeting()}
          </Text>
          <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
            {getTodayLabel()}，愿你被温柔以待
          </Text>
        </View>
        <Image
          src={ILLUSTRATION.heroBloom}
          style={{ width: '72px', height: '72px', opacity: 0.9, flexShrink: 0 }}
          mode="aspectFit"
        />
      </View>

      <View className="px-4 space-y-4">
        {/* 主视觉：周期状态卡 */}
        <CycleStatusCard
          phase={currentPhase.phase}
          isPredicted={currentPhase.isPredictedPeriod}
          daysUntilNext={prediction?.daysUntil ?? null}
          cycleDay={cycleDay}
          avgCycleLength={avgCycleLength}
          ovulationLabel={formatMonthDay(ovulationDate)}
          hintText={statusHint}
        />

        {/* 今日快捷记录：打开即记、记完即走；连续天数可视化激励 */}
        <View className="card-soft px-4 py-3">
          <View className="flex items-center justify-between mb-1">
            <Text className="text-sm font-bold" style={{ color: COLOR.foreground }}>
              {todaySymptom ? '今天已记录 ✓' : '今天感觉怎么样？'}
            </Text>
            {streakDays > 1 && (
              <View className="flex items-center gap-1">
                <View
                  className="i-lucide-flame"
                  style={{ width: '13px', height: '13px', color: '#E8A45C' }}
                />
                <Text className="text-xs font-bold" style={{ color: '#D9925E' }}>
                  连续 {streakDays} 天
                </Text>
              </View>
            )}
          </View>
          <QuickRecordChips
            date={todayStr}
            activeFlow={todaySymptom?.flow_level ?? null}
            activeMood={todaySymptom?.mood ?? null}
          />
        </View>

        {/* 加载失败横幅：可重试，不再静默 */}
        {loadError && (
          <View
            className="card-soft flex items-start gap-2 px-4 py-3"
            style={{ borderColor: '#F0C9C9' }}
          >
            <View
              className="i-lucide-cloud-off flex-shrink-0 mt-1"
              style={{ width: '16px', height: '16px', color: '#E05252' }}
            />
            <View className="flex-1">
              <Text className="text-xs font-bold block" style={{ color: COLOR.foreground }}>
                数据加载失败
              </Text>
              <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                {loadError}
              </Text>
            </View>
            <View
              className="px-3 py-1 rounded-full flex-shrink-0 btn-press"
              style={{ backgroundColor: hexToRgba(COLOR.primary, 0.12) }}
              onClick={handleRetry}
            >
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                重试
              </Text>
            </View>
          </View>
        )}

        {/* 经期提醒横幅：预测临近时的贴心提示 */}
        {showReminderBanner && (
          <View
            className="card-soft flex items-start gap-2 px-4 py-3"
            style={{ borderColor: hexToRgba(COLOR.primary, 0.35) }}
          >
            <View
              className="i-lucide-bell flex-shrink-0 mt-1"
              style={{ width: '16px', height: '16px', color: COLOR.primary }}
            />
            <View className="flex-1">
              <Text className="text-xs font-bold block" style={{ color: COLOR.foreground }}>
                经期临近提醒
              </Text>
              <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                {daysUntil === 0
                  ? '预测经期就在今天，记得准备好卫生用品'
                  : `距离预测经期开始还有 ${daysUntil} 天，记得提前准备`}
              </Text>
            </View>
            <View className="flex-shrink-0 btn-press" onClick={dismissReminder}>
              <View
                className="i-lucide-x"
                style={{ width: '16px', height: '16px', color: COLOR.mutedForeground }}
              />
            </View>
          </View>
        )}

        {/* 示例数据提示条 */}
        {hasSampleData && (
          <View className="card-soft flex items-start gap-2 px-4 py-3">
            <View
              className="i-lucide-sparkles flex-shrink-0 mt-1"
              style={{ width: '16px', height: '16px', color: COLOR.primary }}
            />
            <View className="flex-1">
              <Text className="text-xs font-bold block" style={{ color: COLOR.foreground }}>
                当前展示示例数据
              </Text>
              <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                帮你快速了解记录、预测与健康分析；正式记录后以真实数据为准，可随时在「我的」页清除
              </Text>
            </View>
            <View className="flex-shrink-0 btn-press" onClick={() => void startRealRecord()}>
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                开始真实记录 →
              </Text>
            </View>
          </View>
        )}

        {/* 周期回顾报告：经期结束后的叙事卡，每周期只出现一次 */}
        {reviewCycle && !reviewHidden && !reviewDismissedBefore && (
          <CycleReviewCard
            cycle={reviewCycle}
            symptoms={symptoms}
            avgCycleLength={avgCycleLength}
            closedLength={(() => {
              // 取下一周期的 start_date 作为本周期结束点，无则取今天
              const next = cycles.find((c) => c.start_date > reviewCycle.start_date);
              const end = next ? next.start_date : todayStr;
              return daysBetween(reviewCycle.start_date, end);
            })()}
            onDismissed={() => setReviewHidden(true)}
          />
        )}

        {/* 日历 */}
        <Calendar
          cycles={cycles}
          avgCycleLength={avgCycleLength}
          avgPeriodLength={avgPeriodLength}
          onDayTap={(date) => {
            Taro.navigateTo({ url: `/pages/symptom-record/index?date=${date}` });
          }}
        />

        {/* 健康分析入口 */}
        <View
          className="card-soft flex items-center gap-3 px-4 py-3 btn-press"
          onClick={() => Taro.navigateTo({ url: '/pages/health-analysis/index' })}
        >
          <View
            className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: hexToRgba(COLOR.primary, 0.1) }}
          >
            <View
              className="i-lucide-bar-chart-3"
              style={{ width: '20px', height: '20px', color: COLOR.primary }}
            />
          </View>
          <View className="flex-1">
            <Text className="text-base font-bold block" style={{ color: COLOR.foreground }}>
              健康分析
            </Text>
            <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
              周期规律与症状趋势
            </Text>
          </View>
          <View
            className="i-lucide-chevron-right"
            style={{ width: '16px', height: '16px', color: COLOR.mutedForeground }}
          />
        </View>

        {/* 免责声明 */}
        <View className="flex items-center justify-center gap-1 pt-2">
          <View
            className="i-lucide-shield-check"
            style={{ width: '12px', height: '12px', color: COLOR.mutedForeground }}
          />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
            预测仅供参考，不构成避孕依据
          </Text>
        </View>
      </View>
    </View>
  );
}
