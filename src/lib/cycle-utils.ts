/**
 * 周期阶段计算工具
 */

export type CyclePhase = 'period' | 'follicular' | 'ovulation' | 'luteal' | 'safe' | 'unknown';

export interface DayInfo {
  date: string;
  phase: CyclePhase;
  isPeriod: boolean;
  isPredictedPeriod: boolean;
  isOvulation: boolean;
  isFertile: boolean;
  isSafe: boolean;
  cycleDay?: number;
}

/** 本地时区 YYYY-MM-DD（toISOString 是 UTC 格式化，东八区凌晨 0-8 点会返回前一天） */
function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

function daysBetween(a: string, b: string): number {
  const msA = new Date(a + 'T00:00:00').getTime();
  const msB = new Date(b + 'T00:00:00').getTime();
  return Math.round((msB - msA) / 86400000);
}

/** 日历法平均周期的合理长度窗口（天），超出窗口的周期间隔不参与平均 */
export const MIN_CYCLE_LENGTH = 20;
export const MAX_CYCLE_LENGTH = 45;

/**
 * 预测下一次经期开始日：从最近周期开始日起按平均周期步进滚动，
 * 返回第一个不早于 todayDate 的预测开始日；旧数据造成的过期预测自动向后滚动，
 * 保证「距下次经期」恒不为负。
 */
export function predictNextPeriodStart(
  latestStartDate: string,
  avgCycleLength: number,
  todayDate: string,
): string {
  const step = Math.max(1, Math.round(avgCycleLength));
  let predicted = addDays(latestStartDate, step);
  while (daysBetween(todayDate, predicted) < 0) {
    predicted = addDays(predicted, step);
  }
  return predicted;
}

interface CycleData {
  cycles: { start_date: string; end_date: string | null }[];
  avgCycleLength: number | null;
  avgPeriodLength: number;
}

export function getDayInfo(
  date: string,
  cycleData: CycleData,
): DayInfo {
  const { cycles, avgCycleLength, avgPeriodLength } = cycleData;
  const today = toDateStr(new Date());

  // Check if in actual period
  for (const c of cycles) {
    const end = c.end_date || addDays(c.start_date, avgPeriodLength - 1);
    if (date >= c.start_date && date <= end) {
      const day = daysBetween(c.start_date, date) + 1;
      return { date, phase: 'period', isPeriod: true, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: false, cycleDay: day };
    }
  }

  // Predicted next period
  if (cycles.length >= 2 && avgCycleLength) {
    const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
    const latest = sorted[sorted.length - 1];
    const predictedStart = predictNextPeriodStart(latest.start_date, avgCycleLength, today);
    const predictedEnd = addDays(predictedStart, avgPeriodLength - 1);

    if (date >= predictedStart && date <= predictedEnd) {
      return { date, phase: 'period', isPeriod: false, isPredictedPeriod: true, isOvulation: false, isFertile: false, isSafe: false };
    }

    // Ovulation: 14 days before predicted period
    const ovulationDate = addDays(predictedStart, -14);
    const fertileStart = addDays(ovulationDate, -5);
    const fertileEnd = addDays(ovulationDate, 4);

    if (date === ovulationDate) {
      return { date, phase: 'ovulation', isPeriod: false, isPredictedPeriod: false, isOvulation: true, isFertile: true, isSafe: false };
    }
    if (date >= fertileStart && date <= fertileEnd) {
      return { date, phase: 'ovulation', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: true, isSafe: false };
    }

    // 卵泡期：经期结束到易孕窗口开始（日历法上属相对安全期）
    const latestEnd = latest.end_date || addDays(latest.start_date, avgPeriodLength - 1);
    if (date > latestEnd && date < fertileStart) {
      return { date, phase: 'follicular', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: true };
    }
    // 黄体期：易孕窗口结束到下次预测经期开始（同样属相对安全期）
    if (date > fertileEnd && date < predictedStart) {
      return { date, phase: 'luteal', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: true };
    }
  }

  return { date, phase: 'unknown', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: false };
}

export function getPhaseLabel(phase: CyclePhase): string {
  switch (phase) {
    case 'period': return '经期';
    case 'follicular': return '卵泡期';
    case 'ovulation': return '排卵期';
    case 'luteal': return '黄体期';
    case 'safe': return '安全期';
    default: return '';
  }
}

/**
 * 预测可信度提示：仅 1 条记录时引导继续记录；近两次周期长度差 >7 天时
 * 提示「预测仅供参考」。其余场景不显示。
 */
export interface PredictionHint {
  show: boolean;
  text: string;
}

export function getPredictionHint(
  cycles: { start_date: string }[],
  hasPrediction: boolean,
): PredictionHint {
  const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
  if (hasPrediction && sorted.length >= 3) {
    const last = daysBetween(sorted[sorted.length - 2].start_date, sorted[sorted.length - 1].start_date);
    const prev = daysBetween(sorted[sorted.length - 3].start_date, sorted[sorted.length - 2].start_date);
    const inWindow = (n: number) => n >= MIN_CYCLE_LENGTH && n <= MAX_CYCLE_LENGTH;
    if (inWindow(last) && inWindow(prev) && Math.abs(last - prev) > 7) {
      return { show: true, text: '近期周期波动较大，预测仅供参考' };
    }
  }
  if (!hasPrediction && sorted.length === 1) {
    return { show: true, text: '再记录一次经期，解锁周期预测' };
  }
  return { show: false, text: '' };
}

/**
 * 预测置信度量化：基于 20-45 天窗口内全部周期间隔的标准差，
 * 输出「预测误差约 ±X 天」。有效样本 <3 时返回 null（样本不足不承诺精度）。
 */
export function getPredictionConfidence(cycles: { start_date: string }[]): { days: number; note: string } | null {
  const sorted = [...cycles].sort((a, b) => a.start_date.localeCompare(b.start_date));
  const lengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const d = daysBetween(sorted[i - 1].start_date, sorted[i].start_date);
    if (d >= MIN_CYCLE_LENGTH && d <= MAX_CYCLE_LENGTH) lengths.push(d);
  }
  if (lengths.length < 3) return null;
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const sd = Math.sqrt(lengths.reduce((a, b) => a + (b - mean) * (b - mean), 0) / lengths.length);
  const days = Math.max(1, Math.round(sd));
  const note =
    days <= 2
      ? `你的周期很规律，预测误差约 ±${days} 天`
      : `预测误差约 ±${days} 天，坚持记录会更准`;
  return { days, note };
}

/**
 * 连续记录天数（streak）：按症状记录日期去重从今天（或宽限到昨天）向前数，
 * 中断即清零。调用方需先剔除示例行，示例不计入真实坚持。
 */
export function computeStreakDays(recordDates: string[], today: string): number {
  const set = new Set(recordDates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  if (!set.has(cursor)) return 0;
  let n = 0;
  while (set.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/**
 * 阶段视觉映射：每个周期阶段绑定一个语义色与渐变（色值跨主题恒定，
 * 形成稳定的「阶段色彩语言」），unknown/黄体回退主题 hero 渐变。
 */
export interface PhaseStyle {
  label: string;
  icon: string;
  color: string;
  /** 状态卡整体渐变 */
  gradient: string;
  /** 阶段贴心语 */
  tagline: string;
}

/** #RRGGBB → rgba()，用于阶段色的浅底/描边派生（深浅主题自适应） */
export function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  return `rgba(${parseInt(normalized.slice(0, 2), 16)}, ${parseInt(normalized.slice(2, 4), 16)}, ${parseInt(normalized.slice(4, 6), 16)}, ${alpha})`;
}

export function getPhaseStyle(
  phase: CyclePhase,
  mutedForeground: string,
  heroGradient: string,
): PhaseStyle {
  switch (phase) {
    case 'period':
      return {
        label: getPhaseLabel(phase),
        icon: 'i-lucide-droplet',
        color: '#E05A7E',
        gradient: 'linear-gradient(140deg, #E77A98 0%, #E05A7E 48%, #C24B6A 100%)',
        tagline: '多休息，多喝热水，好好爱自己',
      };
    case 'follicular':
      return {
        label: getPhaseLabel(phase),
        icon: 'i-lucide-sprout',
        color: '#E8A45C',
        gradient: 'linear-gradient(140deg, #EFB87E 0%, #E8A45C 48%, #D18C46 100%)',
        tagline: '元气回升，适合安排点轻运动',
      };
    case 'ovulation':
      return {
        label: getPhaseLabel(phase),
        icon: 'i-lucide-sparkles',
        color: '#6E9FD8',
        gradient: 'linear-gradient(140deg, #86AEDE 0%, #6E9FD8 48%, #5A89BE 100%)',
        tagline: '身体信号比较活跃，留意自己的感受',
      };
    case 'luteal':
      return {
        label: getPhaseLabel(phase),
        icon: 'i-lucide-moon',
        color: '#A48BC9',
        gradient: 'linear-gradient(140deg, #B49DD6 0%, #A48BC9 48%, #8F73B4 100%)',
        tagline: '情绪可能有些波动，这很正常',
      };
    case 'safe':
      return {
        label: getPhaseLabel(phase),
        icon: 'i-lucide-leaf',
        color: '#7FC9A3',
        gradient: 'linear-gradient(140deg, #93D3AE 0%, #7FC9A3 48%, #63AF8A 100%)',
        tagline: '平稳的日子，保持好心情',
      };
    default:
      return {
        label: '待记录',
        icon: 'i-lucide-circle-dashed',
        color: mutedForeground,
        gradient: heroGradient,
        tagline: '记录一次经期，解锁智能预测',
      };
  }
}

export { toDateStr, addDays, daysBetween };
