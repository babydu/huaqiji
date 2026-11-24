import { useEffect, useMemo } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useSettingsStore } from '@/store/settings-store';
import { useAuthStore } from '@/store/auth-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';
import { getDayInfo, getPhaseStyle, hexToRgba, daysBetween, toDateStr } from '@/lib/cycle-utils';
import { useTheme } from '@/store/theme-store';
import { QuickRecordChips } from '@/components/QuickRecordChips';
import type { DailySymptom } from '@/api/symptoms';

export default function RecordPage() {
  const { GRADIENT_BUTTON, SHADOW_SOFT, COLOR, GRADIENT_HERO, themeKey } = useTheme();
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
    error: cyclesError,
    fetch: fetchCycles,
    update: updateCycle,
    getLatestCycle,
    getAverageCycleLength,
  } = useCycleStore();
  const { data: settings, fetch: fetchSettings } = useSettingsStore();
  const { items: recentSymptoms, fetchRecent } = useSymptomStore();

  useEffect(() => {
    if (authLoaded && !user) {
      if (IS_DEV) {
        fetchCycles();
        fetchRecent(7);
        fetchSettings();
        return;
      }
      redirectToLogin('/pages/record/index');
      return;
    }
    if (user) {
      fetchCycles();
      fetchRecent(7);
      fetchSettings();
    }
  }, [authLoaded, user]);

  const latestCycle = getLatestCycle();

  const todayStr = toDateStr(new Date());

  /* 今日记录卡展示态：统一用「今天是否落在某经期区间」判定（与日历/徽章同一事实源），
     当天标记结束的经期不再退化为「开始经期并记录」（防重复创建周期） */
  const activePeriodCycle = useMemo(
    () =>
      cycles.find((x) => x.start_date <= todayStr && (!x.end_date || x.end_date >= todayStr)) ??
      null,
    [cycles, todayStr],
  );
  const isInPeriod = activePeriodCycle !== null;
  const periodStart = activePeriodCycle ? activePeriodCycle.start_date : null;
  const periodDays = activePeriodCycle ? daysBetween(activePeriodCycle.start_date, todayStr) + 1 : 0;
  /* 「经期结束」仅在进行中周期存在（end_date 为空）时可点；当天已标记结束的经期不再提供结束入口，防重复创建 */
  const canEndPeriod = latestCycle !== null && !latestCycle.end_date;

  const handlePeriodToggle = async () => {
    if (!user) {
      redirectToLogin('/pages/record/index');
      return;
    }
    if (!latestCycle || latestCycle.end_date) return;
    try {
      Taro.showLoading({ title: '保存中...', mask: true });
      await updateCycle(latestCycle.id, { end_date: todayStr });
      Taro.showToast({ title: '经期已结束', icon: 'success' });
      fetchCycles();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      Taro.hideLoading();
    }
  };

  const goTodayRecord = (markPeriod = false) => {
    Taro.navigateTo({
      url: `/pages/symptom-record/index?date=${todayStr}${markPeriod ? '&markPeriod=1' : ''}`,
    });
  };

  const avgCycleLength = getAverageCycleLength();
  const avgPeriodLength = settings?.default_period_days || 5;
  const todayInfo = getDayInfo(todayStr, { cycles, avgCycleLength, avgPeriodLength });
  const phaseStyle = getPhaseStyle(todayInfo.phase, COLOR.mutedForeground, GRADIENT_HERO);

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

  const chipsNode = todayChips.length > 0 ? (
    <View className="flex gap-2 flex-wrap mb-4">
      {todayChips.map((chip) => (
        <View key={chip.key} className="rounded-full px-3 py-2" style={{ backgroundColor: chip.bg }}>
          <Text className="text-xs font-medium" style={{ color: chip.color }}>
            {chip.text}
          </Text>
        </View>
      ))}
    </View>
  ) : null;

  /* 某日期是否处于经期内及第几天（区间判定，与日历/首页一致） */
  const periodDayOf = (dateStr: string) => {
    const c = cycles.find((x) => x.start_date <= dateStr && (!x.end_date || x.end_date >= dateStr));
    return c ? daysBetween(c.start_date, dateStr) + 1 : null;
  };

  /* 今日记录卡右上角阶段徽章：今天处于经期区间一律显示「经期 · 第 N 天」，
     避免周期对象已标记结束但当天仍在经期区间时徽章退化成纯阶段名 */
  const todayPeriodDay = periodDayOf(todayStr);
  const badgeIsPeriod = todayInfo.isPeriod;
  const badgeColor = badgeIsPeriod ? COLOR.period : phaseStyle.color;
  const badgeLabel = badgeIsPeriod
    ? `经期 · 第 ${todayPeriodDay ?? 1} 天`
    : phaseStyle.label || '今日';
  const badgeIcon = badgeIsPeriod ? 'i-lucide-droplet' : phaseStyle.icon;

  /* 失败不再卡「加载中」：出错时进入主视图展示错误横幅 + 重试 */
  if (!authLoaded || (!cyclesLoaded && !cyclesError)) {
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
        {/* 加载失败横幅：可重试，不再静默 */}
        {cyclesError && (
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
                经期数据加载失败
              </Text>
              <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                {cyclesError}
              </Text>
            </View>
            <View
              className="px-3 py-1 rounded-full flex-shrink-0 btn-press"
              style={{ backgroundColor: hexToRgba(COLOR.primary, 0.12) }}
              onClick={() => {
                fetchCycles();
                fetchRecent(7);
                fetchSettings();
              }}
            >
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                重试
              </Text>
            </View>
          </View>
        )}

        {/* 今日记录卡：经期状态 + 当日症状合并 */}
        <View className="card-soft p-5">
          <View className="flex items-center justify-between mb-4">
            <View className="flex items-center gap-2">
              <View
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: isInPeriod ? hexToRgba(COLOR.period, 0.12) : COLOR.primarySoft,
                }}
              >
                <View
                  className="i-lucide-droplets"
                  style={{ width: '18px', height: '18px', color: isInPeriod ? COLOR.period : COLOR.primary }}
                />
              </View>
              <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                今日记录
              </Text>
            </View>
            <View
              className="flex items-center gap-1 px-3 py-1 rounded-full"
              style={{ backgroundColor: hexToRgba(badgeColor, 0.12) }}
            >
              <View className={badgeIcon} style={{ width: '12px', height: '12px', color: badgeColor }} />
              <Text className="text-xs font-bold" style={{ color: badgeColor }}>
                {badgeLabel}
              </Text>
            </View>
          </View>

          {isInPeriod ? (
            <View>
              <Text className="text-sm block mb-3" style={{ color: COLOR.mutedForeground }}>
                经期开始于 {periodStart}，已温柔陪伴{' '}
                <Text className="font-bold" style={{ color: COLOR.period }}>{periodDays}</Text> 天
              </Text>

              {todayChips.length > 0 ? (
                chipsNode
              ) : (
                <Text className="text-sm block mb-4" style={{ color: COLOR.mutedForeground }}>
                  今天还没有症状记录，顺手写一笔吧
                </Text>
              )}

              {/* 一键快捷记录：点一下即落库，细节进详情页再补 */}
              <QuickRecordChips
                date={todayStr}
                activeFlow={todaySymptom?.flow_level ?? null}
                activeMood={todaySymptom?.mood ?? null}
              />

              <View className="flex gap-3">
                <View
                  className="flex-1 py-3 rounded-2xl flex items-center justify-center btn-press"
                  style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
                  onClick={() => goTodayRecord(false)}
                >
                  <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
                    记录今日症状
                  </Text>
                </View>
                {canEndPeriod && (
                  <View
                    className="px-4 py-3 rounded-2xl flex items-center justify-center btn-press"
                    style={{ backgroundColor: hexToRgba(COLOR.period, 0.1) }}
                    onClick={handlePeriodToggle}
                  >
                    <Text className="text-sm font-bold" style={{ color: COLOR.period }}>
                      经期结束
                    </Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <View>
              <Text className="text-sm block mb-3" style={{ color: COLOR.mutedForeground }}>
                {latestCycle ? `上次经期：${latestCycle.start_date}` : '还没有记录过经期，从今天开始吧'}
              </Text>

              {todayChips.length > 0 && chipsNode}

              {/* 一键快捷记录（非经期只记情绪/状态，不动经期标记） */}
              <QuickRecordChips
                date={todayStr}
                activeFlow={todaySymptom?.flow_level ?? null}
                activeMood={todaySymptom?.mood ?? null}
              />

              <View
                className="w-full py-3 rounded-2xl flex items-center justify-center gap-1 btn-press"
                style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
                onClick={() => goTodayRecord(!badgeIsPeriod)}
              >
                <View
                  className={badgeIsPeriod ? 'i-lucide-notebook-pen' : 'i-lucide-play'}
                  style={{ width: '14px', height: '14px', color: COLOR.white }}
                />
                <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
                  {badgeIsPeriod ? '记录今日症状' : '开始经期并记录'}
                </Text>
              </View>
              {!badgeIsPeriod && (
                <View
                  className="flex items-center justify-center mt-3 btn-press"
                  onClick={() => goTodayRecord(false)}
                >
                  <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                    只记今日状态，不标记经期
                  </Text>
                </View>
              )}
            </View>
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
              {recentSymptoms.slice(0, 7).map((s: DailySymptom, idx) => {
                const pd = periodDayOf(s.record_date);
                return (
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
                    <View className="flex items-center gap-2">
                      <Text className="text-sm" style={{ color: COLOR.foreground }}>
                        {s.record_date}
                      </Text>
                      {pd !== null && (
                        <View
                          className="rounded-full"
                          style={{ backgroundColor: hexToRgba(COLOR.period, 0.1), padding: '2px 8px' }}
                        >
                          <Text className="text-xs" style={{ color: COLOR.period }}>
                            经期第{pd}天
                          </Text>
                        </View>
                      )}
                    </View>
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
                );
              })}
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
