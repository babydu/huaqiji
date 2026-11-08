import { useState, useMemo } from 'react';
import { View, Text } from '@tarojs/components';
import { getDayInfo, type CyclePhase } from '@/lib/cycle-utils';
import type { Cycle } from '@/api/cycles';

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

function getPhaseBg(phase: CyclePhase, isPeriod: boolean, isPredicted: boolean, isOvulation: boolean, isFertile: boolean, isSafe: boolean): string {
  if (isPeriod) return 'bg-period';
  if (isPredicted) return 'bg-predict';
  if (isOvulation) return 'bg-ovulation';
  if (isFertile) return 'bg-fertile';
  if (isSafe) return 'bg-safe';
  return '';
}

export function Calendar({ cycles, avgCycleLength, avgPeriodLength, onDayTap }: CalendarProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const days = useMemo(() => getMonthDays(year, month), [year, month]);

  const dayInfos = useMemo(() => {
    return days.map(d => {
      if (!d.isCurrentMonth) return { ...d, info: null };
      const info = getDayInfo(d.date, { cycles, avgCycleLength, avgPeriodLength });
      return { ...d, info };
    });
  }, [days, cycles, avgCycleLength, avgPeriodLength]);

  const prevMonth = () => {
    if (month === 0) { setYear(year - 1); setMonth(11); }
    else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setYear(year + 1); setMonth(0); }
    else setMonth(month + 1);
  };

  const monthLabel = `${year}年${month + 1}月`;

  return (
    <View className="bg-card rounded-xl p-4 border border-border">
      {/* Header */}
      <View className="flex items-center justify-between mb-4">
        <View className="px-3 py-1 rounded-lg" onClick={prevMonth}>
          <View className="i-lucide-chevron-left w-5 h-5 text-muted-foreground" />
        </View>
        <Text className="text-foreground font-medium text-base">{monthLabel}</Text>
        <View className="px-3 py-1 rounded-lg" onClick={nextMonth}>
          <View className="i-lucide-chevron-right w-5 h-5 text-muted-foreground" />
        </View>
      </View>

      {/* Weekday headers */}
      <View className="flex mb-2">
        {WEEKDAYS.map(w => (
          <View key={w} className="flex-1 text-center">
            <Text className="text-xs text-muted-foreground">{w}</Text>
          </View>
        ))}
      </View>

      {/* Days grid */}
      <View className="flex flex-wrap">
        {dayInfos.map((d, idx) => {
          const isToday = d.date === todayStr;
          const bgClass = d.info ? getPhaseBg(d.info.phase, d.info.isPeriod, d.info.isPredictedPeriod, d.info.isOvulation, d.info.isFertile, d.info.isSafe) : '';
          return (
            <View
              key={idx}
              className="flex-1 flex items-center justify-center"
              style={{ height: '40px' }}
              onClick={() => d.isCurrentMonth && onDayTap?.(d.date)}
            >
              {d.isCurrentMonth ? (
                <View
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${bgClass} ${isToday ? 'ring-2 ring-primary' : ''}`}
                  style={bgClass ? {} : {}}
                >
                  <Text className={`text-xs ${isToday ? 'text-primary font-bold' : 'text-foreground'}`}>
                    {d.day}
                  </Text>
                </View>
              ) : (
                <View className="w-8 h-8" />
              )}
            </View>
          );
        })}
      </View>

      {/* Legend */}
      <View className="flex items-center justify-center gap-4 mt-4 pt-3 border-t border-border">
        <View className="flex items-center gap-1">
          <View className="w-3 h-3 rounded-full bg-period" />
          <Text className="text-xs text-muted-foreground">经期</Text>
        </View>
        <View className="flex items-center gap-1">
          <View className="w-3 h-3 rounded-full bg-predict" />
          <Text className="text-xs text-muted-foreground">预测经期</Text>
        </View>
        <View className="flex items-center gap-1">
          <View className="w-3 h-3 rounded-full bg-ovulation" />
          <Text className="text-xs text-muted-foreground">排卵日</Text>
        </View>
        <View className="flex items-center gap-1">
          <View className="w-3 h-3 rounded-full bg-safe" />
          <Text className="text-xs text-muted-foreground">安全期</Text>
        </View>
      </View>
    </View>
  );
}
