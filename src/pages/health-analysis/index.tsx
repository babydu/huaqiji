import { useEffect, useMemo } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import { redirectToLogin } from '@/lib/redirect-to-login';

export default function HealthAnalysisPage() {
  const { user, loaded: authLoaded } = useAuthStore();
  const { items: cycles, loaded: cyclesLoaded, fetch: fetchCycles, getAverageCycleLength } = useCycleStore();
  const { items: symptoms, fetchRecent } = useSymptomStore();

  useEffect(() => {
    if (authLoaded && !user) {
      redirectToLogin('/pages/health-analysis/index');
      return;
    }
    if (user) {
      fetchCycles();
      fetchRecent(90);
    }
  }, [authLoaded, user]);

  const avgCycleLength = getAverageCycleLength();
  const avgPeriodLength = useMemo(() => {
    const withEnd = cycles.filter(c => c.end_date);
    if (withEnd.length === 0) return null;
    const total = withEnd.reduce((sum, c) => {
      const days = Math.round((new Date(c.end_date!).getTime() - new Date(c.start_date).getTime()) / 86400000) + 1;
      return sum + days;
    }, 0);
    return Math.round(total / withEnd.length);
  }, [cycles]);

  const cycleLengths = useMemo(() => {
    if (cycles.length < 2) return [];
    const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
    const lengths: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = Math.round((new Date(sorted[i].start_date).getTime() - new Date(sorted[i - 1].start_date).getTime()) / 86400000);
      if (diff >= 20 && diff <= 45) lengths.push(diff);
    }
    return lengths.slice(-6);
  }, [cycles]);

  const regularity = useMemo(() => {
    if (cycleLengths.length < 3) return null;
    const avg = cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length;
    const variance = cycleLengths.reduce((sum, l) => sum + (l - avg) ** 2, 0) / cycleLengths.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev <= 2) return { label: '规律', color: '#8DD4A8' };
    if (stdDev <= 4) return { label: '较规律', color: '#F5C842' };
    return { label: '不规律', color: '#F06B6B' };
  }, [cycleLengths]);

  const symptomStats = useMemo(() => {
    const recent = symptoms.filter(s => {
      const d = new Date(s.record_date);
      const threeMonthsAgo = new Date(Date.now() - 90 * 86400000);
      return d >= threeMonthsAgo;
    });
    const painCount = recent.filter(s => s.pain_level && s.pain_level !== 'none').length;
    const totalWithPain = recent.filter(s => s.pain_level).length;
    const moodCounts: Record<string, number> = {};
    recent.forEach(s => {
      if (s.mood) moodCounts[s.mood] = (moodCounts[s.mood] || 0) + 1;
    });
    const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0];
    return {
      painRate: totalWithPain > 0 ? Math.round((painCount / totalWithPain) * 100) : 0,
      topMood: topMood ? topMood[0] : null,
      totalRecords: recent.length,
    };
  }, [symptoms]);

  const moodLabel = (v: string) => {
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
        <Text className="text-2xl font-bold text-foreground">健康分析</Text>
        <Text className="text-xs text-muted-foreground mt-1 block">了解你的身体规律</Text>
      </View>

      <View className="px-4 space-y-4">
        {/* Cycle stats */}
        <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
          <View className="flex items-center gap-2 mb-4">
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FFE8E4' }}>
              <View className="i-lucide-bar-chart-3 w-4 h-4" style={{ color: '#F06B6B' }} />
            </View>
            <Text className="text-base font-bold text-foreground">周期统计</Text>
          </View>
          <View className="flex gap-4">
            <View className="flex-1 text-center">
              <Text className="text-2xl font-bold text-primary block">{avgCycleLength || '--'}</Text>
              <Text className="text-xs text-muted-foreground">平均周期(天)</Text>
            </View>
            <View className="flex-1 text-center">
              <Text className="text-2xl font-bold text-primary block">{avgPeriodLength || '--'}</Text>
              <Text className="text-xs text-muted-foreground">平均经期(天)</Text>
            </View>
            <View className="flex-1 text-center">
              <Text className="text-2xl font-bold text-primary block">{cycles.length}</Text>
              <Text className="text-xs text-muted-foreground">总记录数</Text>
            </View>
          </View>
        </View>

        {/* Regularity */}
        {regularity ? (
          <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
            <Text className="text-base font-bold text-foreground block mb-3">周期规律性</Text>
            <View className="flex items-center gap-3">
              <View className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: `${regularity.color}20` }}>
                <View className="i-lucide-activity w-6 h-6" style={{ color: regularity.color }} />
              </View>
              <View>
                <Text className="text-base font-bold block" style={{ color: regularity.color }}>{regularity.label}</Text>
                <Text className="text-xs text-muted-foreground">基于最近 {cycleLengths.length} 个周期分析</Text>
              </View>
            </View>
          </View>
        ) : (
          <View className="bg-card rounded-2xl p-5 text-center" style={{ border: '1px solid #FAD5CE' }}>
            <View className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2" style={{ backgroundColor: '#FFF0EC' }}>
              <View className="i-lucide-lock w-6 h-6" style={{ color: '#8B7070' }} />
            </View>
            <Text className="text-sm text-muted-foreground">再记录 {3 - cycleLengths.length} 个周期后解锁规律性分析</Text>
          </View>
        )}

        {/* Cycle length trend */}
        {cycleLengths.length > 0 && (
          <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
            <Text className="text-base font-bold text-foreground block mb-4">周期长度趋势</Text>
            <View className="flex items-end gap-2" style={{ height: '100px' }}>
              {cycleLengths.map((len, idx) => {
                const maxLen = Math.max(...cycleLengths);
                const minLen = Math.min(...cycleLengths);
                const range = maxLen - minLen || 1;
                const height = 30 + ((len - minLen) / range) * 60;
                return (
                  <View key={idx} className="flex-1 flex flex-col items-center gap-1">
                    <Text className="text-xs text-foreground font-medium">{len}</Text>
                    <View className="w-full rounded-t-md" style={{ height: `${height}%`, backgroundColor: '#F06B6B', minHeight: '8px' }} />
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Symptom stats */}
        {symptomStats.totalRecords > 0 && (
          <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
            <Text className="text-base font-bold text-foreground block mb-4">近 3 个月症状</Text>
            <View className="space-y-3">
              <View className="flex items-center justify-between">
                <Text className="text-sm text-foreground">痛经频率</Text>
                <Text className="text-sm font-bold text-primary">{symptomStats.painRate}%</Text>
              </View>
              <View className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: '#FFF0EC' }}>
                <View className="h-full rounded-full bg-primary" style={{ width: `${symptomStats.painRate}%` }} />
              </View>
              {symptomStats.topMood && (
                <View className="flex items-center justify-between pt-2">
                  <Text className="text-sm text-foreground">主要情绪</Text>
                  <Text className="text-sm font-bold text-primary">{moodLabel(symptomStats.topMood)}</Text>
                </View>
              )}
              <View className="flex items-center justify-between">
                <Text className="text-sm text-foreground">记录天数</Text>
                <Text className="text-sm font-bold text-primary">{symptomStats.totalRecords} 天</Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
