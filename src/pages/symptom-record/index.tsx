import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { SymptomForm } from '@/components/SymptomForm';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import type { DailySymptom } from '@/api/symptoms';

export default function SymptomRecordPage() {
  const router = useRouter();
  const date = router.params.date || new Date().toISOString().split('T')[0];
  const { user } = useAuthStore();
  const { getByDate, save } = useSymptomStore();

  const [existing, setExisting] = useState<DailySymptom | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getByDate(date).then(data => {
      setExisting(data);
      setLoading(false);
    });
  }, [date, user]);

  const handleSave = async (data: {
    flow_level?: string;
    pain_level?: string;
    mood?: string;
    temperature?: number;
    notes?: string;
  }) => {
    await save(date, data);
    setTimeout(() => Taro.navigateBack(), 500);
  };

  if (!user) {
    return (
      <View className="min-h-screen bg-background flex items-center justify-center">
        <Text className="text-muted-foreground">请先登录</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View className="min-h-screen bg-background flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background pb-6">
      <View className="px-4 pt-4">
        <View className="bg-card rounded-xl p-5 border border-border mb-4">
          <Text className="text-base font-bold text-foreground block mb-1">记录症状</Text>
          <Text className="text-sm text-muted-foreground">{date}</Text>
        </View>
        <View className="bg-card rounded-xl p-5 border border-border">
          <SymptomForm
            initialData={existing || undefined}
            onSave={handleSave}
          />
        </View>
      </View>
    </View>
  );
}
