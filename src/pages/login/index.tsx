import { useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { View, Text, Input, Image } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { consumeReturnPath } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';
import { useTheme } from '@/store/theme-store';

type Mode = 'signin' | 'signup';

export default function LoginPage() {
  const { GRADIENT_BUTTON, SHADOW_SOFT, SHADOW_CARD, COLOR, ILLUSTRATION, themeKey } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<Mode>('signin');

  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;

  useEffect(() => {
    const target = consumeReturnPath();
    const goBack = () => Taro.reLaunch({ url: target });
    if (useAuthStore.getState().user) {
      goBack();
      return;
    }
    return useAuthStore.subscribe((state, prev) => {
      if (state.user && !prev.user) goBack();
    });
  }, []);

  async function submit(
    action: () => Promise<unknown>,
    options: { errorModalTitle?: string } = {},
  ) {
    Taro.showLoading({ title: '请稍候', mask: true });
    try {
      await action();
    } catch (e) {
      Taro.hideLoading();
      const message = (e as Error).message;
      if (options.errorModalTitle) {
        Taro.showModal({
          title: options.errorModalTitle,
          content: message,
          confirmText: '知道了',
          showCancel: false,
        });
      } else {
        Taro.showToast({ title: message, icon: 'none' });
      }
    }
  }

  const onPasswordSubmit = () => {
    if (!username || !password) {
      Taro.showToast({ title: '请输入用户名和密码', icon: 'none' });
      return;
    }
    const { signInWithUsername, signUpWithUsername } = useAuthStore.getState();
    submit(() =>
      mode === 'signin'
        ? signInWithUsername(username, password)
        : signUpWithUsername(username, password),
    );
  };

  const onWeappLogin = () => {
    if (!isWeapp) {
      Taro.showModal({
        title: '微信登录不可用',
        content: '微信一键登录仅在微信小程序内支持。',
        confirmText: '知道了',
        showCancel: false,
      });
      return;
    }
    submit(() => useAuthStore.getState().signInWithWeapp(), {
      errorModalTitle: '微信登录失败',
    });
  };

  return (
    <View className={`min-h-screen page-gradient-head flex flex-col items-center px-7 pt-14 pb-10 theme-${themeKey}`}>
      {/* 花束插画 */}
      <Image
        src={ILLUSTRATION.loginBouquet}
        style={{ width: '148px', height: '148px' }}
        mode="aspectFit"
      />

      <Text className="text-2xl font-bold mt-3" style={{ color: COLOR.foreground }}>
        欢迎来到花期记
      </Text>
      <Text className="text-sm mt-2 mb-8" style={{ color: COLOR.mutedForeground }}>
        你的贴心周期伙伴，记录每一份变化
      </Text>

      {/* 输入卡片 */}
      <View
        className="w-full rounded-2xl px-4 py-1 mb-3"
        style={{ backgroundColor: COLOR.white, boxShadow: SHADOW_CARD }}
      >
        <Input
          className="w-full text-sm"
          style={{ color: COLOR.foreground, height: '52px' }}
          type="text"
          value={username}
          placeholder="用户名"
          placeholderClass="placeholder-muted"
          onInput={(e) => setUsername(e.detail.value)}
        />
      </View>

      <View
        className="w-full rounded-2xl px-4 py-1 mb-6"
        style={{ backgroundColor: COLOR.white, boxShadow: SHADOW_CARD }}
      >
        <Input
          className="w-full text-sm"
          style={{ color: COLOR.foreground, height: '52px' }}
          password
          value={password}
          placeholder="密码"
          placeholderClass="placeholder-muted"
          onInput={(e) => setPassword(e.detail.value)}
        />
      </View>

      {/* 主按钮 */}
      <View
        className="w-full rounded-2xl py-3 flex items-center justify-center btn-press"
        style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
        onClick={onPasswordSubmit}
      >
        <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
          {mode === 'signin' ? '登录' : '注册'}
        </Text>
      </View>

      {mode === 'signup' && (
        <View className="mt-3 px-2">
          <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
            注册后自动载入示例数据，帮助你快速上手；正式记录后可随时清除
          </Text>
        </View>
      )}

      <View className="mt-4 py-1" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
        <Text className="text-sm" style={{ color: COLOR.primary }}>
          {mode === 'signin' ? '还没有账号？立即注册' : '已有账号？立即登录'}
        </Text>
      </View>

      {/* 分隔 */}
      <View className="w-full flex items-center gap-3 my-7">
        <View className="flex-1" style={{ height: '1px', backgroundColor: COLOR.border }} />
        <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>或</Text>
        <View className="flex-1" style={{ height: '1px', backgroundColor: COLOR.border }} />
      </View>

      {/* 微信一键登录 */}
      <View
        className="w-full rounded-2xl py-3 flex items-center justify-center gap-2 btn-press"
        style={{
          backgroundColor: COLOR.white,
          border: `2px solid ${COLOR.wechat}`,
          boxShadow: SHADOW_CARD,
        }}
        onClick={onWeappLogin}
      >
        <View
          className="i-mdi-wechat"
          style={{ width: '20px', height: '20px', color: COLOR.wechat }}
        />
        <Text className="text-sm font-bold" style={{ color: COLOR.wechat }}>
          微信一键登录
        </Text>
      </View>

      {/* 开发模式快捷登录 */}
      {IS_DEV && (
        <>
          <View className="w-full flex items-center gap-3 my-6">
            <View className="flex-1" style={{ height: '1px', backgroundColor: COLOR.border }} />
            <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>开发调试</Text>
            <View className="flex-1" style={{ height: '1px', backgroundColor: COLOR.border }} />
          </View>
          <View
            className="w-full rounded-2xl py-3 flex items-center justify-center"
            style={{ backgroundColor: COLOR.primarySoft }}
            onClick={() => useAuthStore.getState().devLogin()}
          >
            <Text className="text-sm font-bold" style={{ color: COLOR.primary }}>
              免登录进入（开发模式）
            </Text>
          </View>
        </>
      )}
    </View>
  );
}
