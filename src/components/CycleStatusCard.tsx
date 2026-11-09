import { View, Text } from '@tarojs/components';
import { getPhaseLabel, type CyclePhase } from '@/lib/cycle-utils';

interface CycleStatusCardProps {
  phase: CyclePhase;
  daysUntilNext: number | null;
  cycleDay: number | null;
  avgCycleLength: number | null;
}

function getPhaseColor(phase: CyclePhase): string {
  switch (phase) {
    case 'period': return '#F06B6B';
    case 'follicular': return '#8DD4A8';
    case 'ovulation': return '#6BB5D9';
    case 'luteal': return '#F5C842';
    case 'safe': return '#8DD4A8';
    default: return '#F06B6B';
  }
}

function getPhaseIcon(phase: CyclePhase): string {
  switch (phase) {
    case 'period': return 'i-lucide-droplets';
    case 'follicular': return 'i-lucide-sprout';
    case 'ovulation': return 'i-lucide-egg';
    case 'luteal': return 'i-lucide-cloud';
    case 'safe': return 'i-lucide-shield';
    default: return 'i-lucide-circle';
  }
}

export function CycleStatusCard({ phase, daysUntilNext, cycleDay, avgCycleLength }: CycleStatusCardProps) {
  const color = getPhaseColor(phase);
  const icon = getPhaseIcon(phase);
  const label = getPhaseLabel(phase);
  const progress = cycleDay && avgCycleLength ? Math.min((cycleDay / avgCycleLength) * 100, 100) : 0;
  const hasData = daysUntilNext !== null || cycleDay !== null;

  return (
    <View
      className="rounded-2xl p-5"
      style={{
        background: hasData
          ? `linear-gradient(135deg, ${color}12 0%, ${color}08 100%)`
          : 'linear-gradient(135deg, #FFF5F2 0%, #FFE8E4 100%)',
        border: `1px solid ${color}30`,
      }}
    >
      <View className="flex items-center justify-between">
        <View className="flex-1">
          <View className="flex items-center gap-2 mb-2">
            <View
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${color}20` }}
            >
              <View className={icon} style={{ width: '18px', height: '18px', color }} />
            </View>
            <Text className="text-lg font-bold text-foreground">{label}</Text>
          </View>
          {daysUntilNext !== null && daysUntilNext > 0 ? (
            <View className="flex items-baseline gap-1">
              <Text className="text-sm text-muted-foreground">距离下次经期还有</Text>
              <Text className="text-2xl font-bold" style={{ color }}>{daysUntilNext}</Text>
              <Text className="text-sm text-muted-foreground">天</Text>
            </View>
          ) : daysUntilNext !== null && daysUntilNext <= 0 ? (
            <Text className="text-sm font-medium" style={{ color }}>经期即将到来，注意保暖</Text>
          ) : (
            <View>
              <Text className="text-sm text-muted-foreground">记录更多经期数据以获取预测</Text>
              <View className="mt-2 flex items-center gap-1">
                <View className="i-lucide-flower-2 w-4 h-4" style={{ color: '#F06B6B' }} />
                <Text className="text-xs" style={{ color: '#F06B6B' }}>开始记录你的第一个周期吧</Text>
              </View>
            </View>
          )}
          {cycleDay && (
            <Text className="text-xs text-muted-foreground mt-1">
              周期第 {cycleDay} 天
            </Text>
          )}
        </View>

        {/* Progress ring */}
        <View
          className="w-20 h-20 rounded-full flex items-center justify-center"
          style={{ backgroundColor: `${color}15` }}
        >
          <View
            className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{ backgroundColor: `${color}30` }}
          >
            <Text className="text-base font-bold" style={{ color }}>
              {cycleDay || '—'}
            </Text>
          </View>
        </View>
      </View>

      {/* Progress bar */}
      {progress > 0 && (
        <View className="mt-4 h-2 rounded-full overflow-hidden" style={{ backgroundColor: `${color}20` }}>
          <View className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: color }} />
        </View>
      )}
    </View>
  );
}
