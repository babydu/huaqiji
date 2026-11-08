import { useEffect, useMemo } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { Calendar } from '@/components/Calendar';
import { CycleStatusCard } from '@/components/CycleStatusCard';
import { useCycleStore } from '@/store/cycle-store';
import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { getDayInfo, daysBetween } from '@/lib/cycle-utils';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';

export default function IndexPage() {
  const { user, loaded: authLoaded } = useAuthStore();
  const { items: cycles, loaded, fetch: fetchCycles, getAverageCycleLength, predictNextPeriod } = useCycleStore();
  const { data: settings, fetch: fetchSettings } = useSettingsStore();

  useEffect(() => {
    if (authLoaded && !user) {
      // 开发模式下允许未登录浏览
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

  if (!authLoaded || !loaded) {
    return (
      <View className="min-h-screen bg-background flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background pb-6">
      <View className="px-4 pt-4 space-y-4">
        {/* Cycle Status Card */}
        <CycleStatusCard
          phase={currentPhase.phase}
          daysUntilNext={prediction?.daysUntil ?? null}
          cycleDay={cycleDay}
          avgCycleLength={avgCycleLength}
        />

        {/* Calendar */}
        <Calendar
          cycles={cycles}
          avgCycleLength={avgCycleLength}
          avgPeriodLength={avgPeriodLength}
          onDayTap={(date) => {
            Taro.navigateTo({ url: `/pages/symptom-record/index?date=${date}` });
          }}
        />

        {/* Quick actions */}
        <View className="flex gap-3">
          <View
            className="flex-1 bg-card rounded-xl p-4 border border-border flex flex-col items-center gap-2"
            onClick={() => Taro.switchTab({ url: '/pages/record/index' })}
          >
            <View className="i-lucide-droplets w-6 h-6 text-primary" />
            <Text className="text-xs text-foreground font-medium">记录经期</Text>
          </View>
          <View
            className="flex-1 bg-card rounded-xl p-4 border border-border flex flex-col items-center gap-2"
            onClick={() => {
              const today = new Date().toISOString().split('T')[0];
              Taro.navigateTo({ url: `/pages/symptom-record/index?date=${today}` });
            }}
          >
            <View className="i-lucide-clipboard-list w-6 h-6 text-primary" />
            <Text className="text-xs text-foreground font-medium">记录症状</Text>
          </View>
          <View
            className="flex-1 bg-card rounded-xl p-4 border border-border flex flex-col items-center gap-2"
            onClick={() => Taro.navigateTo({ url: '/pages/health-analysis/index' })}
          >
            <View className="i-lucide-bar-chart-3 w-6 h-6 text-primary" />
            <Text className="text-xs text-foreground font-medium">健康分析</Text>
          </View>
        </View>

        {/* Disclaimer */}
        <Text className="text-xs text-muted-foreground text-center block">
          预测仅供参考，不构成避孕依据
        </Text>
      </View>
    </View>
  );
}
