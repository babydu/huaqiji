import { useState } from 'react';
import { View, Text, Input, Textarea } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { hexToRgba } from '@/lib/cycle-utils';
import { useTheme } from '@/store/theme-store';

interface SymptomFormProps {
  initialData?: {
    flow_level?: string | null;
    pain_level?: string | null;
    mood?: string | null;
    temperature?: number | null;
    notes?: string | null;
  };
  onSave: (data: {
    flow_level?: string;
    pain_level?: string;
    mood?: string;
    temperature?: number;
    notes?: string;
  }) => Promise<void>;
  /** 允许全空保存（如仅标记经期开始，不填症状） */
  allowEmpty?: boolean;
}

const FLOW_OPTIONS = [
  { value: 'none', label: '无', icon: 'i-lucide-circle-dashed' },
  { value: 'light', label: '少量', icon: 'i-lucide-droplet' },
  { value: 'medium', label: '中等', icon: 'i-lucide-droplets' },
  { value: 'heavy', label: '大量', icon: 'i-lucide-cloud-drizzle' },
];

const PAIN_OPTIONS = [
  { value: 'none', label: '无' },
  { value: 'mild', label: '轻微' },
  { value: 'moderate', label: '中度' },
  { value: 'severe', label: '严重' },
];

const MOOD_OPTIONS = [
  { value: 'happy', label: '开心', icon: 'i-lucide-smile' },
  { value: 'calm', label: '平静', icon: 'i-lucide-coffee' },
  { value: 'sad', label: '低落', icon: 'i-lucide-frown' },
  { value: 'anxious', label: '焦虑', icon: 'i-lucide-cloud-lightning' },
  { value: 'irritable', label: '易怒', icon: 'i-lucide-flame' },
];

export function SymptomForm({ initialData, onSave, allowEmpty = false }: SymptomFormProps) {
  const { GRADIENT_BUTTON, SHADOW_SOFT, COLOR } = useTheme();
  const [flow, setFlow] = useState(initialData?.flow_level || '');
  const [pain, setPain] = useState(initialData?.pain_level || '');
  const [mood, setMood] = useState(initialData?.mood || '');
  const [temp, setTemp] = useState(initialData?.temperature?.toString() || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [saving, setSaving] = useState(false);

  /* 至少填写一项才允许保存，避免产生全空记录 */
  const trimmedNotes = notes.trim();
  const tempNum = parseFloat(temp);
  const hasInput = Boolean(flow || pain || mood || trimmedNotes || Number.isFinite(tempNum));

  /* 症状类型色：经量=主题色、痛经=暖橙、情绪=草绿，选中态按类型分化 */
  const typeColors = {
    flow: COLOR.primary,
    pain: COLOR.painModerate,
    mood: COLOR.moodCalm,
  };

  const handleSave = async () => {
    if (saving) return;
    if (!hasInput && !allowEmpty) {
      console.warn('[SymptomForm] 拦截空记录保存', { flow, pain, mood, temp, notes: trimmedNotes });
      Taro.showToast({ title: '请至少记录一项再保存', icon: 'none' });
      return;
    }
    setSaving(true);
    try {
      await onSave({
        flow_level: flow || undefined,
        pain_level: pain || undefined,
        mood: mood || undefined,
        temperature: Number.isFinite(tempNum) ? tempNum : undefined,
        notes: trimmedNotes || undefined,
      });
      Taro.showToast({ title: '保存成功', icon: 'success' });
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="space-y-4">
      {/* 经量 */}
      <View className="card-soft p-4">
        <Text className="text-sm font-bold mb-3 block" style={{ color: COLOR.foreground }}>
          经量
        </Text>
        <View className="flex gap-2">
          {FLOW_OPTIONS.map((opt) => {
            const active = flow === opt.value;
            return (
              <View
                key={opt.value}
                className="flex-1 flex flex-col items-center py-3 rounded-xl btn-press"
                style={{
                  backgroundColor: active ? hexToRgba(typeColors.flow, 0.12) : COLOR.background,
                  border: `1px solid ${active ? typeColors.flow : COLOR.border}`,
                }}
                onClick={() => setFlow(flow === opt.value ? '' : opt.value)}
              >
                <View
                  className={opt.icon}
                  style={{
                    width: '20px',
                    height: '20px',
                    color: active ? typeColors.flow : COLOR.mutedForeground,
                  }}
                />
                <Text
                  className="text-xs mt-1"
                  style={{ color: active ? typeColors.flow : COLOR.mutedForeground, fontWeight: active ? 'bold' : 'normal' }}
                >
                  {opt.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* 痛经程度：分段控件 */}
      <View className="card-soft p-4">
        <Text className="text-sm font-bold mb-3 block" style={{ color: COLOR.foreground }}>
          痛经程度
        </Text>
        <View
          className="flex rounded-full p-1"
          style={{ backgroundColor: COLOR.background }}
        >
          {PAIN_OPTIONS.map((opt) => {
            const active = pain === opt.value;
            return (
              <View
                key={opt.value}
                className="flex-1 py-2 rounded-full flex items-center justify-center btn-press"
                style={{
                  backgroundColor: active ? hexToRgba(typeColors.pain, 0.16) : 'transparent',
                  boxShadow: active ? SHADOW_SOFT : 'none',
                }}
                onClick={() => setPain(pain === opt.value ? '' : opt.value)}
              >
                <Text
                  className="text-xs"
                  style={{
                    color: active ? typeColors.pain : COLOR.mutedForeground,
                    fontWeight: active ? 'bold' : 'normal',
                  }}
                >
                  {opt.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* 情绪 */}
      <View className="card-soft p-4">
        <Text className="text-sm font-bold mb-3 block" style={{ color: COLOR.foreground }}>
          今日情绪
        </Text>
        <View className="flex gap-2">
          {MOOD_OPTIONS.map((opt) => {
            const active = mood === opt.value;
            return (
              <View
                key={opt.value}
                className="flex-1 flex flex-col items-center py-3 rounded-xl btn-press"
                style={{
                  backgroundColor: active ? hexToRgba(typeColors.mood, 0.12) : COLOR.background,
                  border: `1px solid ${active ? typeColors.mood : COLOR.border}`,
                }}
                onClick={() => setMood(mood === opt.value ? '' : opt.value)}
              >
                <View
                  className={opt.icon}
                  style={{
                    width: '18px',
                    height: '18px',
                    color: active ? typeColors.mood : COLOR.mutedForeground,
                  }}
                />
                <Text
                  className="text-xs mt-1"
                  style={{ color: active ? typeColors.mood : COLOR.mutedForeground, fontWeight: active ? 'bold' : 'normal' }}
                >
                  {opt.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* 体温 */}
      <View className="card-soft p-4">
        <Text className="text-sm font-bold mb-3 block" style={{ color: COLOR.foreground }}>
          体温 <Text className="text-xs font-normal" style={{ color: COLOR.mutedForeground }}>（选填）</Text>
        </Text>
        <View
          className="rounded-xl px-4 py-3"
          style={{ backgroundColor: COLOR.background, border: `1px solid ${COLOR.border}` }}
        >
          <Input
            className="w-full text-sm"
            style={{ color: COLOR.foreground }}
            type="digit"
            value={temp}
            placeholder="例如 36.5"
            placeholderClass="placeholder-muted"
            onInput={(e) => setTemp(e.detail.value)}
          />
        </View>
      </View>

      {/* 备注 */}
      <View className="card-soft p-4">
        <Text className="text-sm font-bold mb-3 block" style={{ color: COLOR.foreground }}>
          备注 <Text className="text-xs font-normal" style={{ color: COLOR.mutedForeground }}>（选填）</Text>
        </Text>
        <View
          className="rounded-xl px-4 py-3"
          style={{ backgroundColor: COLOR.background, border: `1px solid ${COLOR.border}` }}
        >
          <Textarea
            className="w-full text-sm"
            style={{ color: COLOR.foreground, height: '72px' }}
            value={notes}
            placeholder="记录今天的感受..."
            maxlength={200}
            onInput={(e) => setNotes(e.detail.value)}
          />
        </View>
      </View>

      {/* 保存按钮 */}
      <View
        className={`w-full py-3 rounded-2xl flex items-center justify-center btn-press ${saving || (!hasInput && !allowEmpty) ? 'opacity-60' : ''}`}
        style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
        onClick={handleSave}
      >
        <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
          {saving ? '保存中...' : '保存记录'}
        </Text>
      </View>
    </View>
  );
}
