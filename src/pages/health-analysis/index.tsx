import { useEffect, useMemo } from 'react';
import { View, Text, Image } from '@tarojs/components';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { useTheme } from '@/store/theme-store';

export default function HealthAnalysisPage() {
  const { COLOR, ILLUSTRATION, GRADIENT_BUTTON, themeKey } = useTheme();
  const { user, loaded: authLoaded } = useAuthStore();
  const {
    items: cycles,
    loaded: cyclesLoaded,
    fetch: fetchCycles,
    getAverageCycleLength,
  } = useCycleStore();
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
    const withEnd = cycles.filter((c) => c.end_date);
    if (withEnd.length === 0) return null;
    const total = withEnd.reduce((sum, c) => {
      const days =
        Math.round((new Date(c.end_date!).getTime() - new Date(c.start_date).getTime()) / 86400000) + 1;
      return sum + days;
    }, 0);
    return Math.round(total / withEnd.length);
  }, [cycles]);

  const cycleLengths = useMemo(() => {
    if (cycles.length < 2) return [];
    const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
    const lengths: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = Math.round(
        (new Date(sorted[i].start_date).getTime() - new Date(sorted[i - 1].start_date).getTime()) /
          86400000,
      );
      if (diff >= 20 && diff <= 45) lengths.push(diff);
    }
    return lengths.slice(-6);
  }, [cycles]);

  const regularity = useMemo(() => {
    if (cycleLengths.length < 3) return null;
    const avg = cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length;
    const variance =
      cycleLengths.reduce((sum, l) => sum + (l - avg) ** 2, 0) / cycleLengths.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev <= 2) return { label: '规律', color: '#5FB899', desc: '周期很稳定，继续保持' };
    if (stdDev <= 4) return { label: '较规律', color: '#F0B95E', desc: '轻微波动，属于正常范围' };
    return { label: '不规律', color: '#E05A7E', desc: '波动较大，持续观察或咨询医生' };
  }, [cycleLengths]);

  const symptomStats = useMemo(() => {
    const recent = symptoms.filter((s) => {
      const d = new Date(s.record_date);
      const threeMonthsAgo = new Date(Date.now() - 90 * 86400000);
      return d >= threeMonthsAgo;
    });
    const painCount = recent.filter((s) => s.pain_level && s.pain_level !== 'none').length;
    const totalWithPain = recent.filter((s) => s.pain_level).length;
    const moodCounts: Record<string, number> = {};
    recent.forEach((s) => {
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
    switch (v) {
      case 'happy': return '开心';
      case 'calm': return '平静';
      case 'sad': return '低落';
      case 'anxious': return '焦虑';
      case 'irritable': return '易怒';
      default: return '--';
    }
  };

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
          健康分析
        </Text>
        <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
          了解你的身体规律
        </Text>
      </View>

      <View className="px-4 space-y-4">
        {/* 周期统计 */}
        <View className="card-soft p-5">
          <View className="flex gap-4">
            <View className="flex-1 text-center">
              <Text
                className="text-2xl font-bold block"
                style={{ color: COLOR.primary }}
              >
                {avgCycleLength || '--'}
              </Text>
              <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
                平均周期(天)
              </Text>
            </View>
            <View
              className="self-center"
              style={{ width: '1px', height: '36px', backgroundColor: COLOR.border }}
            />
            <View className="flex-1 text-center">
              <Text
                className="text-2xl font-bold block"
                style={{ color: COLOR.primary }}
              >
                {avgPeriodLength || '--'}
              </Text>
              <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
                平均经期(天)
              </Text>
            </View>
            <View
              className="self-center"
              style={{ width: '1px', height: '36px', backgroundColor: COLOR.border }}
            />
            <View className="flex-1 text-center">
              <Text
                className="text-2xl font-bold block"
                style={{ color: COLOR.primary }}
              >
                {cycles.length}
              </Text>
              <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
                总记录数
              </Text>
            </View>
          </View>
        </View>

        {/* 规律性 */}
        {regularity ? (
          <View className="card-soft p-5">
            <Text className="text-base font-bold block mb-3" style={{ color: COLOR.foreground }}>
              周期规律性
            </Text>
            <View className="flex items-center gap-3">
              <View
                className="w-12 h-12 rounded-full flex items-center justify-center"
                style={{ backgroundColor: `${regularity.color}22` }}
              >
                <View
                  className="i-lucide-activity"
                  style={{ width: '24px', height: '24px', color: regularity.color }}
                />
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold block" style={{ color: regularity.color }}>
                  {regularity.label}
                </Text>
                <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
                  {regularity.desc}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View className="card-soft p-5 flex flex-col items-center">
            <Image
              src={ILLUSTRATION.emptySprout}
              style={{ width: '72px', height: '72px', opacity: 0.9 }}
              mode="aspectFit"
            />
            <Text className="text-sm mt-2 text-center" style={{ color: COLOR.mutedForeground }}>
              再记录 {3 - cycleLengths.length} 个周期后解锁规律性分析
            </Text>
          </View>
        )}

        {/* 周期长度趋势 */}
        {cycleLengths.length > 0 && (
          <View className="card-soft p-5">
            <Text className="text-base font-bold block mb-4" style={{ color: COLOR.foreground }}>
              周期长度趋势
            </Text>
            <View className="flex items-end gap-2" style={{ height: '100px' }}>
              {cycleLengths.map((len, idx) => {
                const maxLen = Math.max(...cycleLengths);
                const minLen = Math.min(...cycleLengths);
                const range = maxLen - minLen || 1;
                const height = 30 + ((len - minLen) / range) * 60;
                const isLast = idx === cycleLengths.length - 1;
                return (
                  <View key={idx} className="flex-1 flex flex-col items-center gap-1">
                    <Text
                      className="text-xs font-bold"
                      style={{ color: isLast ? COLOR.primary : COLOR.mutedForeground }}
                    >
                      {len}
                    </Text>
                    <View
                      className="w-full rounded-t-lg"
                      style={{
                        height: `${height}%`,
                        background: isLast ? GRADIENT_BUTTON : `${COLOR.predict}`,
                        minHeight: '8px',
                      }}
                    />
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* 症状统计 */}
        {symptomStats.totalRecords > 0 && (
          <View className="card-soft p-5">
            <Text className="text-base font-bold block mb-4" style={{ color: COLOR.foreground }}>
              近 3 个月症状
            </Text>
            <View className="space-y-3">
              <View className="flex items-center justify-between">
                <Text className="text-sm" style={{ color: COLOR.foreground }}>
                  痛经频率
                </Text>
                <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                  {symptomStats.painRate}%
                </Text>
              </View>
              <View
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: COLOR.primarySoft }}
              >
                <View
                  className="h-full rounded-full"
                  style={{ width: `${symptomStats.painRate}%`, background: GRADIENT_BUTTON }}
                />
              </View>
              {symptomStats.topMood && (
                <View className="flex items-center justify-between pt-1">
                  <Text className="text-sm" style={{ color: COLOR.foreground }}>
                    主要情绪
                  </Text>
                  <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                    {moodLabel(symptomStats.topMood)}
                  </Text>
                </View>
              )}
              <View className="flex items-center justify-between">
                <Text className="text-sm" style={{ color: COLOR.foreground }}>
                  记录天数
                </Text>
                <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                  {symptomStats.totalRecords} 天
                </Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
