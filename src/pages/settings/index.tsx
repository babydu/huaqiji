import { useEffect, useState } from 'react';
import { View, Text, Picker } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useSettingsStore } from '@/store/settings-store';
import { useAuthStore } from '@/store/auth-store';

const PERIOD_DAYS_OPTIONS = Array.from({ length: 10 }, (_, i) => `${i + 3}`);
const CYCLE_DAYS_OPTIONS = Array.from({ length: 15 }, (_, i) => `${i + 21}`);

export default function SettingsPage() {
  const { user } = useAuthStore();
  const { data: settings, loaded, fetch: fetchSettings, update } = useSettingsStore();
  const [periodDays, setPeriodDays] = useState(settings?.default_period_days || 5);
  const [cycleDays, setCycleDays] = useState(settings?.default_cycle_days || 28);
  const [remind, setRemind] = useState(settings?.remind_enabled || false);

  useEffect(() => {
    if (user) fetchSettings();
  }, [user]);

  useEffect(() => {
    if (settings) {
      setPeriodDays(settings.default_period_days || 5);
      setCycleDays(settings.default_cycle_days || 28);
      setRemind(settings.remind_enabled || false);
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      Taro.showLoading({ title: '保存中...', mask: true });
      await update({
        default_period_days: periodDays,
        default_cycle_days: cycleDays,
        remind_enabled: remind,
      });
      Taro.showToast({ title: '已保存', icon: 'success' });
    } catch (e) {
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      Taro.hideLoading();
    }
  };

  if (!user) {
    return (
      <View className="min-h-screen bg-background flex items-center justify-center">
        <Text className="text-muted-foreground">请先登录</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background pb-6">
      <View className="px-4 pt-6 pb-2">
        <Text className="text-2xl font-bold text-foreground">设置</Text>
        <Text className="text-xs text-muted-foreground mt-1 block">个性化你的体验</Text>
      </View>

      <View className="px-4 space-y-4">
        {/* Default period days */}
        <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
          <View className="flex items-center gap-2 mb-4">
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FFE8E4' }}>
              <View className="i-lucide-settings w-4 h-4" style={{ color: '#F06B6B' }} />
            </View>
            <Text className="text-base font-bold text-foreground">默认设置</Text>
          </View>

          <View className="flex items-center justify-between py-3" style={{ borderBottom: '1px solid #FAD5CE' }}>
            <Text className="text-sm text-foreground">默认经期天数</Text>
            <Picker
              mode="selector"
              range={PERIOD_DAYS_OPTIONS}
              value={periodDays - 3}
              onChange={(e) => setPeriodDays(parseInt(PERIOD_DAYS_OPTIONS[e.detail.value]))}
            >
              <View className="flex items-center gap-1">
                <Text className="text-sm text-primary">{periodDays} 天</Text>
                <View className="i-lucide-chevron-down w-4 h-4 text-muted-foreground" />
              </View>
            </Picker>
          </View>

          <View className="flex items-center justify-between py-3">
            <Text className="text-sm text-foreground">默认周期天数</Text>
            <Picker
              mode="selector"
              range={CYCLE_DAYS_OPTIONS}
              value={cycleDays - 21}
              onChange={(e) => setCycleDays(parseInt(CYCLE_DAYS_OPTIONS[e.detail.value]))}
            >
              <View className="flex items-center gap-1">
                <Text className="text-sm text-primary">{cycleDays} 天</Text>
                <View className="i-lucide-chevron-down w-4 h-4 text-muted-foreground" />
              </View>
            </Picker>
          </View>
        </View>

        {/* Reminder */}
        <View className="bg-card rounded-2xl p-5" style={{ border: '1px solid #FAD5CE' }}>
          <View className="flex items-center gap-2 mb-4">
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#E8F4FD' }}>
              <View className="i-lucide-bell w-4 h-4" style={{ color: '#6BB5D9' }} />
            </View>
            <Text className="text-base font-bold text-foreground">提醒设置</Text>
          </View>
          <View className="flex items-center justify-between">
            <View>
              <Text className="text-sm text-foreground block">经期提醒</Text>
              <Text className="text-xs text-muted-foreground mt-1">经期临近时显示提示</Text>
            </View>
            <View
              className={`w-12 h-7 rounded-full p-1 transition-colors ${remind ? '' : 'bg-muted'}`}
              style={{ backgroundColor: remind ? '#F06B6B' : undefined }}
              onClick={() => setRemind(!remind)}
            >
              <View
                className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${remind ? 'translate-x-5' : 'translate-x-0'}`}
              />
            </View>
          </View>
        </View>

        {/* Save */}
        <View
          className="w-full py-3 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: '#F06B6B' }}
          onClick={handleSave}
        >
          <Text className="text-white font-medium">保存设置</Text>
        </View>

        {/* About */}
        <View className="bg-card rounded-2xl p-5 text-center" style={{ border: '1px solid #FAD5CE' }}>
          <View className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2" style={{ backgroundColor: '#FFE8E4' }}>
            <View className="i-lucide-flower-2 w-6 h-6" style={{ color: '#F06B6B' }} />
          </View>
          <Text className="text-sm text-foreground block mb-1">花期记</Text>
          <Text className="text-xs text-muted-foreground">版本 1.0.0</Text>
          <Text className="text-xs text-muted-foreground mt-2 block">关爱自己，从记录开始</Text>
        </View>
      </View>
    </View>
  );
}
