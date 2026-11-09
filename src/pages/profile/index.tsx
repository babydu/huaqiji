import { useEffect } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useAuthStore } from '@/store/auth-store';
import { useCycleStore } from '@/store/cycle-store';
import { useSettingsStore } from '@/store/settings-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';

export default function ProfilePage() {
  const { user, loaded: authLoaded, signOut } = useAuthStore();
  const { items: cycles, loaded: cyclesLoaded, fetch: fetchCycles } = useCycleStore();
  const { fetch: fetchSettings } = useSettingsStore();

  useEffect(() => {
    if (user) {
      fetchCycles();
      fetchSettings();
    }
  }, [user]);

  const handleLogin = () => {
    if (IS_DEV) {
      useAuthStore.getState().devLogin();
      return;
    }
    redirectToLogin('/pages/profile/index');
  };

  const handleLogout = async () => {
    const res = await Taro.showModal({ title: '确认退出', content: '退出后需要重新登录' });
    if (res.confirm) {
      await signOut();
      Taro.showToast({ title: '已退出', icon: 'success' });
    }
  };

  const meta = user?.user_metadata ?? {};
  const nickname = (meta as any).nickname || (meta as any).username || '微信用户';

  const cycleCount = cycles.length;
  const streakDays = (() => {
    if (cycles.length < 2) return 0;
    const sorted = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
    let maxStreak = 0;
    for (let i = 0; i < sorted.length - 1; i++) {
      const diff = Math.round((new Date(sorted[i].start_date).getTime() - new Date(sorted[i + 1].start_date).getTime()) / 86400000);
      if (diff > 0) maxStreak++;
    }
    return maxStreak;
  })();

  if (!authLoaded || !cyclesLoaded) {
    return (
      <View className="min-h-screen bg-background flex items-center justify-center">
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className="min-h-screen bg-background pb-6">
      <View className="px-4 pt-6 pb-2">
        <Text className="text-2xl font-bold text-foreground">我的</Text>
        <Text className="text-xs text-muted-foreground mt-1 block">个人中心</Text>
      </View>

      <View className="px-4 space-y-4">
        {/* User card */}
        <View className="bg-card rounded-2xl p-5 flex items-center gap-4" style={{ border: '1px solid #FAD5CE' }}>
          {user ? (
            <>
              <View className="w-14 h-14 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FFE8E4' }}>
                <View className="i-lucide-user w-7 h-7" style={{ color: '#F06B6B' }} />
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold text-foreground block">{nickname}</Text>
                <Text className="text-xs text-muted-foreground">已记录 {cycleCount} 个周期</Text>
              </View>
            </>
          ) : (
            <View className="w-full flex items-center justify-center py-3" onClick={handleLogin}>
              <Text className="text-primary font-medium">点击登录</Text>
            </View>
          )}
        </View>

        {/* Stats */}
        {user && (
          <View className="flex gap-3">
            <View className="flex-1 bg-card rounded-2xl p-4 text-center" style={{ border: '1px solid #FAD5CE' }}>
              <Text className="text-2xl font-bold text-primary block">{cycleCount}</Text>
              <Text className="text-xs text-muted-foreground">记录周期</Text>
            </View>
            <View className="flex-1 bg-card rounded-2xl p-4 text-center" style={{ border: '1px solid #FAD5CE' }}>
              <Text className="text-2xl font-bold text-primary block">{streakDays}</Text>
              <Text className="text-xs text-muted-foreground">连续记录</Text>
            </View>
          </View>
        )}

        {/* Menu items */}
        <View className="bg-card rounded-2xl overflow-hidden" style={{ border: '1px solid #FAD5CE' }}>
          <View
            className="flex items-center gap-3 px-4 py-4"
            style={{ borderBottom: '1px solid #FAD5CE' }}
            onClick={() => {
              if (!user) { redirectToLogin('/pages/profile/index'); return; }
              Taro.navigateTo({ url: '/pages/health-analysis/index' });
            }}
          >
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#E8F8EE' }}>
              <View className="i-lucide-bar-chart-3 w-4 h-4" style={{ color: '#8DD4A8' }} />
            </View>
            <Text className="text-sm text-foreground flex-1">健康分析</Text>
            <View className="i-lucide-chevron-right w-4 h-4 text-muted-foreground" />
          </View>
          <View
            className="flex items-center gap-3 px-4 py-4"
            style={{ borderBottom: '1px solid #FAD5CE' }}
            onClick={() => Taro.navigateTo({ url: '/pages/knowledge/index' })}
          >
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#E8F4FD' }}>
              <View className="i-lucide-book-open w-4 h-4" style={{ color: '#6BB5D9' }} />
            </View>
            <Text className="text-sm text-foreground flex-1">知识科普</Text>
            <View className="i-lucide-chevron-right w-4 h-4 text-muted-foreground" />
          </View>
          <View
            className="flex items-center gap-3 px-4 py-4"
            style={{ borderBottom: '1px solid #FAD5CE' }}
            onClick={() => {
              if (!user) { redirectToLogin('/pages/profile/index'); return; }
              Taro.navigateTo({ url: '/pages/settings/index' });
            }}
          >
            <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#F3E8FF' }}>
              <View className="i-lucide-settings w-4 h-4" style={{ color: '#A78BFA' }} />
            </View>
            <Text className="text-sm text-foreground flex-1">设置</Text>
            <View className="i-lucide-chevron-right w-4 h-4 text-muted-foreground" />
          </View>
          {user && (
            <View
              className="flex items-center gap-3 px-4 py-4"
              onClick={handleLogout}
            >
              <View className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FEE2E2' }}>
                <View className="i-lucide-log-out w-4 h-4" style={{ color: '#E53E3E' }} />
              </View>
              <Text className="text-sm text-destructive flex-1">退出登录</Text>
            </View>
          )}
        </View>

        {/* App info */}
        <View className="text-center pt-4">
          <Text className="text-xs text-muted-foreground">花期记 v1.0.0</Text>
        </View>
      </View>
    </View>
  );
}
