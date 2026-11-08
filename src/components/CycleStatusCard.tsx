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
    case 'period': return '#E85D5D';
    case 'follicular': return '#A8D5BA';
    case 'ovulation': return '#7EB8DA';
    case 'luteal': return '#F5C26B';
    case 'safe': return '#A8D5BA';
    default: return '#E8726E';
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

  return (
    <View className="bg-card rounded-xl p-5 border border-border">
      <View className="flex items-center justify-between">
        <View className="flex-1">
          <View className="flex items-center gap-2 mb-2">
            <View className={icon} style={{ width: '20px', height: '20px', color }} />
            <Text className="text-lg font-bold text-foreground">{label}</Text>
          </View>
          {daysUntilNext !== null && daysUntilNext > 0 ? (
            <Text className="text-sm text-muted-foreground">
              距离下次经期还有 <Text className="text-primary font-bold">{daysUntilNext}</Text> 天
            </Text>
          ) : daysUntilNext !== null && daysUntilNext <= 0 ? (
            <Text className="text-sm text-primary font-medium">经期即将到来，注意保暖</Text>
          ) : (
            <Text className="text-sm text-muted-foreground">记录更多经期数据以获取预测</Text>
          )}
          {cycleDay && (
            <Text className="text-xs text-muted-foreground mt-1">
              周期第 {cycleDay} 天
            </Text>
          )}
        </View>

        {/* Progress ring */}
        <View className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
          <View className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: `${color}25` }}>
            <Text className="text-sm font-bold" style={{ color }}>
              {cycleDay || '--'}
            </Text>
          </View>
        </View>
      </View>

      {/* Progress bar */}
      {progress > 0 && (
        <View className="mt-4 h-2 rounded-full bg-muted overflow-hidden">
          <View className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: color }} />
        </View>
      )}
    </View>
  );
}
