import { useEffect, useState } from 'react';
import { View, Text, Picker, Image } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useSettingsStore } from '@/store/settings-store';
import { useAuthStore } from '@/store/auth-store';
import { useTheme } from '@/store/theme-store';
import { REMINDER_TEMPLATE_ID } from '@/lib/reminder';
import { redirectToLogin } from '@/lib/redirect-to-login';

const PERIOD_DAYS_OPTIONS = Array.from({ length: 10 }, (_, i) => `${i + 3}`);
const CYCLE_DAYS_OPTIONS = Array.from({ length: 15 }, (_, i) => `${i + 21}`);

export default function SettingsPage() {
  const { GRADIENT_BUTTON, SHADOW_SOFT, COLOR, ILLUSTRATION, themeKey } = useTheme();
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

  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;

  /* 打开提醒：微信端先请求订阅消息授权（模板 ID 已配置才走真实订阅），失败仍保留页内提醒 */
  const handleToggleRemind = () => {
    if (remind) {
      setRemind(false);
      return;
    }
    if (!isWeapp) {
      setRemind(true);
      return;
    }
    if (!REMINDER_TEMPLATE_ID) {
      Taro.showModal({
        title: '开启经期提醒',
        content: '小程序内提醒已就绪。微信服务通知需在发布前配置订阅消息模板 ID，配置后即可在微信里收到提醒。',
        showCancel: false,
      });
      setRemind(true);
      return;
    }
    const subscribeOption = {
      tmplIds: [REMINDER_TEMPLATE_ID],
    } as unknown as Parameters<typeof Taro.requestSubscribeMessage>[0];
    Taro.requestSubscribeMessage(subscribeOption)
      .then((res) => {
        if (res[REMINDER_TEMPLATE_ID] === 'accept') {
          setRemind(true);
          Taro.showToast({ title: '已开启订阅提醒', icon: 'success' });
        } else {
          setRemind(true);
          Taro.showToast({ title: '未授权订阅，仅保留小程序内提醒', icon: 'none' });
        }
      })
      .catch(() => {
        setRemind(true);
        Taro.showToast({ title: '订阅授权失败，保留小程序内提醒', icon: 'none' });
      });
  };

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
      <View
        className={`min-h-screen bg-background flex flex-col items-center justify-center gap-4 theme-${themeKey}`}
      >
        <Text className="text-muted-foreground">登录后才能同步你的设置</Text>
        <View
          className="px-6 py-2 rounded-full btn-press"
          style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
          onClick={() => redirectToLogin('/pages/settings/index')}
        >
          <Text className="text-sm font-bold" style={{ color: COLOR.white }}>去登录</Text>
        </View>
      </View>
    );
  }

  return (
    <View className={`min-h-screen page-gradient-head pb-6 theme-${themeKey}`}>
      {/* 轻头部 */}
      <View className="px-5 pt-5 pb-3">
        <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
          设置
        </Text>
        <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
          个性化你的体验
        </Text>
      </View>

      <View className="px-4 space-y-4">
        {/* 默认参数 */}
        <View className="card-soft p-5">
          <View className="flex items-center gap-2 mb-2">
            <View
              className="w-9 h-9 rounded-full flex items-center justify-center"
              style={{ backgroundColor: COLOR.primarySoft }}
            >
              <View
                className="i-lucide-settings"
                style={{ width: '18px', height: '18px', color: COLOR.primary }}
              />
            </View>
            <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
              默认参数
            </Text>
          </View>

          <View
            className="flex items-center justify-between py-4"
            style={{ borderBottom: `1px solid ${COLOR.border}` }}
          >
            <Text className="text-sm" style={{ color: COLOR.foreground }}>
              默认经期天数
            </Text>
            <Picker
              mode="selector"
              range={PERIOD_DAYS_OPTIONS}
              value={periodDays - 3}
              onChange={(e) => setPeriodDays(parseInt(PERIOD_DAYS_OPTIONS[e.detail.value]))}
            >
              <View className="flex items-center gap-1">
                <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                  {periodDays} 天
                </Text>
                <View
                  className="i-lucide-chevron-down"
                  style={{ width: '14px', height: '14px', color: COLOR.mutedForeground }}
                />
              </View>
            </Picker>
          </View>

          <View className="flex items-center justify-between py-4">
            <Text className="text-sm" style={{ color: COLOR.foreground }}>
              默认周期天数
            </Text>
            <Picker
              mode="selector"
              range={CYCLE_DAYS_OPTIONS}
              value={cycleDays - 21}
              onChange={(e) => setCycleDays(parseInt(CYCLE_DAYS_OPTIONS[e.detail.value]))}
            >
              <View className="flex items-center gap-1">
                <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
                  {cycleDays} 天
                </Text>
                <View
                  className="i-lucide-chevron-down"
                  style={{ width: '14px', height: '14px', color: COLOR.mutedForeground }}
                />
              </View>
            </Picker>
          </View>
        </View>

        {/* 提醒 */}
        <View className="card-soft p-5">
          <View className="flex items-center gap-2 mb-4">
            <View
              className="w-9 h-9 rounded-full flex items-center justify-center"
              style={{ backgroundColor: '#EDF3FC' }}
            >
              <View
                className="i-lucide-bell"
                style={{ width: '18px', height: '18px', color: '#6E9FD8' }}
              />
            </View>
            <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
              提醒设置
            </Text>
          </View>
          <View className="flex items-center justify-between">
            <View className="flex-1 mr-3">
              <Text className="text-sm block" style={{ color: COLOR.foreground }}>
                经期提醒
              </Text>
              <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
                经期临近时小程序内提示，微信端可订阅服务通知
              </Text>
            </View>
            <View
              className="rounded-full p-1"
              style={{
                width: '48px',
                height: '28px',
                backgroundColor: remind ? COLOR.primary : COLOR.border,
                transition: 'background-color 0.2s ease',
              }}
              onClick={handleToggleRemind}
            >
              <View
                className="rounded-full"
                style={{
                  width: '22px',
                  height: '22px',
                  backgroundColor: COLOR.white,
                  boxShadow: '0 1px 3px rgba(55, 48, 74, 0.2)',
                  transform: remind ? 'translateX(20px)' : 'translateX(0)',
                  transition: 'transform 0.2s ease',
                }}
              />
            </View>
          </View>
        </View>

        {/* 保存 */}
        <View
          className="w-full py-3 rounded-2xl flex items-center justify-center btn-press"
          style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
          onClick={handleSave}
        >
          <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
            保存设置
          </Text>
        </View>

        {/* 关于 */}
        <View className="card-soft p-5 flex flex-col items-center">
          <Image
            src={ILLUSTRATION.emptySprout}
            style={{ width: '64px', height: '64px' }}
            mode="aspectFit"
          />
          <Text className="text-sm font-bold mt-2" style={{ color: COLOR.foreground }}>
            花期记
          </Text>
          <Text className="text-xs mt-1" style={{ color: COLOR.mutedForeground }}>
            版本 1.0.0
          </Text>
          <Text className="text-xs mt-2" style={{ color: COLOR.mutedForeground }}>
            关爱自己，从记录开始
          </Text>
        </View>
      </View>
    </View>
  );
}
