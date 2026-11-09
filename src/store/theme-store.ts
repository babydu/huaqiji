/**
 * 主题状态：切换 / 本地记忆 / 原生 TabBar·导航栏同步
 *
 * - 页面根 View 挂 `theme-${themeKey}` class，子树的 Tailwind 语义类随 CSS 变量整体切换
 * - inline style 场景通过 useTheme() 取当前主题的 JS token（键名与原 @/lib/ui 常量一致）
 * - 原生层（导航栏 / 窗口底色 / TabBar 颜色与图标）由 setTheme 同步，失败静默降级
 */
import Taro from '@tarojs/taro';
import { create } from 'zustand';
import { getTheme, THEMES, type ThemeDefinition, type ThemeKey } from '@/lib/themes';

const STORAGE_KEY = 'bloom-theme';

const isValidThemeKey = (value: unknown): value is ThemeKey =>
  typeof value === 'string' && THEMES.some((theme) => theme.key === value);

const readInitialThemeKey = (): ThemeKey => {
  try {
    const saved = Taro.getStorageSync(STORAGE_KEY);
    if (isValidThemeKey(saved)) return saved;
  } catch {
    // 本地存储读取失败时回退默认主题
  }
  return 'lavender';
};

/** 同步原生导航栏 / 窗口底色 / TabBar（颜色 + 图标），不支持或失败时静默降级 */
const syncNativeChrome = (theme: ThemeDefinition) => {
  try {
    Taro.setNavigationBarColor({
      frontColor: theme.native.navigationBarFrontColor === 'black' ? '#000000' : '#ffffff',
      backgroundColor: theme.native.navigationBarBackgroundColor,
    }).catch(() => undefined);
  } catch {
    // 部分端不支持时静默降级
  }

  try {
    Taro.setBackgroundColor({ backgroundColor: theme.color.background }).catch(() => undefined);
  } catch {
    // ignore
  }

  try {
    Taro.setTabBarStyle({
      backgroundColor: theme.native.tabBackgroundColor,
      color: theme.native.tabColor,
      selectedColor: theme.native.tabSelectedColor,
    }).catch(() => undefined);
  } catch {
    // ignore
  }

  const { tabIcons } = theme.native;
  const items = [
    { index: 0, text: '首页', iconPath: tabIcons.home, selectedIconPath: tabIcons.homeActive },
    { index: 1, text: '记录', iconPath: tabIcons.record, selectedIconPath: tabIcons.recordActive },
    { index: 2, text: '我的', iconPath: tabIcons.profile, selectedIconPath: tabIcons.profileActive },
  ];
  items.forEach((item) => {
    try {
      Taro.setTabBarItem(item).catch(() => undefined);
    } catch {
      // ignore
    }
  });
};

interface ThemeState {
  themeKey: ThemeKey;
  setTheme: (key: ThemeKey) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  themeKey: readInitialThemeKey(),
  setTheme: (key) => {
    set({ themeKey: key });
    try {
      Taro.setStorageSync(STORAGE_KEY, key);
    } catch {
      // 本地存储失败不影响内存态
    }
    syncNativeChrome(getTheme(key));
  },
}));

/** 页面级 hook：返回当前主题全部 token（键名与原 @/lib/ui 常量一致，引用处只改 import） */
export function useTheme() {
  const themeKey = useThemeStore((state) => state.themeKey);
  const setTheme = useThemeStore((state) => state.setTheme);
  const theme = getTheme(themeKey);
  return {
    themeKey,
    theme,
    setTheme,
    ILLUSTRATION: theme.illustration,
    GRADIENT_HERO: theme.gradient.hero,
    GRADIENT_BUTTON: theme.gradient.button,
    GRADIENT_PROFILE: theme.gradient.profile,
    GRADIENT_PAGE_HEAD: theme.gradient.pageHead,
    SHADOW_CARD: theme.shadow.card,
    SHADOW_FLOAT: theme.shadow.float,
    SHADOW_SOFT: theme.shadow.soft,
    COLOR: theme.color,
    PHASE_META: theme.phaseMeta,
  };
}

// 冷启动时按本地记忆恢复原生 Chrome（TabBar / 导航栏 / 窗口底色）
syncNativeChrome(getTheme(useThemeStore.getState().themeKey));
