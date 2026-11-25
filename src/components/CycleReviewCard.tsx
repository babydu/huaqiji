import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { addDays, daysBetween, hexToRgba } from '@/lib/cycle-utils';
import { useTheme } from '@/store/theme-store';
import type { Cycle } from '@/api/cycles';

/** 只需 record_date 与 mood 两个字段，真实 DailySymptom 与派生数据均可传入 */
export interface DailySymptomLike {
  record_date: string;
  mood: string | null;
}

interface CycleReviewCardProps {
  cycle: Cycle;
  symptoms: DailySymptomLike[];
  avgCycleLength: number | null;
  /** 本周期开始日到下一周期开始日的间隔；null 表示周期尚未闭合（按当前进度叙述） */
  closedLength: number | null;
  onDismissed: () => void;
}

const MOOD_LABEL: Record<string, string> = {
  happy: '开心',
  calm: '平静',
  sad: '低落',
  anxious: '焦虑',
  irritable: '易怒',
};

/**
 * 周期回顾报告：经期结束后在首页出现的叙事卡，把散点记录变成「这个周期的收获」。
 * 关闭状态按「周期开始日」存 Storage，每个周期只打扰一次。
 */
export function CycleReviewCard({ cycle, symptoms, avgCycleLength, closedLength, onDismissed }: CycleReviewCardProps) {
  const { COLOR, GRADIENT_BUTTON, SHADOW_SOFT } = useTheme();

  // 症状范围取「本次经期开始到下次经期开始（或今天）」，与「周期回顾」语义对齐
  const rangeEnd = cycle.end_date || addDays(cycle.start_date, 4);
  const inRange = symptoms.filter((s) => s.record_date >= cycle.start_date && s.record_date <= rangeEnd);
  const recordedDays = inRange.length;

  const moodCounts = new Map<string, number>();
  for (const s of inRange) {
    if (s.mood) moodCounts.set(s.mood, (moodCounts.get(s.mood) ?? 0) + 1);
  }
  const topMood = [...moodCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  const periodDays = cycle.end_date ? daysBetween(cycle.start_date, cycle.end_date) + 1 : null;

  const lengthCompare =
    closedLength !== null && avgCycleLength
      ? closedLength === avgCycleLength
        ? '和你的平均周期一样长'
        : closedLength > avgCycleLength
          ? `比平均周期长 ${closedLength - avgCycleLength} 天`
          : `比平均周期短 ${avgCycleLength - closedLength} 天`
      : null;

  const lines: string[] = [];
  // 调用方已过滤 end_date 为空的周期，periodDays 必然非 null
  lines.push(
    closedLength !== null
      ? `这个周期共 ${closedLength} 天，经期 ${periodDays} 天，${lengthCompare ?? '继续记录看看趋势'}`
      : `经期 ${periodDays} 天结束了，周期还在进行中，继续记录看完整趋势`,
  );
  if (recordedDays > 0) {
    lines.push(`你记录了 ${recordedDays} 天的小信号${topMood ? `，${MOOD_LABEL[topMood[0]] ?? '情绪'}出现得最多` : ''}`);
  } else {
    lines.push('这个周期还没有症状记录，下次顺手点一下快捷记录吧');
  }

  const dismiss = () => {
    Taro.setStorageSync('cycle_review_dismissed', cycle.start_date);
    console.log('[CycleReviewCard] 回顾卡已关闭', { start: cycle.start_date });
    onDismissed();
  };

  return (
    <View className="card-soft p-4">
      <View className="flex items-center gap-2 mb-3">
        <View
          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ background: GRADIENT_BUTTON }}
        >
          <View className="i-lucide-notebook-text" style={{ width: '15px', height: '15px', color: COLOR.white }} />
        </View>
        <Text className="text-sm font-bold flex-1" style={{ color: COLOR.foreground }}>
          {periodDays ? '本周期回顾' : '周期进行中'}
        </Text>
        <View className="btn-press" onClick={dismiss}>
          <View className="i-lucide-x" style={{ width: '14px', height: '14px', color: COLOR.mutedForeground }} />
        </View>
      </View>
      <View className="space-y-2">
        {lines.map((line, idx) => (
          <View
            key={idx}
            className="flex items-start gap-2"
            style={{ backgroundColor: idx === 0 ? hexToRgba(COLOR.primary, 0.06) : 'transparent', padding: idx === 0 ? '8px 10px' : '0 10px', borderRadius: '10px' }}
          >
            <View
              className="i-lucide-sprout flex-shrink-0 mt-1"
              style={{ width: '12px', height: '12px', color: COLOR.primary }}
            />
            <Text className="text-xs flex-1" style={{ color: COLOR.foreground }}>
              {line}
            </Text>
          </View>
        ))}
      </View>
      <View
        className="flex items-center justify-center mt-3 btn-press"
        onClick={() => Taro.navigateTo({ url: '/pages/health-analysis/index' })}
      >
        <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
          看完整分析 →
        </Text>
      </View>
    </View>
  );
}
