import { useEffect, useState } from 'react';
import { View, Text, Image } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { useAuthStore } from '@/store/auth-store';
import { getProfile } from '@/api/profile';
import { useCycleStore } from '@/store/cycle-store';
import { useSymptomStore } from '@/store/symptom-store';
import { useSettingsStore } from '@/store/settings-store';
import { redirectToLogin } from '@/lib/redirect-to-login';
import { toDateStr } from '@/lib/cycle-utils';
import { IS_DEV } from '@/presets/env';
import { useTheme } from '@/store/theme-store';

export default function ProfilePage() {
  const { GRADIENT_PROFILE, SHADOW_FLOAT, COLOR, themeKey } = useTheme();
  const { user, loaded: authLoaded, signOut } = useAuthStore();

  const menuItems = [
    {
      key: 'profile-edit',
      label: '编辑资料',
      desc: '设置头像与昵称',
      icon: 'i-lucide-user-pen',
      bg: COLOR.primarySoft,
      color: COLOR.primary,
      needAuth: true,
      url: '/pages/profile-edit/index',
    },
    {
      key: 'analysis',
      label: '健康分析',
      desc: '周期规律与症状趋势',
      icon: 'i-lucide-bar-chart-3',
      bg: '#EAF5F0',
      color: '#5FB899',
      needAuth: true,
      url: '/pages/health-analysis/index',
    },
    {
      key: 'knowledge',
      label: '知识科普',
      desc: '了解你的身体',
      icon: 'i-lucide-book-open',
      bg: '#EDF3FC',
      color: '#6E9FD8',
      needAuth: false,
      url: '/pages/knowledge/index',
    },
    {
      key: 'theme',
      label: '主题外观',
      desc: '挑一套喜欢的配色',
      icon: 'i-lucide-palette',
      bg: COLOR.primarySoft,
      color: COLOR.primary,
      needAuth: false,
      url: '/pages/theme/index',
    },
    {
      key: 'settings',
      label: '设置',
      desc: '周期参数与提醒',
      icon: 'i-lucide-settings',
      bg: '#F8F0E7',
      color: '#D9925E',
      needAuth: true,
      url: '/pages/settings/index',
    },
  ];
  const {
    items: cycles,
    loaded: cyclesLoaded,
    fetch: fetchCycles,
    loadSampleData,
    clearSampleData,
  } = useCycleStore();
  const {
    items: symptoms,
    fetchRecent: fetchRecentSymptoms,
    loadSampleData: loadSampleSymptoms,
    clearSampleData: clearSampleSymptoms,
  } = useSymptomStore();
  const { fetch: fetchSettings } = useSettingsStore();

  const [profileMeta, setProfileMeta] = useState<{ nickname: string | null; avatarUrl: string | null; role: string }>({
    nickname: null,
    avatarUrl: null,
    role: 'user',
  });

  /* profiles 行的昵称/头像/角色（编辑资料页保存返回后经 useDidShow 刷新） */
  const fetchProfile = () => {
    if (!user) return;
    getProfile(user.id)
      .then((profile) => {
        setProfileMeta({
          nickname: profile?.nickname ?? null,
          avatarUrl: profile?.avatar_url ?? null,
          role: profile?.role ?? 'user',
        });
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    if (user) {
      fetchCycles();
      fetchRecentSymptoms(90);
      fetchSettings();
      fetchProfile();
    }
  }, [user]);

  useDidShow(() => {
    if (user) fetchProfile();
  });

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

  const handleMenuTap = (item: (typeof menuItems)[number]) => {
    if (item.needAuth && !user) {
      redirectToLogin('/pages/profile/index');
      return;
    }
    Taro.navigateTo({ url: item.url });
  };

  const [sampling, setSampling] = useState(false);

  const sampleLoadItem = {
    key: 'sample-load',
    label: '载入示例数据',
    desc: '看看记录和图表长什么样',
    icon: 'i-lucide-sparkles',
    bg: COLOR.primarySoft,
    color: COLOR.primary,
  };
  const sampleClearItem = {
    key: 'sample-clear',
    label: '清除示例数据',
    desc: '真实记录不受影响',
    icon: 'i-lucide-eraser',
    bg: '#F8F0E7',
    color: '#D9925E',
  };

  /* 示例数据入口：无示例→载入入口；有示例→清除入口（用户真实记录始终保留） */
  const hasSampleData = cycles.some((c) => c.is_sample) || symptoms.some((s) => s.is_sample);
  const hasRealData = cycles.some((c) => !c.is_sample) || symptoms.some((s) => !s.is_sample);

  const handleSampleAction = async () => {
    if (sampling) return;
    if (hasSampleData) {
      const res = await Taro.showModal({
        title: '清除示例数据',
        content: '将删除全部示例记录，你自己录入的真实记录不受影响',
        confirmText: '清除',
        cancelText: '再想想',
      });
      if (!res.confirm) return;
      setSampling(true);
      Taro.showLoading({ title: '清除中...', mask: true });
      try {
        await Promise.all([clearSampleData(), clearSampleSymptoms()]);
        Taro.hideLoading();
        Taro.showToast({ title: '已清除示例数据', icon: 'success' });
      } catch (e) {
        Taro.hideLoading();
        Taro.showModal({ title: '清除失败', content: (e as Error).message, showCancel: false });
      } finally {
        setSampling(false);
      }
      return;
    }
    const res = await Taro.showModal({
      title: '载入示例数据',
      content: '将写入一套约 4 个月的演示周期与症状记录，方便了解各项功能；之后可一键清除，且不会影响你自己录入的记录',
      confirmText: '载入',
      cancelText: '再想想',
    });
    if (!res.confirm) return;
    setSampling(true);
    Taro.showLoading({ title: '载入中...', mask: true });
    try {
      const today = toDateStr(new Date());
      await Promise.all([loadSampleData(today), loadSampleSymptoms(today)]);
      Taro.hideLoading();
      const goRes = await Taro.showModal({
        title: '示例数据已就绪',
        content: '首页与「健康分析」已填入演示数据，去看看各类记录和图表长什么样',
        confirmText: '去看看',
        cancelText: '留在这里',
      });
      if (goRes.confirm) Taro.switchTab({ url: '/pages/index/index' });
    } catch (e) {
      Taro.hideLoading();
      Taro.showModal({ title: '载入失败', content: (e as Error).message, showCancel: false });
    } finally {
      setSampling(false);
    }
  };

  const sampleMenuItems: {
    key: string;
    label: string;
    desc: string;
    icon: string;
    bg: string;
    color: string;
  }[] = !user ? [] : hasSampleData ? [sampleClearItem] : [sampleLoadItem];

  /* 管理员菜单：仅 profiles.role = 'admin' 可见文章管理入口 */
  const adminMenuItem = {
    key: 'article-admin',
    label: '文章管理',
    desc: '发布、编辑与定时科普文章',
    icon: 'i-lucide-newspaper',
    bg: '#EFE8FA',
    color: '#9B85D9',
    needAuth: true,
    url: '/pages/article-admin/index',
  };
  const isAdmin = profileMeta.role === 'admin';
  const mergedMenuItems = isAdmin ? [...menuItems, adminMenuItem] : menuItems;

  const meta = user?.user_metadata ?? {};
  const nickname = profileMeta.nickname || (meta as any).username || '微信用户';
  const avatarChar = nickname.slice(0, 1).toUpperCase();

  const cycleCount = cycles.length;
  const streakDays = (() => {
    if (cycles.length < 2) return 0;
    const sorted = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
    let maxStreak = 0;
    for (let i = 0; i < sorted.length - 1; i++) {
      const diff = Math.round(
        (new Date(sorted[i].start_date).getTime() - new Date(sorted[i + 1].start_date).getTime()) /
          86400000,
      );
      if (diff > 0) maxStreak++;
    }
    return maxStreak;
  })();

  if (!authLoaded || (user && !cyclesLoaded)) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  return (
    <View className={`min-h-screen bg-background pb-6 theme-${themeKey}`}>
      {/* 渐变头部 */}
      <View
        className="px-5 pt-7 pb-16"
        style={{ background: GRADIENT_PROFILE, borderRadius: '0 0 28px 28px' }}
      >
        {user ? (
          <>
            <View
              className="flex items-center gap-3 btn-press"
              onClick={() => Taro.navigateTo({ url: '/pages/profile-edit/index' })}
            >
              <View
                className="w-14 h-14 rounded-full overflow-hidden flex items-center justify-center"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.25)',
                  border: '2px solid rgba(255, 255, 255, 0.5)',
                }}
              >
                {profileMeta.avatarUrl ? (
                  <Image className="w-full h-full" src={profileMeta.avatarUrl} mode="aspectFill" />
                ) : (
                  <Text className="text-xl font-bold" style={{ color: COLOR.white }}>
                    {avatarChar}
                  </Text>
                )}
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold block" style={{ color: COLOR.white }}>
                  {nickname}
                </Text>
                <Text className="text-xs" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
                  已温柔陪伴你 {cycleCount} 个周期
                </Text>
              </View>
            </View>
            <View className="flex gap-3 mt-5">
              <View
                className="flex-1 rounded-2xl py-3 text-center"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.18)' }}
              >
                <Text
                  className="text-2xl font-bold block leading-none"
                  style={{ color: COLOR.white }}
                >
                  {cycleCount}
                </Text>
                <Text className="text-xs mt-1" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
                  记录周期
                </Text>
              </View>
              <View
                className="flex-1 rounded-2xl py-3 text-center"
                style={{ backgroundColor: 'rgba(255, 255, 255, 0.18)' }}
              >
                <Text
                  className="text-2xl font-bold block leading-none"
                  style={{ color: COLOR.white }}
                >
                  {streakDays}
                </Text>
                <Text className="text-xs mt-1" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
                  连续记录
                </Text>
              </View>
            </View>
          </>
        ) : (
          <View className="flex items-center gap-3">
            <View
              className="w-14 h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.25)' }}
            >
              <View
                className="i-lucide-user-round"
                style={{ width: '26px', height: '26px', color: COLOR.white }}
              />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-bold block" style={{ color: COLOR.white }}>
                你好呀
              </Text>
              <Text className="text-xs" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
                登录后同步你的周期数据
              </Text>
            </View>
            <View
              className="px-4 py-2 rounded-full btn-press"
              style={{ backgroundColor: COLOR.white, boxShadow: SHADOW_FLOAT }}
              onClick={handleLogin}
            >
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                立即登录
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* 悬浮菜单卡 */}
      <View className="px-4 -mt-10 space-y-4">
        <View className="card-soft overflow-hidden">
          {sampleMenuItems.map((item, idx) => (
            <View
              key={item.key}
              className="flex items-center gap-3 px-4 py-4 btn-press"
              style={{
                borderBottom:
                  idx < sampleMenuItems.length - 1 || mergedMenuItems.length > 0
                    ? `1px solid ${COLOR.border}`
                    : 'none',
              }}
              onClick={handleSampleAction}
            >
              <View
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: item.bg }}
              >
                <View
                  className={item.icon}
                  style={{ width: '18px', height: '18px', color: item.color }}
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-medium block" style={{ color: COLOR.foreground }}>
                  {item.label}
                </Text>
                <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                  {item.desc}
                </Text>
              </View>
              <View
                className="i-lucide-chevron-right"
                style={{ width: '16px', height: '16px', color: COLOR.mutedForeground }}
              />
            </View>
          ))}
          {mergedMenuItems.map((item, idx) => (
            <View
              key={item.key}
              className="flex items-center gap-3 px-4 py-4 btn-press"
              style={{
                borderBottom: idx < mergedMenuItems.length - 1 ? `1px solid ${COLOR.border}` : 'none',
              }}
              onClick={() => handleMenuTap(item)}
            >
              <View
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: item.bg }}
              >
                <View
                  className={item.icon}
                  style={{ width: '18px', height: '18px', color: item.color }}
                />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-medium block" style={{ color: COLOR.foreground }}>
                  {item.label}
                </Text>
                <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                  {item.desc}
                </Text>
              </View>
              <View
                className="i-lucide-chevron-right"
                style={{ width: '16px', height: '16px', color: COLOR.mutedForeground }}
              />
            </View>
          ))}
        </View>

        {user && (
          <View className="card-soft overflow-hidden">
            <View className="flex items-center gap-3 px-4 py-4 btn-press" onClick={handleLogout}>
              <View
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: '#FDEDED' }}
              >
                <View
                  className="i-lucide-log-out"
                  style={{ width: '18px', height: '18px', color: '#E05252' }}
                />
              </View>
              <Text className="text-sm flex-1" style={{ color: '#E05252' }}>
                退出登录
              </Text>
              <View
                className="i-lucide-chevron-right"
                style={{ width: '16px', height: '16px', color: COLOR.mutedForeground }}
              />
            </View>
          </View>
        )}

        <View className="text-center pt-4">
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
            花期记 · 愿每个周期都被温柔对待
          </Text>
        </View>
      </View>
    </View>
  );
}
