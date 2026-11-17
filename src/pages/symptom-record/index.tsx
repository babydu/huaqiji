import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { SymptomForm } from '@/components/SymptomForm';
import { useSymptomStore } from '@/store/symptom-store';
import { useCycleStore } from '@/store/cycle-store';
import { useSettingsStore } from '@/store/settings-store';
import { useAuthStore } from '@/store/auth-store';
import { getDayInfo, getPhaseStyle, hexToRgba, daysBetween, toDateStr } from '@/lib/cycle-utils';
import type { DailySymptom } from '@/api/symptoms';
import { useTheme } from '@/store/theme-store';

function friendlyDate(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 星期${weekdays[d.getDay()]}`;
}

/**
 * 合并记录页：症状记录 + 经期开始/结束标记统一入口。
 * - 阶段上下文条：按传入日期展示所处周期阶段（经期第 N 天 / 卵泡期 / ...）
 * - 「今天经期来了吗？」开关：仅今天且无进行中周期时出现，开启后保存时写入经期开始
 * - 「标记经期结束」：仅今天且有进行中周期时出现
 */
export default function SymptomRecordPage() {
  const { COLOR, GRADIENT_HERO, themeKey } = useTheme();
  const router = useRouter();
  // 默认日期一律用本地时区（toISOString 是 UTC，东八区凌晨会差一天）
  const date = router.params.date || toDateStr(new Date());
  const todayStr = toDateStr(new Date());
  const isToday = date === todayStr;
  const { user } = useAuthStore();
  const { getByDate, save } = useSymptomStore();
  const {
    items: cycles,
    loaded: cyclesLoaded,
    fetch: fetchCycles,
    add: addCycle,
    update: updateCycle,
    getAverageCycleLength,
  } = useCycleStore();
  const { data: settings, fetch: fetchSettings } = useSettingsStore();

  const [existing, setExisting] = useState<DailySymptom | null>(null);
  const [loading, setLoading] = useState(true);
  const [endingPeriod, setEndingPeriod] = useState(false);
  const [markPeriodStart, setMarkPeriodStart] = useState(router.params.markPeriod === '1');

  useEffect(() => {
    if (user) {
      fetchCycles();
      fetchSettings();
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getByDate(date).then((data) => {
      setExisting(data);
      setLoading(false);
    });
  }, [date, user]);

  const avgCycleLength = getAverageCycleLength();
  const avgPeriodLength = settings?.default_period_days || 5;

  /* 该日期的阶段上下文 */
  const dayInfo = getDayInfo(date, { cycles, avgCycleLength, avgPeriodLength });
  const phaseStyle = getPhaseStyle(dayInfo.phase, COLOR.mutedForeground, GRADIENT_HERO);
  const periodCycle = cycles.find((c) => c.start_date <= date && (!c.end_date || c.end_date >= date));
  const periodDay = periodCycle ? daysBetween(periodCycle.start_date, date) + 1 : null;
  const activeCycle = cycles.find((c) => !c.end_date);
  /* 仅今天、无进行中周期、且今天尚未落在任何经期区间时才允许标记开始
     （防止当天已结束的经期被重复创建周期） */
  const canMarkPeriodStart = isToday && !activeCycle && !periodCycle;
  const contextLabel = periodDay
    ? `经期第 ${periodDay} 天 · 经期中`
    : phaseStyle.label || '记录身体的小信号';
  /* unknown 阶段用主题色提亮，避免灰底太淡不易识别 */
  const contextColor = dayInfo.phase === 'unknown' ? COLOR.primary : phaseStyle.color;

  const handleSave = async (data: {
    flow_level?: string;
    pain_level?: string;
    mood?: string;
    temperature?: number;
    notes?: string;
  }) => {
    await save(date, data);
    if (markPeriodStart && canMarkPeriodStart && user) {
      await addCycle({ user_id: user.id, start_date: date });
      fetchCycles();
    }
    setTimeout(() => {
      /* 有历史栈则回来源页；无栈（如刷新/直达本页）则回主页兜底 */
      const pages = Taro.getCurrentPages();
      if (pages.length > 1) {
        Taro.navigateBack();
      } else {
        Taro.switchTab({ url: '/pages/index/index' });
      }
    }, 500);
  };

  const handleEndPeriod = async () => {
    if (!activeCycle || endingPeriod) return;
    setEndingPeriod(true);
    try {
      Taro.showLoading({ title: '保存中...', mask: true });
      await updateCycle(activeCycle.id, { end_date: todayStr });
      Taro.showToast({ title: '经期已结束', icon: 'success' });
      fetchCycles();
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      Taro.hideLoading();
      setEndingPeriod(false);
    }
  };

  if (!user) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">请先登录</Text>
      </View>
    );
  }

  if (loading || !cyclesLoaded) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className={`min-h-screen page-gradient-head pb-6 theme-${themeKey}`}>
      {/* 头部 */}
      <View className="px-5 pt-5 pb-3 flex items-end justify-between">
        <View>
          <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
            {existing ? '编辑这一天的记录' : '今日记录'}
          </Text>
          <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
            {friendlyDate(date)}
          </Text>
        </View>
        <View className="flex items-center gap-3" style={{ marginBottom: 2 }}>
          {/* 显式返回主页：不依赖左上角原生返回（无历史栈时原生返回会直接退出） */}
          <View
            className="i-lucide-house w-6 h-6 btn-press"
            style={{ color: COLOR.primary }}
            onClick={() => Taro.switchTab({ url: '/pages/index/index' })}
          />
          <View
            className="i-lucide-notebook-pen"
            style={{ width: '22px', height: '22px', color: COLOR.primary }}
          />
        </View>
      </View>

      <View className="px-4">
        {/* 阶段上下文条 */}
        <View
          className="flex items-center gap-2 px-4 py-3 rounded-2xl mb-4"
          style={{
            backgroundColor: hexToRgba(contextColor, 0.1),
            border: `1px solid ${hexToRgba(contextColor, 0.22)}`,
          }}
        >
          <View
            className={phaseStyle.icon}
            style={{ width: '16px', height: '16px', color: contextColor, flexShrink: 0 }}
          />
          <Text className="text-xs font-bold flex-shrink-0" style={{ color: contextColor }}>
            {contextLabel}
          </Text>
          <Text className="text-xs flex-1 text-right" style={{ color: COLOR.mutedForeground }}>
            {phaseStyle.tagline}
          </Text>
        </View>

        {/* 经期开始标记：仅今天且无进行中周期 */}
        {canMarkPeriodStart && (
          <View className="card-soft p-4 mb-4 flex items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-sm font-bold block" style={{ color: COLOR.foreground }}>
                今天经期来了吗？
              </Text>
              <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                开启后，保存时会把今天记录为经期第一天
              </Text>
            </View>
            <View
              className="rounded-full flex items-center btn-press flex-shrink-0"
              style={{
                width: '48px',
                height: '28px',
                padding: '2px',
                backgroundColor: markPeriodStart ? COLOR.primary : COLOR.border,
                justifyContent: markPeriodStart ? 'flex-end' : 'flex-start',
              }}
              onClick={() => setMarkPeriodStart((v) => !v)}
            >
              <View
                className="rounded-full"
                style={{ width: '24px', height: '24px', backgroundColor: COLOR.white }}
              />
            </View>
          </View>
        )}

        {/* 经期进行中：结束入口（仅今天） */}
        {isToday && activeCycle && (
          <View className="card-soft p-4 mb-4 flex items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-sm font-bold block" style={{ color: COLOR.foreground }}>
                经期进行中
              </Text>
              <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                开始于 {activeCycle.start_date} · 第 {periodDay ?? '--'} 天
              </Text>
            </View>
            <View
              className="px-4 py-2 rounded-full btn-press flex-shrink-0"
              style={{ backgroundColor: hexToRgba(COLOR.period, 0.12) }}
              onClick={handleEndPeriod}
            >
              <Text className="text-xs font-bold" style={{ color: COLOR.period }}>
                标记经期结束
              </Text>
            </View>
          </View>
        )}

        <SymptomForm
          initialData={existing || undefined}
          onSave={handleSave}
          allowEmpty={markPeriodStart && canMarkPeriodStart}
        />
      </View>
    </View>
  );
}
