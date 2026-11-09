import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';
import { useTheme } from '@/store/theme-store';
import type { DailySymptom } from '@/api/symptoms';

export default function RecordPage() {
  const { GRADIENT_BUTTON, SHADOW_SOFT, COLOR, themeKey } = useTheme();
  const { user, loaded: authLoaded } = useAuthStore();

  const CHIP_STYLES = {
    flow: { bg: COLOR.primarySoft, color: COLOR.primary },
    pain: { bg: '#F8F0E7', color: '#D9925E' },
    mood: { bg: '#EAF5F0', color: '#5FB899' },
    temp: { bg: '#EDF3FC', color: '#6E9FD8' },
  } as const;
  const {
    items: cycles,
    loaded: cyclesLoaded,
    fetch: fetchCycles,
    add: addCycle,
    update: updateCycle,
    getLatestCycle,
  } = useCycleStore();
  const { items: recentSymptoms, fetchRecent } = useSymptomStore();

  const [isInPeriod, setIsInPeriod] = useState(false);
  const [periodStart, setPeriodStart] = useState<string | null>(null);
  const [periodDays, setPeriodDays] = useState(0);

  useEffect(() => {
    if (authLoaded && !user) {
      if (IS_DEV) {
        fetchCycles();
        fetchRecent(7);
        return;
      }
      redirectToLogin('/pages/record/index');
      return;
    }
    if (user) {
      fetchCycles();
      fetchRecent(7);
    }
  }, [authLoaded, user]);

  const latestCycle = getLatestCycle();

  useEffect(() => {
    if (latestCycle) {
      if (!latestCycle.end_date) {
        setIsInPeriod(true);
        setPeriodStart(latestCycle.start_date);
        const today = new Date().toISOString().split('T')[0];
        const days =
          Math.round(
            (new Date(today).getTime() - new Date(latestCycle.start_date).getTime()) / 86400000,
          ) + 1;
        setPeriodDays(days);
      } else {
        setIsInPeriod(false);
        setPeriodStart(null);
        setPeriodDays(0);
      }
    } else {
      setIsInPeriod(false);
    }
  }, [latestCycle]);

  const handlePeriodToggle = async () => {
    if (!user) {
      redirectToLogin('/pages/record/index');
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    try {
      Taro.showLoading({ title: '保存中...', mask: true });
      if (isInPeriod && latestCycle) {
        await updateCycle(latestCycle.id, { end_date: today });
        Taro.showToast({ title: '经期已结束', icon: 'success' });
      } else {
        await addCycle({ user_id: user.id, start_date: today });
        Taro.showToast({ title: '已记录经期开始', icon: 'success' });
      }
      fetchCycles();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      Taro.hideLoading();
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const todaySymptom = recentSymptoms.find((s) => s.record_date === todayStr);

  const flowLabel = (v: string | null) => {
    switch (v) {
      case 'light': return '少量';
      case 'medium': return '中等';
      case 'heavy': return '大量';
      default: return '无';
    }
  };
  const painLabel = (v: string | null) => {
    switch (v) {
      case 'mild': return '轻微';
      case 'moderate': return '中度';
      case 'severe': return '严重';
      default: return '无';
    }
  };
  const moodLabel = (v: string | null) => {
    switch (v) {
      case 'happy': return '开心';
      case 'calm': return '平静';
      case 'sad': return '低落';
      case 'anxious': return '焦虑';
      case 'irritable': return '易怒';
      default: return '--';
    }
  };

  const todayChips: { key: string; bg: string; color: string; text: string }[] = [];
  if (todaySymptom) {
    if (todaySymptom.flow_level && todaySymptom.flow_level !== 'none') {
      todayChips.push({
        key: 'flow', bg: CHIP_STYLES.flow.bg, color: CHIP_STYLES.flow.color,
        text: `经量 · ${flowLabel(todaySymptom.flow_level)}`,
      });
    }
    if (todaySymptom.pain_level && todaySymptom.pain_level !== 'none') {
      todayChips.push({
        key: 'pain', bg: CHIP_STYLES.pain.bg, color: CHIP_STYLES.pain.color,
        text: `痛经 · ${painLabel(todaySymptom.pain_level)}`,
      });
    }
    if (todaySymptom.mood) {
      todayChips.push({
        key: 'mood', bg: CHIP_STYLES.mood.bg, color: CHIP_STYLES.mood.color,
        text: `情绪 · ${moodLabel(todaySymptom.mood)}`,
      });
    }
    if (todaySymptom.temperature) {
      todayChips.push({
        key: 'temp', bg: CHIP_STYLES.temp.bg, color: CHIP_STYLES.temp.color,
        text: `体温 · ${todaySymptom.temperature}°C`,
      });
    }
  }

  if (!authLoaded || !cyclesLoaded) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className={`min-h-screen page-gradient-head pb-6 theme-${themeKey}`}>
      {/* 轻头部 */}
      <View className="px-5 pt-5 pb-3">
        <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
          今天感觉怎么样？
        </Text>
        <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
          轻轻记下身体的小信号
        </Text>
      </View>

      <View className="px-4 space-y-4">
        {/* 经期记录主卡 */}
        <View className="card-soft p-5">
          <View className="flex items-center justify-between mb-4">
            <View className="flex items-center gap-2">
              <View
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: COLOR.primarySoft }}
              >
                <View
                  className="i-lucide-droplets"
                  style={{ width: '18px', height: '18px', color: COLOR.primary }}
                />
              </View>
              <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                经期记录
              </Text>
            </View>
            <View
              className="px-3 py-1 rounded-full"
              style={{
                backgroundColor: isInPeriod ? COLOR.primarySoft : '#F5F3F8',
              }}
            >
              <Text
                className="text-xs font-medium"
                style={{ color: isInPeriod ? COLOR.primary : COLOR.mutedForeground }}
              >
                {isInPeriod ? '进行中' : '未开始'}
              </Text>
            </View>
          </View>

          {isInPeriod ? (
            <View>
              <Text className="text-sm block mb-4" style={{ color: COLOR.mutedForeground }}>
                经期开始于 {periodStart}，已温柔陪伴{' '}
                <Text className="font-bold" style={{ color: COLOR.primary }}>{periodDays}</Text> 天
              </Text>
              <View
                className="w-full py-3 rounded-2xl flex items-center justify-center btn-press"
                style={{ backgroundColor: COLOR.primarySoft }}
                onClick={handlePeriodToggle}
              >
                <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                  标记经期结束
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text className="text-sm block mb-4" style={{ color: COLOR.mutedForeground }}>
                {latestCycle ? `上次经期：${latestCycle.start_date}` : '还没有记录过经期，从今天开始吧'}
              </Text>
              <View
                className="w-full py-3 rounded-2xl flex items-center justify-center gap-1 btn-press"
                style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
                onClick={handlePeriodToggle}
              >
                <View
                  className="i-lucide-play"
                  style={{ width: '14px', height: '14px', color: COLOR.white }}
                />
                <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
                  记录经期开始
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* 今日症状 */}
        <View className="card-soft p-5">
          <View className="flex items-center justify-between mb-3">
            <View className="flex items-center gap-2">
              <View
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: '#F8F0E7' }}
              >
                <View
                  className="i-lucide-clipboard-list"
                  style={{ width: '18px', height: '18px', color: '#D9925E' }}
                />
              </View>
              <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                今日症状
              </Text>
            </View>
            <View
              className="px-3 py-1 rounded-full"
              style={{ backgroundColor: COLOR.primarySoft }}
              onClick={() => Taro.navigateTo({ url: `/pages/symptom-record/index?date=${todayStr}` })}
            >
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                {todaySymptom ? '编辑' : '去记录'}
              </Text>
            </View>
          </View>
          {todayChips.length > 0 ? (
            <View className="flex gap-2 flex-wrap">
              {todayChips.map((chip) => (
                <View
                  key={chip.key}
                  className="rounded-full px-3 py-2"
                  style={{ backgroundColor: chip.bg }}
                >
                  <Text className="text-xs font-medium" style={{ color: chip.color }}>
                    {chip.text}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-sm" style={{ color: COLOR.mutedForeground }}>
              今天还没有记录，点击「去记录」写下今天的感受吧
            </Text>
          )}
        </View>

        {/* 最近记录 */}
        <View className="card-soft p-5">
          <View className="flex items-center gap-2 mb-2">
            <View
              className="w-9 h-9 rounded-full flex items-center justify-center"
              style={{ backgroundColor: '#EDF3FC' }}
            >
              <View
                className="i-lucide-history"
                style={{ width: '18px', height: '18px', color: '#6E9FD8' }}
              />
            </View>
            <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
              最近记录
            </Text>
          </View>
          {recentSymptoms.length > 0 ? (
            <View className="space-y-1">
              {recentSymptoms.slice(0, 7).map((s: DailySymptom, idx) => (
                <View
                  key={s.id}
                  className="flex items-center justify-between py-3 btn-press"
                  style={{
                    borderBottom:
                      idx < Math.min(recentSymptoms.length, 7) - 1
                        ? `1px solid ${COLOR.border}`
                        : 'none',
                  }}
                  onClick={() => Taro.navigateTo({ url: `/pages/symptom-record/index?date=${s.record_date}` })}
                >
                  <Text className="text-sm" style={{ color: COLOR.foreground }}>
                    {s.record_date}
                  </Text>
                  <View className="flex gap-2 items-center">
                    {s.flow_level && s.flow_level !== 'none' && (
                      <Text className="text-xs" style={{ color: COLOR.primary }}>
                        {flowLabel(s.flow_level)}
                      </Text>
                    )}
                    {s.mood && (
                      <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                        {moodLabel(s.mood)}
                      </Text>
                    )}
                    <View
                      className="i-lucide-chevron-right"
                      style={{ width: '14px', height: '14px', color: COLOR.border }}
                    />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-sm" style={{ color: COLOR.mutedForeground }}>
              暂无记录
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
