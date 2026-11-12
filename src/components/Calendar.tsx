import { useState, useMemo } from 'react';
import { View, Text } from '@tarojs/components';
import { getDayInfo, hexToRgba } from '@/lib/cycle-utils';
import type { Cycle } from '@/api/cycles';
import { useTheme } from '@/store/theme-store';

interface CalendarProps {
  cycles: Cycle[];
  avgCycleLength: number | null;
  avgPeriodLength: number;
  onDayTap?: (date: string) => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: { date: string; day: number; isCurrentMonth: boolean }[] = [];
  for (let i = 0; i < firstDay; i++) {
    days.push({ date: '', day: 0, isCurrentMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    days.push({ date: dateStr, day: d, isCurrentMonth: true });
  }
  return days;
}

export function Calendar({ cycles, avgCycleLength, avgPeriodLength, onDayTap }: CalendarProps) {
  const { COLOR, SHADOW_SOFT } = useTheme();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const days = useMemo(() => getMonthDays(year, month), [year, month]);

  const dayInfos = useMemo(() => {
    return days.map((d) => {
      if (!d.isCurrentMonth) return { ...d, info: null };
      const info = getDayInfo(d.date, { cycles, avgCycleLength, avgPeriodLength });
      return { ...d, info };
    });
  }, [days, cycles, avgCycleLength, avgPeriodLength]);

  const prevMonth = () => {
    if (month === 0) {
      setYear(year - 1);
      setMonth(11);
    } else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) {
      setYear(year + 1);
      setMonth(0);
    } else setMonth(month + 1);
  };

  const monthLabel = `${year}年${month + 1}月`;

  /** 计算某天的单元格样式（今日 > 经期 > 预测 > 排卵 > 易孕点 > 安全期） */
  const getDayStyle = (date: string, info: ReturnType<typeof getDayInfo> | null) => {
    const isToday = date === todayStr;
    if (isToday) {
      return {
        circleStyle: {
          backgroundColor: COLOR.primary,
          boxShadow: SHADOW_SOFT,
        } as Record<string, string>,
        textStyle: { color: COLOR.white, fontWeight: 'bold' } as Record<string, string>,
        dotColor: 'rgba(255, 255, 255, 0.9)',
        dashed: false,
      };
    }
    if (info?.isPeriod) {
      return {
        circleStyle: { backgroundColor: COLOR.period } as Record<string, string>,
        textStyle: { color: COLOR.white, fontWeight: 'bold' } as Record<string, string>,
        dotColor: '',
        dashed: false,
      };
    }
    if (info?.isPredictedPeriod) {
      return {
        circleStyle: { backgroundColor: COLOR.white } as Record<string, string>,
        textStyle: { color: COLOR.primary, fontWeight: 'bold' } as Record<string, string>,
        dotColor: '',
        dashed: true,
      };
    }
    if (info?.isOvulation) {
      return {
        circleStyle: { backgroundColor: COLOR.ovulation } as Record<string, string>,
        textStyle: { color: COLOR.white, fontWeight: 'bold' } as Record<string, string>,
        dotColor: '',
        dashed: false,
      };
    }
    if (info?.isFertile) {
      return {
        circleStyle: { backgroundColor: 'transparent' } as Record<string, string>,
        textStyle: { color: COLOR.foreground } as Record<string, string>,
        dotColor: COLOR.fertile,
        dashed: false,
      };
    }
    if (info?.isSafe) {
      return {
        circleStyle: { backgroundColor: hexToRgba(COLOR.safe, 0.16) } as Record<string, string>,
        textStyle: { color: COLOR.foreground } as Record<string, string>,
        dotColor: '',
        dashed: false,
      };
    }
    return {
      circleStyle: { backgroundColor: 'transparent' } as Record<string, string>,
      textStyle: { color: COLOR.foreground } as Record<string, string>,
      dotColor: '',
      dashed: false,
    };
  };

  return (
    <View className="card-soft px-4 pt-4 pb-3">
      {/* 头部 */}
      <View className="flex items-center justify-between mb-3">
        <View
          className="w-9 h-9 rounded-full flex items-center justify-center btn-press"
          style={{ backgroundColor: COLOR.primarySoft }}
          onClick={prevMonth}
        >
          <View
            className="i-lucide-chevron-left"
            style={{ width: '18px', height: '18px', color: COLOR.primary }}
          />
        </View>
        <Text className="font-bold text-base" style={{ color: COLOR.foreground }}>
          {monthLabel}
        </Text>
        <View
          className="w-9 h-9 rounded-full flex items-center justify-center btn-press"
          style={{ backgroundColor: COLOR.primarySoft }}
          onClick={nextMonth}
        >
          <View
            className="i-lucide-chevron-right"
            style={{ width: '18px', height: '18px', color: COLOR.primary }}
          />
        </View>
      </View>

      {/* 星期头 */}
      <View className="flex mb-1">
        {WEEKDAYS.map((w) => (
          <View key={w} className="flex-1 text-center">
            <Text className="text-xs font-medium" style={{ color: COLOR.mutedForeground }}>
              {w}
            </Text>
          </View>
        ))}
      </View>

      {/* 日期网格 */}
      <View className="flex flex-wrap">
        {dayInfos.map((d, idx) => {
          const style = d.isCurrentMonth && d.date ? getDayStyle(d.date, d.info) : null;
          const isToday = d.date === todayStr;
          return (
            <View
              key={idx}
              className="flex-1 flex items-center justify-center"
              style={{ height: '46px' }}
              onClick={() => d.isCurrentMonth && onDayTap?.(d.date)}
            >
              {d.isCurrentMonth && style ? (
                <View className="flex flex-col items-center justify-center">
                  <View
                    className="w-9 h-9 rounded-full flex items-center justify-center"
                    style={{
                      ...style.circleStyle,
                      border: style.dashed ? `2px dashed ${COLOR.predict}` : '2px solid transparent',
                    }}
                  >
                    <Text className="text-sm" style={style.textStyle}>
                      {d.day}
                    </Text>
                  </View>
                  <View
                    className="rounded-full mt-1"
                    style={{
                      width: '4px',
                      height: '4px',
                      backgroundColor: style.dotColor || 'transparent',
                    }}
                  />
                </View>
              ) : (
                <View className="w-9 h-9" />
              )}
            </View>
          );
        })}
      </View>

      {/* 图例 */}
      <View
        className="flex items-center justify-center gap-2 mt-2 pt-3"
        style={{ borderTop: `1px solid ${COLOR.border}` }}
      >
        <View className="flex items-center gap-1">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: COLOR.period }} />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>经期</Text>
        </View>
        <View className="flex items-center gap-1">
          <View
            className="w-2 h-2 rounded-full"
            style={{ border: `1.5px dashed ${COLOR.predict}`, boxSizing: 'border-box' }}
          />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>预测</Text>
        </View>
        <View className="flex items-center gap-1">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: COLOR.ovulation }} />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>排卵</Text>
        </View>
        <View className="flex items-center gap-1">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: COLOR.fertile }} />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>易孕</Text>
        </View>
        <View className="flex items-center gap-1">
          <View
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: hexToRgba(COLOR.safe, 0.4) }}
          />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>安全</Text>
        </View>
        <View className="flex items-center gap-1">
          <View className="w-2 h-2 rounded-full" style={{ backgroundColor: COLOR.primary }} />
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>今日</Text>
        </View>
      </View>
    </View>
  );
}
