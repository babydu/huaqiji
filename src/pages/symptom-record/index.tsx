import { useEffect, useState } from 'react';
import { View, Text } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { SymptomForm } from '@/components/SymptomForm';
import { useSymptomStore } from '@/store/symptom-store';
import { useAuthStore } from '@/store/auth-store';
import type { DailySymptom } from '@/api/symptoms';
import { useTheme } from '@/store/theme-store';

function friendlyDate(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 星期${weekdays[d.getDay()]}`;
}

export default function SymptomRecordPage() {
  const { COLOR, themeKey } = useTheme();
  const router = useRouter();
  const date = router.params.date || new Date().toISOString().split('T')[0];
  const { user } = useAuthStore();
  const { getByDate, save } = useSymptomStore();

  const [existing, setExisting] = useState<DailySymptom | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getByDate(date).then((data) => {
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
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">请先登录</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className={`min-h-screen page-gradient-head pb-6 theme-${themeKey}`}>
      {/* 轻头部 */}
      <View className="px-5 pt-5 pb-3 flex items-end justify-between">
        <View>
          <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
            {existing ? '编辑今天的记录' : '记录症状'}
          </Text>
          <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
            {friendlyDate(date)}
          </Text>
        </View>
        <View
          className="i-lucide-notebook-pen"
          style={{ width: '22px', height: '22px', color: COLOR.primary, marginBottom: 2 }}
        />
      </View>

      <View className="px-4">
        <SymptomForm initialData={existing || undefined} onSave={handleSave} />
      </View>
    </View>
  );
}
