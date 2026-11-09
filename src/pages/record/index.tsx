import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';
import type { DailySymptom } from '@/api/symptoms';

export default function RecordPage() {
  const { user, loaded: authLoaded } = useAuthStore();
  const { items: cycles, loaded: cyclesLoaded, fetch: fetchCycles, add: addCycle, update: updateCycle, getLatestCycle } = useCycleStore();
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
        const days = Math.round((new Date(today).getTime() - new Date(latestCycle.start_date).getTime()) / 86400000) + 1;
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
  const todaySymptom = recentSymptoms.find(s => s.record_date === todayStr);

  const flowLabel = (v: string | null) => {
    switch (v) { case 'light': return '少量'; case 'medium': return '中等'; case 'heavy': return '大量'; default: return '无'; }
  };
  const painLabel = (v: string | null) => {
    switch (v) { case 'mild': return '轻微'; case 'moderate': return '中度'; case 'severe': return '严重'; default: return '无'; }
  };
  const moodLabel = (v: string | null) => {
    switch (v) { case 'happy': return '开心'; case 'calm': return '平静'; case 'sad': return '低落'; case 'anxious': return '焦虑'; case 'irritable': return '易怒'; default: return '--'; }
  };

  if (!authLoaded || !cyclesLoaded) {
    return (
      <View className="min-h-screen bg-background flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background pb-6">
      <View className="px-4 pt-6 pb-2">
        <Text className="text-2xl font-bold text-foreground">记录</Text>
        <Text className="text-xs text-muted-foreground mt-1 block">记录你的身体变化</Text>
      </View>

      <View className="px-4 space-y-4">
        {/* Period tracking */}
        <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
          <View className="flex items-center gap-2 mb-4">
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FFE8E4' }}>
              <View className="i-lucide-droplets w-4 h-4" style={{ color: '#F06B6B' }} />
            </View>
            <Text className="text-base font-bold text-foreground">经期记录</Text>
          </View>
          {isInPeriod ? (
            <View>
              <Text className="text-sm text-muted-foreground block mb-3">
                经期开始于 {periodStart}，已持续 <Text className="text-primary font-bold">{periodDays}</Text> 天
              </Text>
              <View
                className="w-full py-3 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: '#FFE8E4' }}
                onClick={handlePeriodToggle}
              >
                <Text className="text-primary font-medium">标记经期结束</Text>
              </View>
            </View>
          ) : (
            <View>
              <Text className="text-sm text-muted-foreground block mb-3">
                {latestCycle ? `上次经期：${latestCycle.start_date}` : '还没有记录过经期'}
              </Text>
              <View
                className="w-full py-3 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: '#F06B6B' }}
                onClick={handlePeriodToggle}
              >
                <Text className="text-white font-medium">记录经期开始</Text>
              </View>
            </View>
          )}
        </View>

        {/* Today's symptom quick view */}
        <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
          <View className="flex items-center justify-between mb-3">
            <View className="flex items-center gap-2">
              <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#E8F4FD' }}>
                <View className="i-lucide-clipboard-list w-4 h-4" style={{ color: '#6BB5D9' }} />
              </View>
              <Text className="text-base font-bold text-foreground">今日症状</Text>
            </View>
            <View
              onClick={() => Taro.navigateTo({ url: `/pages/symptom-record/index?date=${todayStr}` })}
            >
              <Text className="text-xs text-primary font-medium">{todaySymptom ? '编辑' : '去记录'}</Text>
            </View>
          </View>
          {todaySymptom ? (
            <View className="flex gap-2 flex-wrap">
              {todaySymptom.flow_level && todaySymptom.flow_level !== 'none' && (
                <View className="rounded-lg px-3 py-2" style={{ backgroundColor: '#FFE8E4' }}>
                  <Text className="text-xs text-foreground">经量: {flowLabel(todaySymptom.flow_level)}</Text>
                </View>
              )}
              {todaySymptom.pain_level && todaySymptom.pain_level !== 'none' && (
                <View className="rounded-lg px-3 py-2" style={{ backgroundColor: '#FFF3E0' }}>
                  <Text className="text-xs text-foreground">痛经: {painLabel(todaySymptom.pain_level)}</Text>
                </View>
              )}
              {todaySymptom.mood && (
                <View className="rounded-lg px-3 py-2" style={{ backgroundColor: '#E8F8EE' }}>
                  <Text className="text-xs text-foreground">情绪: {moodLabel(todaySymptom.mood)}</Text>
                </View>
              )}
              {todaySymptom.temperature && (
                <View className="rounded-lg px-3 py-2" style={{ backgroundColor: '#E8F4FD' }}>
                  <Text className="text-xs text-foreground">体温: {todaySymptom.temperature}°C</Text>
                </View>
              )}
              {!todaySymptom.flow_level && !todaySymptom.pain_level && !todaySymptom.mood && !todaySymptom.temperature && (
                <Text className="text-sm text-muted-foreground">暂无详细记录</Text>
              )}
            </View>
          ) : (
            <Text className="text-sm text-muted-foreground">今天还没有记录症状</Text>
          )}
        </View>

        {/* Recent 7 days */}
        <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
          <View className="flex items-center gap-2 mb-3">
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#F3E8FF' }}>
              <View className="i-lucide-clock w-4 h-4" style={{ color: '#A78BFA' }} />
            </View>
            <Text className="text-base font-bold text-foreground">最近记录</Text>
          </View>
          {recentSymptoms.length > 0 ? (
            <View className="space-y-2">
              {recentSymptoms.slice(0, 7).map((s: DailySymptom) => (
                <View
                  key={s.id}
                  className="flex items-center justify-between py-2"
                  style={{ borderBottom: '1px solid #FAD5CE' }}
                  onClick={() => Taro.navigateTo({ url: `/pages/symptom-record/index?date=${s.record_date}` })}
                >
                  <Text className="text-sm text-foreground">{s.record_date}</Text>
                  <View className="flex gap-2">
                    {s.flow_level && s.flow_level !== 'none' && <Text className="text-xs text-muted-foreground">{flowLabel(s.flow_level)}</Text>}
                    {s.mood && <Text className="text-xs text-muted-foreground">{moodLabel(s.mood)}</Text>}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-sm text-muted-foreground">暂无记录</Text>
          )}
        </View>
      </View>
    </View>
  );
}
