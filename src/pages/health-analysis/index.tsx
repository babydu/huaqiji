import { useEffect, useMemo, useState } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useShareAppMessage } from '@tarojs/taro';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';
import { daysBetween, hexToRgba, toDateStr } from '@/lib/cycle-utils';
import CycleTrendLine from '@/components/CycleTrendLine';
import { useTheme } from '@/store/theme-store';

export default function HealthAnalysisPage() {
  const { COLOR, ILLUSTRATION, GRADIENT_BUTTON, themeKey } = useTheme();
  const { user, loaded: authLoaded } = useAuthStore();
  const {
    items: cycles,
    loaded: cyclesLoaded,
    error: cyclesError,
    fetch: fetchCycles,
    getAverageCycleLength,
    loadSampleData: loadSampleCycles,
  } = useCycleStore();
  const {
    items: symptoms,
    error: symptomsError,
    fetchRecent,
    loadSampleData: loadSampleSymptoms,
  } = useSymptomStore();

  useEffect(() => {
    if (authLoaded && !user) {
      if (IS_DEV) {
        fetchCycles();
        fetchRecent(90);
        return;
      }
      redirectToLogin('/pages/health-analysis/index');
      return;
    }
    if (user) {
      fetchCycles();
      fetchRecent(90);
    }
  }, [authLoaded, user]);

  // 分享给好友
  useShareAppMessage(() => ({
    title: '花期记 · 我的周期健康分析',
    path: '/pages/health-analysis/index',
    imageUrl: ILLUSTRATION.heroBloom,
  }));

  // 加载失败可重试，不再静默
  const handleRetry = () => {
    fetchCycles();
    fetchRecent(90);
  };

  const avgCycleLength = getAverageCycleLength();

  /* 一键载入示例数据：未登录（IS_DEV 免登录分支）时先自动补登录 */
  const [sampling, setSampling] = useState(false);
  const handleLoadSample = async () => {
    if (sampling) return;
    setSampling(true);
    Taro.showLoading({ title: '载入中...', mask: true });
    try {
      if (!useAuthStore.getState().user) {
        await useAuthStore.getState().devLogin();
      }
      const today = toDateStr(new Date());
      await Promise.all([loadSampleCycles(today), loadSampleSymptoms(today)]);
      Taro.hideLoading();
      Taro.showToast({ title: '示例数据已就绪', icon: 'success' });
    } catch (e) {
      Taro.hideLoading();
      Taro.showModal({ title: '载入失败', content: (e as Error).message, showCancel: false });
    } finally {
      setSampling(false);
    }
  };

  const avgPeriodLength = useMemo(() => {
    const withEnd = cycles.filter((c) => c.end_date);
    if (withEnd.length === 0) return null;
    const total = withEnd.reduce((sum, c) => sum + daysBetween(c.start_date, c.end_date!) + 1, 0);
    return Math.round(total / withEnd.length);
  }, [cycles]);

  /* 周期长度序列（最多 12 个）+ 各周期开始日标签（折线图 X 轴）+ 波动范围 */
  const cycleLengths = useMemo(() => {
    if (cycles.length < 2) return [];
    const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
    const lengths: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = daysBetween(sorted[i - 1].start_date, sorted[i].start_date);
      if (diff >= 20 && diff <= 45) lengths.push(diff);
    }
    return lengths.slice(-12);
  }, [cycles]);

  const cycleTrendLabels = useMemo(() => {
    if (cycles.length < 2) return [];
    const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
    const labels: string[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diff = daysBetween(sorted[i - 1].start_date, sorted[i].start_date);
      if (diff >= 20 && diff <= 45) {
        const d = new Date(sorted[i].start_date);
        labels.push(`${d.getMonth() + 1}/${d.getDate()}`);
      }
    }
    return labels.slice(-12);
  }, [cycles]);

  const cycleRange = useMemo(() => {
    if (cycleLengths.length < 3) return null;
    return Math.max(...cycleLengths) - Math.min(...cycleLengths);
  }, [cycleLengths]);

  const regularity = useMemo(() => {
    if (cycleLengths.length < 3) return null;
    const avg = cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length;
    const variance =
      cycleLengths.reduce((sum, l) => sum + (l - avg) ** 2, 0) / cycleLengths.length;
    const stdDev = Math.sqrt(variance);
    if (stdDev <= 2) return { label: '规律', color: '#5FB899', desc: '周期很稳定，继续保持', stdDev };
    if (stdDev <= 4) return { label: '较规律', color: '#F0B95E', desc: '轻微波动，属于正常范围', stdDev };
    return { label: '不规律', color: '#E05A7E', desc: '波动较大，持续观察或咨询医生', stdDev };
  }, [cycleLengths]);

  /* 经期天数分布：有结束日的周期按持续天数分四桶（经期语义色，跨主题恒定） */
  const periodBuckets = useMemo(() => {
    const buckets = [
      { key: 'b12', label: '1-2 天', count: 0 },
      { key: 'b34', label: '3-4 天', count: 0 },
      { key: 'b56', label: '5-6 天', count: 0 },
      { key: 'b7', label: '≥7 天', count: 0 },
    ];
    cycles.forEach((c) => {
      if (!c.end_date) return;
      const days = daysBetween(c.start_date, c.end_date) + 1;
      if (days <= 2) buckets[0].count += 1;
      else if (days <= 4) buckets[1].count += 1;
      else if (days <= 6) buckets[2].count += 1;
      else buckets[3].count += 1;
    });
    return buckets;
  }, [cycles]);
  const periodBucketsTotal = periodBuckets.reduce((sum, b) => sum + b.count, 0);

  /* 经期天数波动：最短–最长（仅完整周期参与） */
  const periodLengthRange = useMemo(() => {
    const days = cycles
      .filter((c) => c.end_date)
      .map((c) => daysBetween(c.start_date, c.end_date!) + 1);
    if (days.length < 2) return null;
    return `${Math.min(...days)}–${Math.max(...days)} 天`;
  }, [cycles]);

  /* 近 3 个月症状统计（fetchRecent(90) 已限定范围） */
  const symptomStats = useMemo(() => {
    const painCounts = { mild: 0, moderate: 0, severe: 0 };
    const flowCounts = { light: 0, medium: 0, heavy: 0 };
    const moodCounts: Record<string, number> = {};
    let painDays = 0;
    symptoms.forEach((s) => {
      if (s.pain_level && s.pain_level !== 'none') {
        painDays += 1;
        if (s.pain_level === 'mild') painCounts.mild += 1;
        if (s.pain_level === 'moderate') painCounts.moderate += 1;
        if (s.pain_level === 'severe') painCounts.severe += 1;
      }
      if (s.flow_level === 'light') flowCounts.light += 1;
      if (s.flow_level === 'medium') flowCounts.medium += 1;
      if (s.flow_level === 'heavy') flowCounts.heavy += 1;
      if (s.mood) moodCounts[s.mood] = (moodCounts[s.mood] || 0) + 1;
    });
    const totalWithPain = symptoms.filter((s) => s.pain_level).length;
    const moodList = Object.entries(moodCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({ key, count }));
    return {
      painRate: totalWithPain > 0 ? Math.round((painDays / totalWithPain) * 100) : 0,
      painDays,
      painCounts,
      flowCounts,
      flowTotal: flowCounts.light + flowCounts.medium + flowCounts.heavy,
      moodList,
      totalRecords: symptoms.length,
    };
  }, [symptoms]);

  /* 基础体温序列：有体温的记录按日期升序，取最近 12 次（与周期趋势共用纯 View/CSS 折线） */
  const tempSeries = useMemo(() => {
    const points = symptoms
      .filter((s) => typeof s.temperature === 'number' && s.temperature > 30)
      .sort((a, b) => a.record_date.localeCompare(b.record_date))
      .map((s) => {
        const d = new Date(s.record_date);
        return { value: s.temperature as number, label: `${d.getMonth() + 1}/${d.getDate()}` };
      });
    return points.slice(-12);
  }, [symptoms]);

  /* 体温与排卵期解读：≥2 次记录才生成；有黄体期升温（较前半段升高 ≥0.3℃）时给出明确解读 */
  const tempInsight = useMemo(() => {
    const values = tempSeries.map((p) => p.value);
    if (values.length < 2) return null;
    const n = values.length;
    const firstHalf = values.slice(0, Math.ceil(n / 2));
    const secondHalf = values.slice(Math.floor(n / 2));
    const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const rise = avg(secondHalf) - avg(firstHalf);
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    if (rise >= 0.3) {
      return {
        icon: 'i-lucide-thermometer-sun',
        color: '#E8A45C',
        text: `记录显示后半段体温较前半段升高约 ${rise.toFixed(1)}℃（${minV.toFixed(1)}–${maxV.toFixed(1)}℃），符合排卵后黄体期的典型升温，可据此回顾排卵日`,
      };
    }
    return {
      icon: 'i-lucide-thermometer',
      color: '#E8A45C',
      text: `近 ${n} 次体温在 ${minV.toFixed(1)}–${maxV.toFixed(1)}℃ 之间，尚未观察到明显升温；建议每天清晨醒来、起床前固定时间测量，更容易捕捉排卵前后 0.3-0.5℃ 的变化`,
    };
  }, [tempSeries]);

  /* 身体信号频次：从现有记录字段派生（痛经 / 经量偏多 / 情绪波动），按频次降序 */
  const signalList = useMemo(() => {
    const counts = {
      pain: symptomStats.painDays,
      heavyFlow: symptomStats.flowCounts.heavy,
      moodSwing: symptomStats.moodList
        .filter((m) => ['sad', 'anxious', 'irritable'].includes(m.key))
        .reduce((sum, m) => sum + m.count, 0),
    };
    const entries: { key: string; count: number }[] = [
      { key: 'pain', count: counts.pain },
      { key: 'heavyFlow', count: counts.heavyFlow },
      { key: 'moodSwing', count: counts.moodSwing },
    ];
    return entries
      .filter((e) => e.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [symptomStats]);

  const moodMeta: Record<string, { label: string; icon: string; color: string }> = {
    happy: { label: '开心', icon: 'i-lucide-smile', color: COLOR.moodHappy },
    calm: { label: '平静', icon: 'i-lucide-leaf', color: COLOR.moodCalm },
    sad: { label: '低落', icon: 'i-lucide-cloud-rain', color: COLOR.moodSad },
    anxious: { label: '焦虑', icon: 'i-lucide-cloud-lightning', color: COLOR.moodAnxious },
    irritable: { label: '易怒', icon: 'i-lucide-flame', color: COLOR.moodIrritable },
  };
  const painMeta = [
    { key: 'mild', label: '轻微', color: COLOR.painMild },
    { key: 'moderate', label: '中度', color: COLOR.painModerate },
    { key: 'severe', label: '严重', color: COLOR.painSevere },
  ] as const;
  const flowMeta = [
    { key: 'light', label: '少量', color: hexToRgba(COLOR.period, 0.3) },
    { key: 'medium', label: '中等', color: hexToRgba(COLOR.period, 0.6) },
    { key: 'heavy', label: '大量', color: COLOR.period },
  ] as const;
  const signalMeta: Record<string, { label: string; color: string; icon: string }> = {
    pain: { label: '痛经', color: COLOR.painModerate, icon: 'i-lucide-zap' },
    heavyFlow: { label: '经量偏多', color: COLOR.period, icon: 'i-lucide-droplets' },
    moodSwing: { label: '情绪波动', color: COLOR.moodAnxious, icon: 'i-lucide-cloud-lightning' },
  };

  /* 健康洞察：从现有统计派生个性化解读文案（最多 3 条，按信息量优先） */
  const insights = useMemo(() => {
    const list: { icon: string; color: string; text: string }[] = [];
    if (regularity) {
      list.push({
        icon: regularity.label === '规律' ? 'i-lucide-heart-pulse' : 'i-lucide-activity',
        color: regularity.color,
        text: `你的周期${regularity.label}（波动约 ±${regularity.stdDev.toFixed(1)} 天），${regularity.desc}`,
      });
    }
    if (symptomStats.painDays > 0 && symptomStats.painRate >= 50) {
      list.push({
        icon: 'i-lucide-zap',
        color: COLOR.painModerate,
        text: `近 3 个月有 ${symptomStats.painDays} 天记录了痛经（${symptomStats.painRate}%），经期前后注意保暖休息；若疼痛加重建议咨询医生`,
      });
    }
    if (symptomStats.moodList.length > 1) {
      const top = symptomStats.moodList[0];
      const label = moodMeta[top.key]?.label ?? top.key;
      list.push({
        icon: moodMeta[top.key]?.icon ?? 'i-lucide-smile',
        color: moodMeta[top.key]?.color ?? COLOR.primary,
        text: `情绪以「${label}」为主（${top.count} 天），经期情绪波动是正常生理现象，规律作息有助平稳`,
      });
    }
    if (symptomStats.flowCounts.heavy >= 3) {
      list.push({
        icon: 'i-lucide-droplets',
        color: COLOR.period,
        text: `有 ${symptomStats.flowCounts.heavy} 天记录了偏大经量，注意补铁与休息；若持续偏多建议体检`,
      });
    }
    if (list.length === 0 && cycles.length >= 2) {
      list.push({
        icon: 'i-lucide-sparkles',
        color: COLOR.primary,
        text: '记录仍在积累中，多记录几天身体信号，就能看到更完整的洞察分析',
      });
    }
    return list.slice(0, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycles, symptomStats, regularity]);

  if (!authLoaded || !cyclesLoaded) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  const hasAnyData = cycles.length > 0 || symptoms.length > 0;
  const trendMax = cycleLengths.length > 0 ? Math.max(...cycleLengths) : 0;
  const trendMin = cycleLengths.length > 0 ? Math.min(...cycleLengths) : 0;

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
        {/* 加载失败横幅：可重试，不再静默 */}
        {(cyclesError || symptomsError) && (
          <View className="card-soft p-5 flex flex-col items-center">
            <View
              className="i-lucide-cloud-off mb-2"
              style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
            />
            <Text className="text-sm mb-1" style={{ color: COLOR.foreground }}>
              数据加载失败
            </Text>
            <Text className="text-xs mb-4 text-center" style={{ color: COLOR.mutedForeground }}>
              {cyclesError || symptomsError}
            </Text>
            <View
              className="px-6 py-2 rounded-full btn-press"
              style={{ background: GRADIENT_BUTTON }}
              onClick={handleRetry}
            >
              <Text className="text-sm" style={{ color: COLOR.white }}>
                重试
              </Text>
            </View>
          </View>
        )}

        {!hasAnyData ? (
          /* 页面级空态：无任何周期与症状记录时引导去记录 */
          <View className="card-soft flex flex-col items-center py-8 px-5">
            <Image
              src={ILLUSTRATION.emptySprout}
              style={{ width: '96px', height: '96px', opacity: 0.9 }}
              mode="aspectFit"
            />
            <Text className="text-base font-bold mt-3" style={{ color: COLOR.foreground }}>
              记录一次经期，解锁健康分析
            </Text>
            <Text className="text-xs text-center mt-2" style={{ color: COLOR.mutedForeground }}>
              连续记录几周，就能看到周期规律、经期分布和症状趋势
            </Text>
            <View
              className="w-full py-3 rounded-2xl flex items-center justify-center gap-1 mt-5 btn-press"
              style={{ background: GRADIENT_BUTTON }}
              onClick={() => Taro.switchTab({ url: '/pages/record/index' })}
            >
              <View
                className="i-lucide-notebook-pen"
                style={{ width: '14px', height: '14px', color: COLOR.white }}
              />
              <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
                去记录
              </Text>
            </View>
            <View
              className="w-full py-3 rounded-2xl flex items-center justify-center gap-1 mt-3 btn-press"
              style={{ backgroundColor: hexToRgba(COLOR.primary, 0.1) }}
              onClick={handleLoadSample}
            >
              <View
                className="i-lucide-sparkles"
                style={{ width: '14px', height: '14px', color: COLOR.primary }}
              />
              <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                先载入示例数据看看效果
              </Text>
            </View>
          </View>
        ) : (
          <>
            {/* 周期统计 */}
            <View className="card-soft p-5">
              <View className="flex gap-4">
                <View className="flex-1 text-center">
                  <Text className="text-2xl font-bold block" style={{ color: COLOR.primary }}>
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
                  <Text className="text-2xl font-bold block" style={{ color: COLOR.primary }}>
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
                  <Text className="text-2xl font-bold block" style={{ color: COLOR.primary }}>
                    {cycles.length}
                  </Text>
                  <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
                    总记录数
                  </Text>
                </View>
              </View>
            </View>

            {/* 健康洞察 */}
            {insights.length > 0 && (
              <View className="card-soft p-5">
                <View className="flex items-center gap-2 mb-3">
                  <View
                    className="i-lucide-lightbulb"
                    style={{ width: '16px', height: '16px', color: COLOR.primary }}
                  />
                  <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                    健康洞察
                  </Text>
                  <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                    根据你的记录自动生成
                  </Text>
                </View>
                <View className="space-y-3">
                  {insights.map((item, idx) => (
                    <View
                      key={idx}
                      className="flex items-start gap-2 rounded-xl p-3"
                      style={{ backgroundColor: hexToRgba(item.color, 0.08) }}
                    >
                      <View
                        className={item.icon}
                        style={{ width: '15px', height: '15px', color: item.color, marginTop: '2px', flexShrink: 0 }}
                      />
                      <Text className="text-xs flex-1" style={{ color: COLOR.foreground }}>
                        {item.text}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* 规律性 */}
            {regularity ? (
              <View className="card-soft p-5">
                <View className="flex items-center justify-between mb-3">
                  <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                    周期规律性
                  </Text>
                  <Text className="text-sm font-bold" style={{ color: regularity.color }}>
                    ±{regularity.stdDev.toFixed(1)} 天
                  </Text>
                </View>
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

            {/* 周期长度趋势：≥3 周期折线图，1–2 周期降级柱状图 */}
            {cycleLengths.length > 0 && (
              <View className="card-soft p-5">
                <Text className="text-base font-bold block" style={{ color: COLOR.foreground }}>
                  周期长度趋势
                </Text>
                <Text className="text-xs block mt-1 mb-4" style={{ color: COLOR.mutedForeground }}>
                  {cycleLengths.length >= 3
                    ? `最近 ${cycleLengths.length} 个周期长度走势`
                    : '记录 3 个周期后解锁趋势折线'}
                </Text>
                {cycleLengths.length >= 3 && cycleTrendLabels.length === cycleLengths.length ? (
                  <View>
                    <CycleTrendLine
                      values={cycleLengths}
                      labels={cycleTrendLabels}
                      lineColor={COLOR.primary}
                      highlightColor={COLOR.primaryDeep}
                    />
                    {cycleRange !== null && (
                      <View className="flex justify-center gap-4 mt-4">
                        <View className="text-center">
                          <Text className="text-sm font-bold block" style={{ color: COLOR.primary }}>
                            {cycleRange}
                          </Text>
                          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                            波动范围(天)
                          </Text>
                        </View>
                        <View
                          className="self-center"
                          style={{ width: '1px', height: '24px', backgroundColor: COLOR.border }}
                        />
                        <View className="text-center">
                          <Text className="text-sm font-bold block" style={{ color: COLOR.primary }}>
                            {trendMax}
                          </Text>
                          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                            最长(天)
                          </Text>
                        </View>
                        <View
                          className="self-center"
                          style={{ width: '1px', height: '24px', backgroundColor: COLOR.border }}
                        />
                        <View className="text-center">
                          <Text className="text-sm font-bold block" style={{ color: COLOR.primary }}>
                            {trendMin}
                          </Text>
                          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                            最短(天)
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                ) : (
                  <View className="flex items-end gap-2" style={{ height: '100px' }}>
                    {cycleLengths.map((len, idx) => {
                      const range = trendMax - trendMin || 1;
                      const height = 30 + ((len - trendMin) / range) * 60;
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
                )}
              </View>
            )}

            {/* 基础体温曲线：≥2 次记录出折线与解读，1 次给引导 */}
            {tempSeries.length >= 2 && (
              <View className="card-soft p-5">
                <Text className="text-base font-bold block" style={{ color: COLOR.foreground }}>
                  基础体温曲线
                </Text>
                <Text className="text-xs block mt-1 mb-4" style={{ color: COLOR.mutedForeground }}>
                  最近 {tempSeries.length} 次清晨体温走势
                </Text>
                <CycleTrendLine
                  values={tempSeries.map((p) => p.value)}
                  labels={tempSeries.map((p) => p.label)}
                  lineColor="#E8A45C"
                />
                {tempInsight && (
                  <View
                    className="flex items-start gap-2 rounded-xl p-3 mt-4"
                    style={{ backgroundColor: hexToRgba(tempInsight.color, 0.08) }}
                  >
                    <View
                      className={tempInsight.icon}
                      style={{ width: '15px', height: '15px', color: tempInsight.color, marginTop: '2px', flexShrink: 0 }}
                    />
                    <Text className="text-xs flex-1" style={{ color: COLOR.foreground }}>
                      {tempInsight.text}
                    </Text>
                  </View>
                )}
              </View>
            )}
            {tempSeries.length === 1 && (
              <View className="card-soft p-5 flex flex-col items-center">
                <View
                  className="i-lucide-thermometer mb-2"
                  style={{ width: '28px', height: '28px', color: COLOR.mutedForeground }}
                />
                <Text className="text-sm text-center" style={{ color: COLOR.mutedForeground }}>
                  再记录一次体温，即可看到体温变化曲线与排卵期解读
                </Text>
              </View>
            )}

            {/* 经期天数分布 */}
            {periodBucketsTotal > 0 && (
              <View className="card-soft p-5">
                <View className="flex items-center justify-between">
                  <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                    经期天数分布
                  </Text>
                  {periodLengthRange && (
                    <Text className="text-xs font-bold" style={{ color: COLOR.period }}>
                      波动 {periodLengthRange}
                    </Text>
                  )}
                </View>
                <Text className="text-xs block mt-1 mb-4" style={{ color: COLOR.mutedForeground }}>
                  共 {periodBucketsTotal} 个完整周期
                </Text>
                <View className="flex items-end gap-3">
                  {periodBuckets.map((b) => {
                    const max = Math.max(...periodBuckets.map((x) => x.count));
                    const barHeight = b.count > 0 ? 30 + Math.round((b.count / max) * 40) : 6;
                    return (
                      <View key={b.key} className="flex-1 flex flex-col items-center gap-1">
                        <Text
                          className="text-xs font-bold"
                          style={{ color: b.count > 0 ? COLOR.period : COLOR.mutedForeground }}
                        >
                          {b.count}
                        </Text>
                        <View
                          className="w-full rounded-t-lg"
                          style={{
                            height: `${barHeight}px`,
                            backgroundColor: b.count > 0 ? hexToRgba(COLOR.period, 0.55) : COLOR.border,
                            minHeight: '6px',
                          }}
                        />
                        <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                          {b.label}
                        </Text>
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
                <View className="space-y-4">
                  {/* 痛经频率 + 分级 */}
                  <View>
                    <View className="flex items-center justify-between mb-2">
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
                    {symptomStats.painDays > 0 ? (
                      <View className="flex gap-2 mt-3 flex-wrap">
                        {painMeta.map((p) => (
                          <View
                            key={p.key}
                            className="rounded-full flex items-center"
                            style={{ backgroundColor: hexToRgba(p.color, 0.12), padding: '4px 10px' }}
                          >
                            <Text className="text-xs font-bold" style={{ color: p.color }}>
                              {p.label} × {symptomStats.painCounts[p.key]}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text className="text-xs mt-3 block" style={{ color: COLOR.mutedForeground }}>
                        这段时间没有痛经记录，继续保持
                      </Text>
                    )}
                  </View>

                  {/* 身体信号频次 */}
                  {signalList.length > 0 && (
                    <View>
                      <Text className="text-sm block mb-3" style={{ color: COLOR.foreground }}>
                        身体信号频次
                      </Text>
                      <View className="space-y-2">
                        {signalList.map((s) => {
                          const meta = signalMeta[s.key];
                          const maxCount = signalList[0].count;
                          const pct = Math.round((s.count / maxCount) * 100);
                          return (
                            <View key={s.key} className="flex items-center gap-2">
                              <View
                                className={meta?.icon ?? 'i-lucide-activity'}
                                style={{ width: '14px', height: '14px', color: meta?.color ?? COLOR.primary }}
                              />
                              <Text
                                className="text-sm"
                                style={{ width: '62px', color: COLOR.foreground, flexShrink: 0 }}
                              >
                                {meta?.label ?? s.key}
                              </Text>
                              <View
                                className="flex-1 h-2 rounded-full overflow-hidden"
                                style={{ backgroundColor: COLOR.primarySoft }}
                              >
                                <View
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: meta?.color ?? COLOR.primary,
                                  }}
                                />
                              </View>
                              <Text
                                className="text-xs"
                                style={{ width: '24px', textAlign: 'right', color: COLOR.mutedForeground }}
                              >
                                ×{s.count}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* 经量分布 */}
                  {symptomStats.flowTotal > 0 && (
                    <View>
                      <View className="flex items-center justify-between mb-2">
                        <Text className="text-sm" style={{ color: COLOR.foreground }}>
                          经量分布
                        </Text>
                        <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                          {symptomStats.flowTotal} 天有记录
                        </Text>
                      </View>
                      <View className="h-3 rounded-full overflow-hidden flex">
                        {flowMeta.map((f) => {
                          const n = symptomStats.flowCounts[f.key];
                          if (n === 0) return null;
                          return (
                            <View
                              key={f.key}
                              style={{ width: `${Math.round((n / symptomStats.flowTotal) * 100)}%`, backgroundColor: f.color }}
                            />
                          );
                        })}
                      </View>
                      <View className="flex gap-4 mt-3">
                        {flowMeta.map((f) => (
                          <View key={f.key} className="flex items-center gap-1">
                            <View
                              className="rounded-full"
                              style={{ width: '8px', height: '8px', backgroundColor: f.color }}
                            />
                            <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                              {f.label} {symptomStats.flowCounts[f.key]}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* 情绪占比 */}
                  {symptomStats.moodList.length > 0 && (
                    <View>
                      <Text className="text-sm block mb-3" style={{ color: COLOR.foreground }}>
                        情绪占比
                      </Text>
                      <View className="space-y-2">
                        {symptomStats.moodList.map((m) => {
                          const meta = moodMeta[m.key];
                          const pct = Math.round((m.count / symptomStats.totalRecords) * 100);
                          return (
                            <View key={m.key} className="flex items-center gap-2">
                              <View
                                className={meta?.icon ?? 'i-lucide-circle'}
                                style={{ width: '14px', height: '14px', color: meta?.color ?? COLOR.mutedForeground }}
                              />
                              <Text
                                className="text-sm"
                                style={{ width: '34px', color: meta?.label ? COLOR.foreground : COLOR.mutedForeground }}
                              >
                                {meta?.label ?? '--'}
                              </Text>
                              <View
                                className="flex-1 h-2 rounded-full overflow-hidden"
                                style={{ backgroundColor: COLOR.primarySoft }}
                              >
                                <View
                                  className="h-full rounded-full"
                                  style={{ width: `${pct}%`, backgroundColor: meta?.color ?? COLOR.primary }}
                                />
                              </View>
                              <Text
                                className="text-xs"
                                style={{ width: '24px', textAlign: 'right', color: COLOR.mutedForeground }}
                              >
                                ×{m.count}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* 记录天数 */}
                  <View className="flex items-center justify-between pt-1">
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
          </>
        )}
      </View>
    </View>
  );
}
