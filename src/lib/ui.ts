/**
 * 全局设计常量（薰衣草紫主题）
 *
 * Tailwind 语义类（bg-primary 等）覆盖不到的渐变、阴影、rgba 场景，
 * 统一从这里取常量写 inline style，避免任意值类名（小程序不兼容）。
 */

/* ---------- AI 插画素材（透明 PNG，直接以 Image 引用） ---------- */

export const ILLUSTRATION = {
  /** 首页头部水彩花簇（薰衣草/鸢尾） */
  heroBloom:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/hero-bloom-purple-nobg.png?auth_key=b52b7158f05ee18c8b182a22c10dd55225dabce9bbf7d0455c63ff7372866f19',
  /** 空状态小盆栽（紫陶盆） */
  emptySprout:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/empty-sprout-purple-nobg.png?auth_key=3ab764494f49a38741ab546b4e0c1def0020126ea48c58e4beed9f5749bfc303',
  /** 登录页水彩花束（紫牡丹/薰衣草） */
  loginBouquet:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/login-bouquet-purple-nobg.png?auth_key=82dfcf086fa5d667a2e517ac173584b4781badd00690bffa7df9d506201756d7',
} as const;

/* ---------- 渐变 ---------- */

/** 主视觉卡渐变（丁香紫 → 鸢尾紫） */
export const GRADIENT_HERO =
  'linear-gradient(140deg, #A98CD8 0%, #8B6EC4 48%, #7A5BB5 100%)';

/** 主按钮渐变 */
export const GRADIENT_BUTTON =
  'linear-gradient(135deg, #9C7FD0 0%, #8B6EC4 100%)';

/** 用户页头部渐变 */
export const GRADIENT_PROFILE =
  'linear-gradient(160deg, #A98CD8 0%, #8B6EC4 58%, #6E51A8 100%)';

/** 记录页头部渐变 */
export const GRADIENT_PAGE_HEAD =
  'linear-gradient(150deg, #F0EAFB 0%, #FBF9FE 78%)';

/* ---------- 阴影 ---------- */

/** 普通卡片阴影 */
export const SHADOW_CARD =
  '0 4px 16px rgba(139, 110, 196, 0.1), 0 1px 3px rgba(55, 48, 74, 0.04)';

/** 浮动元素阴影 */
export const SHADOW_FLOAT =
  '0 10px 28px rgba(139, 110, 196, 0.32)';

/** 柔和小阴影 */
export const SHADOW_SOFT =
  '0 2px 10px rgba(139, 110, 196, 0.14)';

/* ---------- 色值（inline rgba / svg / 图标显式色用） ---------- */

export const COLOR = {
  primary: '#8B6EC4',
  primaryDeep: '#6E51A8',
  primarySoft: '#F0EAFB',
  foreground: '#37304A',
  mutedForeground: '#9C94B0',
  border: '#ECE5F6',
  background: '#FBF9FE',
  white: '#FFFFFF',
  cream: '#F3EFF9',
  butter: '#E3C77F',
  wechat: '#07C160',

  /* 周期状态色 */
  period: '#E05A7E',
  predict: '#D9C8F0',
  ovulation: '#6E9FD8',
  safe: '#7FC9A3',
  fertile: '#E8A45C',

  /* 痛经等级 */
  painMild: '#F0B95E',
  painModerate: '#E89A50',
  painSevere: '#E05252',

  /* 情绪 */
  moodHappy: '#F0B95E',
  moodCalm: '#7FC9A3',
  moodSad: '#6E9FD8',
  moodAnxious: '#9B85D9',
  moodIrritable: '#E05252',
} as const;

/** 周期阶段 → 展示文案（与 cycle-utils 的 phase 对应，含图标类名） */
export const PHASE_META: Record<string, { label: string; color: string; icon: string }> = {
  period: { label: '经期', color: COLOR.period, icon: 'i-lucide-droplet' },
  follicular: { label: '卵泡期', color: COLOR.fertile, icon: 'i-lucide-sprout' },
  ovulation: { label: '排卵期', color: COLOR.ovulation, icon: 'i-lucide-sparkles' },
  luteal: { label: '黄体期', color: '#A48BC9', icon: 'i-lucide-moon' },
  safe: { label: '安全期', color: COLOR.safe, icon: 'i-lucide-leaf' },
  unknown: { label: '待记录', color: COLOR.mutedForeground, icon: 'i-lucide-circle-dashed' },
};
