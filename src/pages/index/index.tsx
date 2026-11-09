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
      {/* Header */}
      <View className="px-4 pt-6 pb-2">
        <Text className="text-2xl font-bold text-foreground">花期记</Text>
        <Text className="text-xs text-muted-foreground mt-1 block">记录你的每一个周期</Text>
      </View>

      <View className="px-4 space-y-4">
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
            className="flex-1 bg-card rounded-2xl p-4 flex flex-col items-center gap-2"
            style={{ border: '1px solid #FAD5CE' }}
            onClick={() => Taro.switchTab({ url: '/pages/record/index' })}
          >
            <View className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FFE8E4' }}>
              <View className="i-lucide-droplets w-5 h-5" style={{ color: '#F06B6B' }} />
            </View>
            <Text className="text-xs text-foreground font-medium">记录经期</Text>
          </View>
          <View
            className="flex-1 bg-card rounded-2xl p-4 flex flex-col items-center gap-2"
            style={{ border: '1px solid #FAD5CE' }}
            onClick={() => {
              const today = new Date().toISOString().split('T')[0];
              Taro.navigateTo({ url: `/pages/symptom-record/index?date=${today}` });
            }}
          >
            <View className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#E8F4FD' }}>
              <View className="i-lucide-clipboard-list w-5 h-5" style={{ color: '#6BB5D9' }} />
            </View>
            <Text className="text-xs text-foreground font-medium">记录症状</Text>
          </View>
          <View
            className="flex-1 bg-card rounded-2xl p-4 flex flex-col items-center gap-2"
            style={{ border: '1px solid #FAD5CE' }}
            onClick={() => Taro.navigateTo({ url: '/pages/health-analysis/index' })}
          >
            <View className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: '#E8F8EE' }}>
              <View className="i-lucide-bar-chart-3 w-5 h-5" style={{ color: '#8DD4A8' }} />
            </View>
            <Text className="text-xs text-foreground font-medium">健康分析</Text>
          </View>
        </View>

        {/* Disclaimer */}
        <Text className="text-xs text-muted-foreground text-center block pb-4">
          预测仅供参考，不构成避孕依据
        </Text>
      </View>
    </View>
  );
}
