import { useEffect, useMemo } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Calendar } from '@/components/Calendar';
import { CycleStatusCard } from '@/components/CycleStatusCard';
import { useCycleStore } from '@/store/cycle-store';
import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { getDayInfo, daysBetween, hexToRgba } from '@/lib/cycle-utils';
import { redirectToLogin } from '@/lib/redirect-to-login';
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
    fetch: fetchCycles,
    getAverageCycleLength,
    predictNextPeriod,
    getOvulationDate,
  } = useCycleStore();
  const { data: settings, fetch: fetchSettings } = useSettingsStore();

  useEffect(() => {
    if (authLoaded && !user) {
      if (IS_DEV) {
        fetchCycles();
        fetchSettings();
        return;
      }
      redirectToLogin('/pages/index/index');
      return;
    }
    if (user) {
      fetchCycles();
      fetchSettings();
    }
  }, [authLoaded, user]);

  const avgCycleLength = getAverageCycleLength();
  const avgPeriodLength = settings?.default_period_days || 5;
  const prediction = predictNextPeriod();
  const ovulationDate = getOvulationDate();

  const currentPhase = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    const info = getDayInfo(today, { cycles, avgCycleLength, avgPeriodLength });
    return info;
  }, [cycles, avgCycleLength, avgPeriodLength]);

  const cycleDay = useMemo(() => {
    if (cycles.length === 0) return null;
    const sorted = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
    const latest = sorted[0];
    const today = new Date().toISOString().split('T')[0];
    if (today < latest.start_date) return null;
    return daysBetween(latest.start_date, today) + 1;
  }, [cycles]);

  const hasSampleData = cycles.some((c) => c.is_sample);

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
        />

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
          </View>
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
