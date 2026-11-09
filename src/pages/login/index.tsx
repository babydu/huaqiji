import { useEffect, useState } from 'react';
import Taro from '@tarojs/taro';
import { View, Text, Input } from '@tarojs/components';
import { useAuthStore } from '@/store/auth-store';
import { consumeReturnPath } from '@/lib/redirect-to-login';
import { IS_DEV } from '@/presets/env';

type Mode = 'signin' | 'signup';

export default function LoginPage() {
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
    <View className="min-h-screen bg-background flex flex-col items-center px-6 pt-20">
      {/* Logo area */}
      <View className="w-20 h-20 rounded-full flex items-center justify-center mb-6" style={{ backgroundColor: '#FFE8E4' }}>
        <View className="i-lucide-flower-2 w-10 h-10" style={{ color: '#F06B6B' }} />
      </View>

      <Text className="text-2xl font-bold text-foreground mb-2">
        {mode === 'signin' ? '登录' : '注册'}
      </Text>
      <Text className="text-sm text-muted-foreground mb-10">
        {mode === 'signin' ? '欢迎回来' : '创建一个新账号'}
      </Text>

      <View className="w-full bg-card rounded-xl p-4 mb-3" style={{ border: '1px solid #FAD5CE' }}>
        <Input
          className="w-full bg-transparent text-foreground"
          type="text"
          value={username}
          placeholder="用户名"
          placeholderClass="text-muted-foreground"
          onInput={(e) => setUsername(e.detail.value)}
        />
      </View>

      <View className="w-full bg-card rounded-xl p-4 mb-6" style={{ border: '1px solid #FAD5CE' }}>
        <Input
          className="w-full bg-transparent text-foreground"
          password
          value={password}
          placeholder="密码"
          placeholderClass="text-muted-foreground"
          onInput={(e) => setPassword(e.detail.value)}
        />
      </View>

      <View
        className="w-full rounded-xl py-3 flex items-center justify-center"
        style={{ backgroundColor: '#F06B6B' }}
        onClick={onPasswordSubmit}
      >
        <Text className="text-white font-medium">
          {mode === 'signin' ? '登录' : '注册'}
        </Text>
      </View>

      <View
        className="mt-4 py-2"
        onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
      >
        <Text className="text-sm text-primary">
          {mode === 'signin' ? '还没有账号？立即注册' : '已有账号？立即登录'}
        </Text>
      </View>

      <View className="w-full flex items-center gap-3 my-8">
        <View className="flex-1 h-px" style={{ backgroundColor: '#FAD5CE' }} />
        <Text className="text-xs text-muted-foreground">或</Text>
        <View className="flex-1 h-px" style={{ backgroundColor: '#FAD5CE' }} />
      </View>

      <View
        className="w-full bg-card rounded-xl py-3 flex items-center justify-center gap-2"
        style={{ border: '2px solid #07C160' }}
        onClick={onWeappLogin}
      >
        <View className="i-mdi-wechat w-5 h-5 text-wechat" />
        <Text className="text-foreground font-medium">微信一键登录</Text>
      </View>

      {/* 开发模式快捷登录 */}
      {IS_DEV && (
        <>
          <View className="w-full flex items-center gap-3 my-6">
            <View className="flex-1 h-px" style={{ backgroundColor: '#FAD5CE' }} />
            <Text className="text-xs text-muted-foreground">开发调试</Text>
            <View className="flex-1 h-px" style={{ backgroundColor: '#FAD5CE' }} />
          </View>
          <View
            className="w-full bg-secondary rounded-xl py-3 flex items-center justify-center"
            onClick={() => useAuthStore.getState().devLogin()}
          >
            <Text className="text-primary font-medium">免登录进入（开发模式）</Text>
          </View>
        </>
      )}
    </View>
  );
}
