/**
 * 全局设计常量（柔雾玫瑰主题）
 *
 * Tailwind 语义类（bg-primary 等）覆盖不到的渐变、阴影、rgba 场景，
 * 统一从这里取常量写 inline style，避免任意值类名（小程序不兼容）。
 */

/* ---------- 渐变 ---------- */

/** 主视觉卡渐变（玫瑰） */
export const GRADIENT_HERO =
  'linear-gradient(135deg, #E17A93 0%, #C25472 52%, #A84565 100%)';

/** 主按钮渐变 */
export const GRADIENT_BUTTON =
  'linear-gradient(135deg, #D96D85 0%, #C25472 100%)';

/** 用户页头部渐变 */
export const GRADIENT_PROFILE =
  'linear-gradient(160deg, #E17A93 0%, #C25472 60%, #A84565 100%)';

/** 记录页头部渐变 */
export const GRADIENT_PAGE_HEAD =
  'linear-gradient(150deg, #F9E8ED 0%, #FAF6F4 78%)';

/* ---------- 阴影 ---------- */

/** 普通卡片阴影 */
export const SHADOW_CARD =
  '0 4px 16px rgba(194, 84, 114, 0.07), 0 1px 3px rgba(51, 39, 43, 0.04)';

/** 浮动元素阴影 */
export const SHADOW_FLOAT =
  '0 10px 28px rgba(194, 84, 114, 0.30)';

/** 柔和小阴影 */
export const SHADOW_SOFT =
  '0 2px 10px rgba(194, 84, 114, 0.12)';

/* ---------- 色值（inline rgba / svg / 图标显式色用） ---------- */

export const COLOR = {
  primary: '#C25472',
  primaryDeep: '#A84565',
  primarySoft: '#F9E8ED',
  foreground: '#33272B',
  mutedForeground: '#9B8A8F',
  border: '#F1E4E4',
  background: '#FAF6F4',
  white: '#FFFFFF',

  /* 周期状态色 */
  period: '#D9536C',
  predict: '#F2C4CE',
  ovulation: '#7B9FD4',
  safe: '#83C7A5',
  fertile: '#DFA85E',

  /* 痛经等级 */
  painMild: '#F0B95E',
  painModerate: '#E88B5E',
  painSevere: '#E05252',

  /* 情绪 */
  moodHappy: '#F5B841',
  moodCalm: '#7FB99E',
  moodSad: '#7B9FD4',
  moodAnxious: '#B58AD9',
  moodIrritable: '#E05252',
} as const;

/** 周期阶段 → 展示文案（与 cycle-utils 的 phase 对应，含图标类名） */
export const PHASE_META: Record<string, { label: string; color: string; icon: string }> = {
  period: { label: '经期', color: COLOR.period, icon: 'i-lucide-droplet' },
  follicular: { label: '卵泡期', color: COLOR.fertile, icon: 'i-lucide-sprout' },
  ovulation: { label: '排卵期', color: COLOR.ovulation, icon: 'i-lucide-sparkles' },
  luteal: { label: '黄体期', color: '#C98BA5', icon: 'i-lucide-moon' },
  safe: { label: '安全期', color: COLOR.safe, icon: 'i-lucide-leaf' },
  unknown: { label: '待记录', color: COLOR.mutedForeground, icon: 'i-lucide-circle-dashed' },
};
