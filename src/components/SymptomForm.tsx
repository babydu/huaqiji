import { useState } from 'react';
import { View, Text, Input } from '@tarojs/components';
import Taro from '@tarojs/taro';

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
}

const FLOW_OPTIONS = [
  { value: 'none', label: '无', icon: 'i-lucide-circle' },
  { value: 'light', label: '少量', icon: 'i-lucide-droplet' },
  { value: 'medium', label: '中等', icon: 'i-lucide-droplets' },
  { value: 'heavy', label: '大量', icon: 'i-lucide-droplet' },
];

const PAIN_OPTIONS = [
  { value: 'none', label: '无' },
  { value: 'mild', label: '轻微' },
  { value: 'moderate', label: '中度' },
  { value: 'severe', label: '严重' },
];

const MOOD_OPTIONS = [
  { value: 'happy', label: '开心', icon: 'i-lucide-smile' },
  { value: 'calm', label: '平静', icon: 'i-lucide-meh' },
  { value: 'sad', label: '低落', icon: 'i-lucide-frown' },
  { value: 'anxious', label: '焦虑', icon: 'i-lucide-worried' },
  { value: 'irritable', label: '易怒', icon: 'i-lucide-zap' },
];

export function SymptomForm({ initialData, onSave }: SymptomFormProps) {
  const [flow, setFlow] = useState(initialData?.flow_level || '');
  const [pain, setPain] = useState(initialData?.pain_level || '');
  const [mood, setMood] = useState(initialData?.mood || '');
  const [temp, setTemp] = useState(initialData?.temperature?.toString() || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave({
        flow_level: flow || undefined,
        pain_level: pain || undefined,
        mood: mood || undefined,
        temperature: temp ? parseFloat(temp) : undefined,
        notes: notes || undefined,
      });
      Taro.showToast({ title: '保存成功', icon: 'success' });
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="space-y-5">
      {/* Flow level */}
      <View>
        <Text className="text-sm font-medium text-foreground mb-3 block">经量</Text>
        <View className="flex gap-3">
          {FLOW_OPTIONS.map(opt => (
            <View
              key={opt.value}
              className={`flex-1 flex flex-col items-center py-3 rounded-xl border transition-all ${flow === opt.value ? 'bg-secondary border-primary' : 'bg-card border-border'}`}
              onClick={() => setFlow(flow === opt.value ? '' : opt.value)}
            >
              <View className={opt.icon} style={{ width: '20px', height: '20px', color: flow === opt.value ? '#F06B6B' : '#8B7070' }} />
              <Text className={`text-xs mt-1 ${flow === opt.value ? 'text-primary font-medium' : 'text-muted-foreground'}`}>{opt.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Pain level */}
      <View>
        <Text className="text-sm font-medium text-foreground mb-3 block">痛经程度</Text>
        <View className="flex gap-2">
          {PAIN_OPTIONS.map(opt => (
            <View
              key={opt.value}
              className={`flex-1 py-2 rounded-xl text-center border transition-all ${pain === opt.value ? 'bg-secondary border-primary' : 'bg-card border-border'}`}
              onClick={() => setPain(pain === opt.value ? '' : opt.value)}
            >
              <Text className={`text-xs ${pain === opt.value ? 'text-primary font-medium' : 'text-muted-foreground'}`}>{opt.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Mood */}
      <View>
        <Text className="text-sm font-medium text-foreground mb-3 block">情绪</Text>
        <View className="flex gap-2">
          {MOOD_OPTIONS.map(opt => (
            <View
              key={opt.value}
              className={`flex-1 flex flex-col items-center py-3 rounded-xl border transition-all ${mood === opt.value ? 'bg-secondary border-primary' : 'bg-card border-border'}`}
              onClick={() => setMood(mood === opt.value ? '' : opt.value)}
            >
              <View className={opt.icon} style={{ width: '18px', height: '18px', color: mood === opt.value ? '#F06B6B' : '#8B7070' }} />
              <Text className={`text-xs mt-1 ${mood === opt.value ? 'text-primary font-medium' : 'text-muted-foreground'}`}>{opt.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Temperature */}
      <View>
        <Text className="text-sm font-medium text-foreground mb-3 block">体温 (可选)</Text>
        <View className="bg-card border border-border rounded-xl p-3">
          <Input
            className="w-full bg-transparent text-foreground text-sm"
            type="digit"
            value={temp}
            placeholder="例如 36.5"
            placeholderClass="text-muted-foreground"
            onInput={(e) => setTemp(e.detail.value)}
          />
        </View>
      </View>

      {/* Notes */}
      <View>
        <Text className="text-sm font-medium text-foreground mb-3 block">备注 (可选)</Text>
        <View className="bg-card border border-border rounded-xl p-3">
          <Input
            className="w-full bg-transparent text-foreground text-sm"
            type="text"
            value={notes}
            placeholder="记录今天的感受..."
            placeholderClass="text-muted-foreground"
            onInput={(e) => setNotes(e.detail.value)}
          />
        </View>
      </View>

      {/* Save button */}
      <View
        className={`w-full py-3 rounded-xl flex items-center justify-center ${saving ? 'opacity-60' : ''}`}
        style={{ backgroundColor: '#F06B6B' }}
        onClick={handleSave}
      >
        <Text className="text-white font-medium">{saving ? '保存中...' : '保存记录'}</Text>
      </View>
    </View>
  );
}
