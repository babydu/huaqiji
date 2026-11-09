/**
 * 全局设计常量（奶油甜心主题）
 *
 * Tailwind 语义类（bg-primary 等）覆盖不到的渐变、阴影、rgba 场景，
 * 统一从这里取常量写 inline style，避免任意值类名（小程序不兼容）。
 */

/* ---------- AI 插画素材（透明 PNG，直接以 Image 引用） ---------- */

export const ILLUSTRATION = {
  /** 首页头部水彩花簇 */
  heroBloom:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/hero-bloom-nobg.png?auth_key=44188fdbe8d8b557c5e2bb7c50aecf2b658c2347461386baa90dd8375c7ee4d8',
  /** 空状态小盆栽 */
  emptySprout:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/empty-sprout-nobg.png?auth_key=6596079eeae05179a8fb4d2233a5dd71e08f21d6099a05ba1e198c7c3b797afc',
  /** 登录页水彩花束 */
  loginBouquet:
    'https://g.cdn.meoo.host/vpvubarh8w1f/ai-images/login-bouquet-nobg.png?auth_key=49c46bb18a951266136906a3ddaa58d9c430cee748987b60df42fda3e5fd7fe8',
} as const;

/* ---------- 渐变 ---------- */

/** 主视觉卡渐变（蜜桃玫瑰） */
export const GRADIENT_HERO =
  'linear-gradient(140deg, #FFA5BC 0%, #F76D8F 48%, #E9567B 100%)';

/** 主按钮渐变 */
export const GRADIENT_BUTTON =
  'linear-gradient(135deg, #FF7D9C 0%, #E9567B 100%)';

/** 用户页头部渐变 */
export const GRADIENT_PROFILE =
  'linear-gradient(160deg, #FF8FB0 0%, #E9567B 58%, #D63F66 100%)';

/** 记录页头部渐变 */
export const GRADIENT_PAGE_HEAD =
  'linear-gradient(150deg, #FDEDF2 0%, #FFF9F6 78%)';

/* ---------- 阴影 ---------- */

/** 普通卡片阴影 */
export const SHADOW_CARD =
  '0 4px 16px rgba(233, 86, 123, 0.08), 0 1px 3px rgba(74, 53, 64, 0.04)';

/** 浮动元素阴影 */
export const SHADOW_FLOAT =
  '0 10px 28px rgba(233, 86, 123, 0.32)';

/** 柔和小阴影 */
export const SHADOW_SOFT =
  '0 2px 10px rgba(233, 86, 123, 0.14)';

/* ---------- 色值（inline rgba / svg / 图标显式色用） ---------- */

export const COLOR = {
  primary: '#E9567B',
  primaryDeep: '#D63F66',
  primarySoft: '#FDEDF2',
  foreground: '#4A3540',
  mutedForeground: '#B08E99',
  border: '#FBE7E2',
  background: '#FFF9F6',
  white: '#FFFFFF',
  cream: '#FFF4EC',
  butter: '#FFD98E',
  wechat: '#07C160',

  /* 周期状态色 */
  period: '#F0617E',
  predict: '#FCC9D6',
  ovulation: '#85B8F5',
  safe: '#8AD6A8',
  fertile: '#FFB86B',

  /* 痛经等级 */
  painMild: '#FFC069',
  painModerate: '#FF9A62',
  painSevere: '#F45B5B',

  /* 情绪 */
  moodHappy: '#FFC94D',
  moodCalm: '#7FCBA4',
  moodSad: '#85B8F5',
  moodAnxious: '#C99BE8',
  moodIrritable: '#F45B5B',
} as const;

/** 周期阶段 → 展示文案（与 cycle-utils 的 phase 对应，含图标类名） */
export const PHASE_META: Record<string, { label: string; color: string; icon: string }> = {
  period: { label: '经期', color: COLOR.period, icon: 'i-lucide-droplet' },
  follicular: { label: '卵泡期', color: COLOR.fertile, icon: 'i-lucide-sprout' },
  ovulation: { label: '排卵期', color: COLOR.ovulation, icon: 'i-lucide-sparkles' },
  luteal: { label: '黄体期', color: '#C4879F', icon: 'i-lucide-moon' },
  safe: { label: '安全期', color: COLOR.safe, icon: 'i-lucide-leaf' },
  unknown: { label: '待记录', color: COLOR.mutedForeground, icon: 'i-lucide-circle-dashed' },
};
