import { useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useSymptomStore } from '@/store/symptom-store';
import { useTheme } from '@/store/theme-store';

const QUICK_FLOWS = [
  { value: 'light', label: '少量' },
  { value: 'medium', label: '中等' },
  { value: 'heavy', label: '大量' },
];

const QUICK_MOODS = [
  { value: 'happy', label: '开心', icon: 'i-lucide-smile' },
  { value: 'calm', label: '平静', icon: 'i-lucide-coffee' },
  { value: 'sad', label: '低落', icon: 'i-lucide-frown' },
  { value: 'anxious', label: '焦虑', icon: 'i-lucide-cloud-lightning' },
  { value: 'irritable', label: '易怒', icon: 'i-lucide-flame' },
];

interface QuickRecordChipsProps {
  /** 记录目标日期（YYYY-MM-DD，本地时区） */
  date: string;
  /** 已有点亮状态（来自当日记录），保存后由 store 更新驱动重渲染 */
  activeFlow?: string | null;
  activeMood?: string | null;
}

/**
 * 一键快捷记录：点一下即 upsert 当日记录（3 步变 1 步）。
 * 再点同一项为取消；经期未开始时点经量会先创建经期（由调用方 onNeedPeriodStart 决定）。
 */
/* 模块级保存锁：首页与记录页各挂一个实例，组件内 state 互不可见，
   并发双击会让同一天同时发两条 upsert——在入口统一串行化 */
let saveInFlight = false;

export function QuickRecordChips({ date, activeFlow, activeMood }: QuickRecordChipsProps) {
  const { COLOR } = useTheme();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const tap = async (key: string, input: { flow_level?: string; mood?: string }) => {
    if (busyKey || saveInFlight) return;
    saveInFlight = true;
    setBusyKey(key);
    try {
      // Toggle 逻辑：再点同一项为取消（flow_level 传 'none'，mood 传 null）
      const isToggle =
        (input.flow_level && activeFlow === input.flow_level) ||
        (input.mood && activeMood === input.mood);
      const actualInput = isToggle
        ? input.flow_level
          ? { flow_level: 'none' }
          : { mood: null }
        : input;
      await useSymptomStore.getState().save(date, actualInput);
      console.log('[QuickRecordChips] 快捷记录已保存', { date, ...actualInput, isToggle });
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '保存失败，请重试', icon: 'none' });
    } finally {
      // 依赖 finally 释放锁，即使 save 抛出异常被 catch 吞掉也能正确解锁
      saveInFlight = false;
      setBusyKey(null);
    }
  };

  return (
    <View className="mb-4">
      <Text className="text-xs block mb-2" style={{ color: COLOR.mutedForeground }}>
        一键记今天（点一下就好，细节随时可补）
      </Text>
      <View className="flex gap-2 flex-wrap mb-2">
        {QUICK_FLOWS.map((opt) => {
          const active = activeFlow === opt.value;
          return (
            <View
              key={`flow-${opt.value}`}
              className="px-3 py-2 rounded-full btn-press"
              style={{
                backgroundColor: active ? COLOR.primarySoft : COLOR.background,
                border: `1px solid ${active ? COLOR.primary : COLOR.border}`,
                opacity: busyKey ? 0.6 : 1,
              }}
              onClick={() => void tap(`flow-${opt.value}`, { flow_level: opt.value })}
            >
              <Text
                className="text-xs"
                style={{ color: active ? COLOR.primary : COLOR.mutedForeground, fontWeight: active ? 'bold' : 'normal' }}
              >
                经量·{opt.label}
              </Text>
            </View>
          );
        })}
      </View>
      <View className="flex gap-2 flex-wrap">
        {QUICK_MOODS.map((opt) => {
          const active = activeMood === opt.value;
          return (
            <View
              key={`mood-${opt.value}`}
              className="flex items-center gap-1 px-3 py-2 rounded-full btn-press"
              style={{
                backgroundColor: active ? '#EAF5F0' : COLOR.background,
                border: `1px solid ${active ? '#5FB899' : COLOR.border}`,
                opacity: busyKey ? 0.6 : 1,
              }}
              onClick={() => void tap(`mood-${opt.value}`, { mood: opt.value })}
            >
              <View
                className={opt.icon}
                style={{ width: '12px', height: '12px', color: active ? '#5FB899' : COLOR.mutedForeground }}
              />
              <Text
                className="text-xs"
                style={{ color: active ? '#5FB899' : COLOR.mutedForeground, fontWeight: active ? 'bold' : 'normal' }}
              >
                {opt.label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
