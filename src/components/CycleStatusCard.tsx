import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { ProgressRing } from '@/components/ProgressRing';
import { getPhaseLabel, type CyclePhase } from '@/lib/cycle-utils';
import { useTheme } from '@/store/theme-store';

interface CycleStatusCardProps {
  phase: CyclePhase;
  daysUntilNext: number | null;
  cycleDay: number | null;
  avgCycleLength: number | null;
  /** 排卵日展示文案，如「11月20日」 */
  ovulationLabel?: string | null;
}

export function CycleStatusCard({
  phase,
  daysUntilNext,
  cycleDay,
  avgCycleLength,
  ovulationLabel,
}: CycleStatusCardProps) {
  const { GRADIENT_HERO, SHADOW_FLOAT, PHASE_META, COLOR } = useTheme();
  const meta = PHASE_META[phase] || PHASE_META.unknown;
  const label = getPhaseLabel(phase);
  const hasData = cycleDay !== null || daysUntilNext !== null;
  const progress =
    cycleDay && avgCycleLength ? Math.min(cycleDay / avgCycleLength, 1) : 0.04;

  const nextLabel =
    daysUntilNext === null
      ? '待预测'
      : daysUntilNext <= 0
        ? '就是今天'
        : `${daysUntilNext} 天`;

  return (
    <View
      className="rounded-3xl px-6 pt-5 pb-6"
      style={{ background: GRADIENT_HERO, boxShadow: SHADOW_FLOAT }}
    >
      {/* 顶部：阶段徽章 */}
      <View className="flex items-center justify-between mb-5">
        <View
          className="flex items-center gap-1 px-3 py-1 rounded-full"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
        >
          <View
            className={meta.icon}
            style={{ width: '14px', height: '14px', color: COLOR.white }}
          />
          <Text className="text-xs font-medium" style={{ color: COLOR.white }}>
            {label}
          </Text>
        </View>
        {hasData && (
          <Text className="text-xs" style={{ color: 'rgba(255, 255, 255, 0.75)' }}>
            {avgCycleLength ? `周期约 ${avgCycleLength} 天` : '持续记录更精准'}
          </Text>
        )}
      </View>

      {/* 主区：进度环 + 关键数据 */}
      <View className="flex items-center gap-5">
        <View className="flex-shrink-0">
          <ProgressRing
            size={128}
            thickness={10}
            progress={progress}
            trackColor="rgba(255, 255, 255, 0.28)"
            progressColor={COLOR.white}
          >
            {hasData ? (
              <View className="flex flex-col items-center">
                <Text
                  className="font-bold leading-none"
                  style={{ fontSize: '30px', color: COLOR.white }}
                >
                  {cycleDay ?? '—'}
                </Text>
                <Text
                  className="mt-1"
                  style={{ fontSize: '10px', color: 'rgba(255, 255, 255, 0.8)' }}
                >
                  周期第{cycleDay ?? '--'}天
                </Text>
              </View>
            ) : (
              <View className="flex flex-col items-center">
                <View
                  className="i-lucide-flower-2"
                  style={{ width: '30px', height: '30px', color: COLOR.white }}
                />
                <Text
                  className="mt-1"
                  style={{ fontSize: '10px', color: 'rgba(255, 255, 255, 0.8)' }}
                >
                  待记录
                </Text>
              </View>
            )}
          </ProgressRing>
        </View>

        <View className="flex-1 flex flex-col gap-3">
          <View className="flex items-center gap-2">
            <View
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
            >
              <View
                className="i-lucide-droplet"
                style={{ width: '13px', height: '13px', color: COLOR.white }}
              />
            </View>
            <Text className="text-xs flex-1" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
              距下次经期
            </Text>
            <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
              {nextLabel}
            </Text>
          </View>

          <View className="flex items-center gap-2">
            <View
              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
            >
              <View
                className="i-lucide-sparkles"
                style={{ width: '13px', height: '13px', color: COLOR.white }}
              />
            </View>
            <Text className="text-xs flex-1" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
              排卵日
            </Text>
            <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
              {ovulationLabel || '待预测'}
            </Text>
          </View>

          {!hasData ? (
            <View
              className="flex items-center justify-center gap-1 py-2 rounded-full mt-1 btn-press"
              style={{ backgroundColor: COLOR.white }}
              onClick={() => Taro.switchTab({ url: '/pages/record/index' })}
            >
              <View
                className="i-lucide-plus"
                style={{ width: '14px', height: '14px', color: COLOR.primary }}
              />
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                记录第一次经期
              </Text>
            </View>
          ) : (
            <View className="flex items-center gap-2">
              <View
                className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
              >
                <View
                  className="i-lucide-calendar-heart"
                  style={{ width: '13px', height: '13px', color: COLOR.white }}
                />
              </View>
              <Text className="text-xs flex-1" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
                经期状态
              </Text>
              <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
                {phase === 'period' ? '进行中' : '规律记录中'}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* 底部提示 */}
      {daysUntilNext !== null && daysUntilNext <= 2 && daysUntilNext >= 0 && (
        <View
          className="mt-4 py-2 rounded-xl text-center"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.18)' }}
        >
          <Text className="text-xs" style={{ color: COLOR.white }}>
            经期将至，记得准备好卫生用品，注意保暖休息
          </Text>
        </View>
      )}
    </View>
  );
}
