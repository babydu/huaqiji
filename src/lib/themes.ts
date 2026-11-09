/**
 * 五套主题定义（花期记）
 *
 * 三层联动：
 * 1. CSS 变量层：app.css 中 .theme-{key} 覆盖语义变量，Tailwind 语义类自动跟随
 * 2. JS 样式层：本文件 gradient / shadow / color / phaseMeta，供 inline style 使用
 * 3. 资产层：illustration 插画 + TabBar 原生图标（下方 import 的 PNG）
 */
import homeLavender from '@/assets/tabbar/lavender/house.png';
import homeLavenderActive from '@/assets/tabbar/lavender/house-active.png';
import recordLavender from '@/assets/tabbar/lavender/calendar-days.png';
import recordLavenderActive from '@/assets/tabbar/lavender/calendar-days-active.png';
import profileLavender from '@/assets/tabbar/lavender/user-round.png';
import profileLavenderActive from '@/assets/tabbar/lavender/user-round-active.png';

import homeSage from '@/assets/tabbar/sage/house.png';
import homeSageActive from '@/assets/tabbar/sage/house-active.png';
import recordSage from '@/assets/tabbar/sage/calendar-days.png';
import recordSageActive from '@/assets/tabbar/sage/calendar-days-active.png';
import profileSage from '@/assets/tabbar/sage/user-round.png';
import profileSageActive from '@/assets/tabbar/sage/user-round-active.png';

import homeBlue from '@/assets/tabbar/blue/house.png';
import homeBlueActive from '@/assets/tabbar/blue/house-active.png';
import recordBlue from '@/assets/tabbar/blue/calendar-days.png';
import recordBlueActive from '@/assets/tabbar/blue/calendar-days-active.png';
import profileBlue from '@/assets/tabbar/blue/user-round.png';
import profileBlueActive from '@/assets/tabbar/blue/user-round-active.png';

import homeAmber from '@/assets/tabbar/amber/house.png';
import homeAmberActive from '@/assets/tabbar/amber/house-active.png';
import recordAmber from '@/assets/tabbar/amber/calendar-days.png';
import recordAmberActive from '@/assets/tabbar/amber/calendar-days-active.png';
import profileAmber from '@/assets/tabbar/amber/user-round.png';
import profileAmberActive from '@/assets/tabbar/amber/user-round-active.png';

import homeMidnight from '@/assets/tabbar/midnight/house.png';
import homeMidnightActive from '@/assets/tabbar/midnight/house-active.png';
import recordMidnight from '@/assets/tabbar/midnight/calendar-days.png';
import recordMidnightActive from '@/assets/tabbar/midnight/calendar-days-active.png';
import profileMidnight from '@/assets/tabbar/midnight/user-round.png';
import profileMidnightActive from '@/assets/tabbar/midnight/user-round-active.png';

export type ThemeKey = 'lavender' | 'sage' | 'blue' | 'amber' | 'midnight';

export interface ThemeTabIcons {
  home: string;
  homeActive: string;
  record: string;
  recordActive: string;
  profile: string;
  profileActive: string;
}

export interface ThemeColor {
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  foreground: string;
  mutedForeground: string;
  border: string;
  background: string;
  white: string;
  cream: string;
  butter: string;
  wechat: string;

  /* 周期状态色（五套主题共用，保证语义一致性） */
  period: string;
  predict: string;
  ovulation: string;
  safe: string;
  fertile: string;

  /* 痛经等级 */
  painMild: string;
  painModerate: string;
  painSevere: string;

  /* 情绪 */
  moodHappy: string;
  moodCalm: string;
  moodSad: string;
  moodAnxious: string;
  moodIrritable: string;
}

export interface ThemePhaseMeta {
  label: string;
  color: string;
  icon: string;
}

export interface ThemeDefinition {
  key: ThemeKey;
  name: string;
  description: string;
  isDark: boolean;
  /** 主题选择页色卡球渐变 */
  swatch: string;
  /** 原生导航栏 / TabBar 样式 */
  native: {
    navigationBarBackgroundColor: string;
    /** setNavigationBarColor 的 frontColor 仅支持 black / white */
    navigationBarFrontColor: 'black' | 'white';
    tabBackgroundColor: string;
    tabColor: string;
    tabSelectedColor: string;
    tabIcons: ThemeTabIcons;
  };
  illustration: { heroBloom: string; emptySprout: string; loginBouquet: string };
  gradient: { hero: string; button: string; profile: string; pageHead: string };
  shadow: { card: string; float: string; soft: string };
  color: ThemeColor;
  phaseMeta: Record<string, ThemePhaseMeta>;
}

/* ---------- 五套主题共用部分 ---------- */

const SHARED_STATUS = {
  period: '#E05A7E',
  predict: '#D9C8F0',
  ovulation: '#6E9FD8',
  safe: '#7FC9A3',
  fertile: '#E8A45C',
  painMild: '#F0B95E',
  painModerate: '#E89A50',
  painSevere: '#E05252',
  moodHappy: '#F0B95E',
  moodCalm: '#7FC9A3',
  moodSad: '#6E9FD8',
  moodAnxious: '#9B85D9',
  moodIrritable: '#E05252',
};

const SHARED_MISC = {
  white: '#FFFFFF',
  butter: '#E3C77F',
  wechat: '#07C160',
};

const buildPhaseMeta = (c: ThemeColor, luteal: string): Record<string, ThemePhaseMeta> => ({
  period: { label: '经期', color: c.period, icon: 'i-lucide-droplet' },
  follicular: { label: '卵泡期', color: c.fertile, icon: 'i-lucide-sprout' },
  ovulation: { label: '排卵期', color: c.ovulation, icon: 'i-lucide-sparkles' },
  luteal: { label: '黄体期', color: luteal, icon: 'i-lucide-moon' },
  safe: { label: '安全期', color: c.safe, icon: 'i-lucide-leaf' },
  unknown: { label: '待记录', color: c.mutedForeground, icon: 'i-lucide-circle-dashed' },
});

/* ---------- 插画素材 ---------- */

const LAVENDER_ILLUSTRATION = {
  heroBloom:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/hero-bloom-purple-nobg.png?auth_key=b52b7158f05ee18c8b182a22c10dd55225dabce9bbf7d0455c63ff7372866f19',
  emptySprout:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/empty-sprout-purple-nobg.png?auth_key=3ab764494f49a38741ab546b4e0c1def0020126ea48c58e4beed9f5749bfc303',
  loginBouquet:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/login-bouquet-purple-nobg.png?auth_key=82dfcf086fa5d667a2e517ac173584b4781badd00690bffa7df9d506201756d7',
};

/* ---------- 五套主题 ---------- */

const lavenderTheme: ThemeDefinition = {
  key: 'lavender',
  name: '薰衣草紫',
  description: '轻盈浪漫，默认主题',
  isDark: false,
  swatch: 'linear-gradient(140deg, #A98CD8 0%, #7A5BB5 100%)',
  native: {
    navigationBarBackgroundColor: '#FBF9FE',
    navigationBarFrontColor: 'black',
    tabBackgroundColor: '#FFFFFF',
    tabColor: '#A79FBC',
    tabSelectedColor: '#8B6EC4',
    tabIcons: {
      home: homeLavender,
      homeActive: homeLavenderActive,
      record: recordLavender,
      recordActive: recordLavenderActive,
      profile: profileLavender,
      profileActive: profileLavenderActive,
    },
  },
  illustration: LAVENDER_ILLUSTRATION,
  gradient: {
    hero: 'linear-gradient(140deg, #A98CD8 0%, #8B6EC4 48%, #7A5BB5 100%)',
    button: 'linear-gradient(135deg, #9C7FD0 0%, #8B6EC4 100%)',
    profile: 'linear-gradient(160deg, #A98CD8 0%, #8B6EC4 58%, #6E51A8 100%)',
    pageHead: 'linear-gradient(175deg, #F0EAFB 0%, rgba(240, 234, 251, 0) 30%), #FBF9FE',
  },
  shadow: {
    card: '0 4px 16px rgba(139, 110, 196, 0.1), 0 1px 3px rgba(55, 48, 74, 0.04)',
    float: '0 10px 28px rgba(139, 110, 196, 0.32)',
    soft: '0 2px 10px rgba(139, 110, 196, 0.14)',
  },
  color: {
    primary: '#8B6EC4',
    primaryDeep: '#6E51A8',
    primarySoft: '#F0EAFB',
    foreground: '#37304A',
    mutedForeground: '#9C94B0',
    border: '#ECE5F6',
    background: '#FBF9FE',
    cream: '#F3EFF9',
    ...SHARED_MISC,
    ...SHARED_STATUS,
  },
  phaseMeta: buildPhaseMeta(
    {
      primary: '#8B6EC4',
      primaryDeep: '#6E51A8',
      primarySoft: '#F0EAFB',
      foreground: '#37304A',
      mutedForeground: '#9C94B0',
      border: '#ECE5F6',
      background: '#FBF9FE',
      cream: '#F3EFF9',
      ...SHARED_MISC,
      ...SHARED_STATUS,
    },
    '#A48BC9'
  ),
};

const sageTheme: ThemeDefinition = {
  key: 'sage',
  name: '鼠尾草绿',
  description: '沉静治愈的植物系',
  isDark: false,
  swatch: 'linear-gradient(140deg, #8FB494 0%, #57755E 100%)',
  native: {
    navigationBarBackgroundColor: '#F9FBF7',
    navigationBarFrontColor: 'black',
    tabBackgroundColor: '#FFFFFF',
    tabColor: '#9BAA9C',
    tabSelectedColor: '#6B8F71',
    tabIcons: {
      home: homeSage,
      homeActive: homeSageActive,
      record: recordSage,
      recordActive: recordSageActive,
      profile: profileSage,
      profileActive: profileSageActive,
    },
  },
  illustration: {
    heroBloom:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/hero-bloom-sage-nobg.png?auth_key=fede7d87f9a63f9af4d02d246e05db439848c106e0d9b255fd34d6871c8b0575',
    emptySprout:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/empty-sprout-sage-nobg.png?auth_key=abd4608a21acda2e487d65041f2779aaf21f22d7921bfff2dd4c37ae58bc7da5',
    loginBouquet:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/login-bouquet-sage-nobg.png?auth_key=4b9c29b3a412c83b9a10acab7cf7bed5acf3bc10a0647f2baa4a8a4b9c9e6893',
  },
  gradient: {
    hero: 'linear-gradient(140deg, #8FB494 0%, #6B8F71 48%, #57755E 100%)',
    button: 'linear-gradient(135deg, #7FA485 0%, #6B8F71 100%)',
    profile: 'linear-gradient(160deg, #8FB494 0%, #6B8F71 58%, #4E6B55 100%)',
    pageHead: 'linear-gradient(175deg, #EAF2EB 0%, rgba(234, 242, 235, 0) 30%), #F9FBF7',
  },
  shadow: {
    card: '0 4px 16px rgba(107, 143, 113, 0.1), 0 1px 3px rgba(47, 58, 50, 0.04)',
    float: '0 10px 28px rgba(107, 143, 113, 0.32)',
    soft: '0 2px 10px rgba(107, 143, 113, 0.14)',
  },
  color: {
    primary: '#6B8F71',
    primaryDeep: '#4E6B55',
    primarySoft: '#EAF2EB',
    foreground: '#2F3A32',
    mutedForeground: '#8FA093',
    border: '#E2EAE0',
    background: '#F9FBF7',
    cream: '#F0F4EE',
    ...SHARED_MISC,
    ...SHARED_STATUS,
  },
  phaseMeta: buildPhaseMeta(
    {
      primary: '#6B8F71',
      primaryDeep: '#4E6B55',
      primarySoft: '#EAF2EB',
      foreground: '#2F3A32',
      mutedForeground: '#8FA093',
      border: '#E2EAE0',
      background: '#F9FBF7',
      cream: '#F0F4EE',
      ...SHARED_MISC,
      ...SHARED_STATUS,
    },
    '#7FA08A'
  ),
};

const blueTheme: ThemeDefinition = {
  key: 'blue',
  name: '静谧蓝',
  description: '清爽安稳的雾霭蓝',
  isDark: false,
  swatch: 'linear-gradient(140deg, #84A8CE 0%, #48709E 100%)',
  native: {
    navigationBarBackgroundColor: '#F8FAFD',
    navigationBarFrontColor: 'black',
    tabBackgroundColor: '#FFFFFF',
    tabColor: '#97A5B6',
    tabSelectedColor: '#5B87B8',
    tabIcons: {
      home: homeBlue,
      homeActive: homeBlueActive,
      record: recordBlue,
      recordActive: recordBlueActive,
      profile: profileBlue,
      profileActive: profileBlueActive,
    },
  },
  illustration: {
    heroBloom:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/hero-bloom-blue-nobg.png?auth_key=64ceb407888ead2d48c39f00a4411ad63c549155a4f5f6953ce9098da1aa495f',
    emptySprout:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/empty-sprout-blue-nobg.png?auth_key=5513c498ac6c318636de11a6312b4b577682486b4e6cd59635baf0d7e78b7b27',
    loginBouquet:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/login-bouquet-blue-nobg.png?auth_key=5306ec065f214c564acf832a3db37e4a061ec180b807f63078741700a9d35c87',
  },
  gradient: {
    hero: 'linear-gradient(140deg, #84A8CE 0%, #5B87B8 48%, #48709E 100%)',
    button: 'linear-gradient(135deg, #6F97C4 0%, #5B87B8 100%)',
    profile: 'linear-gradient(160deg, #84A8CE 0%, #5B87B8 58%, #41648D 100%)',
    pageHead: 'linear-gradient(175deg, #E9F0F8 0%, rgba(233, 240, 248, 0) 30%), #F8FAFD',
  },
  shadow: {
    card: '0 4px 16px rgba(91, 135, 184, 0.1), 0 1px 3px rgba(46, 53, 66, 0.04)',
    float: '0 10px 28px rgba(91, 135, 184, 0.32)',
    soft: '0 2px 10px rgba(91, 135, 184, 0.14)',
  },
  color: {
    primary: '#5B87B8',
    primaryDeep: '#41648D',
    primarySoft: '#E9F0F8',
    foreground: '#2E3542',
    mutedForeground: '#8D9AAC',
    border: '#E1E8F1',
    background: '#F8FAFD',
    cream: '#EFF3F8',
    ...SHARED_MISC,
    ...SHARED_STATUS,
  },
  phaseMeta: buildPhaseMeta(
    {
      primary: '#5B87B8',
      primaryDeep: '#41648D',
      primarySoft: '#E9F0F8',
      foreground: '#2E3542',
      mutedForeground: '#8D9AAC',
      border: '#E1E8F1',
      background: '#F8FAFD',
      cream: '#EFF3F8',
      ...SHARED_MISC,
      ...SHARED_STATUS,
    },
    '#7E9BC4'
  ),
};

const amberTheme: ThemeDefinition = {
  key: 'amber',
  name: '落日琥珀',
  description: '温暖明亮的暖阳感',
  isDark: false,
  swatch: 'linear-gradient(140deg, #DCA170 0%, #B06A33 100%)',
  native: {
    navigationBarBackgroundColor: '#FDFAF4',
    navigationBarFrontColor: 'black',
    tabBackgroundColor: '#FFFFFF',
    tabColor: '#B3A78F',
    tabSelectedColor: '#C77F45',
    tabIcons: {
      home: homeAmber,
      homeActive: homeAmberActive,
      record: recordAmber,
      recordActive: recordAmberActive,
      profile: profileAmber,
      profileActive: profileAmberActive,
    },
  },
  illustration: {
    heroBloom:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/hero-bloom-amber-nobg.png?auth_key=eab9bb4ac2618792e8f71e3ae56c485914c9a19c9030d7edc87a6299adb3b087',
    emptySprout:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/empty-sprout-amber-nobg.png?auth_key=b8ab823914d04be85c79ea5e3399464689c338054df0975c2655f8c8e4cfa588',
    loginBouquet:
      'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/login-bouquet-amber-nobg.png?auth_key=a8d51e7fa810cc79fe4495fc4cff3a2ecb59e4cf31e8c98143366a21eb7bb587',
  },
  gradient: {
    hero: 'linear-gradient(140deg, #DCA170 0%, #C77F45 48%, #B06A33 100%)',
    button: 'linear-gradient(135deg, #D2915B 0%, #C77F45 100%)',
    profile: 'linear-gradient(160deg, #DCA170 0%, #C77F45 58%, #A05C2B 100%)',
    pageHead: 'linear-gradient(175deg, #FAEFE2 0%, rgba(250, 239, 226, 0) 30%), #FDFAF4',
  },
  shadow: {
    card: '0 4px 16px rgba(199, 127, 69, 0.12), 0 1px 3px rgba(61, 52, 40, 0.04)',
    float: '0 10px 28px rgba(199, 127, 69, 0.34)',
    soft: '0 2px 10px rgba(199, 127, 69, 0.16)',
  },
  color: {
    primary: '#C77F45',
    primaryDeep: '#A05C2B',
    primarySoft: '#FAEFE2',
    foreground: '#3D3428',
    mutedForeground: '#A89A85',
    border: '#EEE4D4',
    background: '#FDFAF4',
    cream: '#F8F2E8',
    ...SHARED_MISC,
    ...SHARED_STATUS,
  },
  phaseMeta: buildPhaseMeta(
    {
      primary: '#C77F45',
      primaryDeep: '#A05C2B',
      primarySoft: '#FAEFE2',
      foreground: '#3D3428',
      mutedForeground: '#A89A85',
      border: '#EEE4D4',
      background: '#FDFAF4',
      cream: '#F8F2E8',
      ...SHARED_MISC,
      ...SHARED_STATUS,
    },
    '#C99A6A'
  ),
};

const midnightTheme: ThemeDefinition = {
  key: 'midnight',
  name: '墨夜黑',
  description: '深色模式，夜间护眼',
  isDark: true,
  swatch: 'linear-gradient(140deg, #6D5BB8 0%, #2A2440 100%)',
  native: {
    navigationBarBackgroundColor: '#17161F',
    navigationBarFrontColor: 'white',
    tabBackgroundColor: '#1E1D28',
    tabColor: '#6F6B80',
    tabSelectedColor: '#A78BFA',
    tabIcons: {
      home: homeMidnight,
      homeActive: homeMidnightActive,
      record: recordMidnight,
      recordActive: recordMidnightActive,
      profile: profileMidnight,
      profileActive: profileMidnightActive,
    },
  },
  /* 深色主题复用薰衣草紫透明插画，深底上呈现柔和紫调 */
  illustration: LAVENDER_ILLUSTRATION,
  gradient: {
    hero: 'linear-gradient(140deg, #6D5BB8 0%, #55418F 48%, #443473 100%)',
    button: 'linear-gradient(135deg, #8F76E0 0%, #7C63CC 100%)',
    profile: 'linear-gradient(160deg, #4A4066 0%, #3A3352 58%, #2E2942 100%)',
    pageHead: 'linear-gradient(175deg, #262238 0%, rgba(38, 34, 56, 0) 30%), #17161F',
  },
  shadow: {
    card: '0 4px 16px rgba(0, 0, 0, 0.4), 0 1px 3px rgba(0, 0, 0, 0.3)',
    float: '0 10px 28px rgba(0, 0, 0, 0.55)',
    soft: '0 2px 10px rgba(0, 0, 0, 0.45)',
  },
  color: {
    primary: '#8F76E0',
    primaryDeep: '#C0AFF5',
    primarySoft: '#2E2A44',
    foreground: '#ECEAF4',
    mutedForeground: '#8E89A3',
    border: '#33303F',
    background: '#17161F',
    cream: '#2A2836',
    ...SHARED_MISC,
    ...SHARED_STATUS,
  },
  phaseMeta: buildPhaseMeta(
    {
      primary: '#8F76E0',
      primaryDeep: '#C0AFF5',
      primarySoft: '#2E2A44',
      foreground: '#ECEAF4',
      mutedForeground: '#8E89A3',
      border: '#33303F',
      background: '#17161F',
      cream: '#2A2836',
      ...SHARED_MISC,
      ...SHARED_STATUS,
    },
    '#9F8BD9'
  ),
};

export const THEMES: ThemeDefinition[] = [
  lavenderTheme,
  sageTheme,
  blueTheme,
  amberTheme,
  midnightTheme,
];

export const DEFAULT_THEME_KEY: ThemeKey = 'lavender';

export const getTheme = (key: ThemeKey): ThemeDefinition =>
  THEMES.find((theme) => theme.key === key) ?? lavenderTheme;
