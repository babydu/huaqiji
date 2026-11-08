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

function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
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
    const predictedStart = addDays(latest.start_date, avgCycleLength);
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

    // Safe period: between period end and fertile window, or after fertile window until next period
    const latestEnd = latest.end_date || addDays(latest.start_date, avgPeriodLength - 1);
    if (date > latestEnd && date < fertileStart) {
      return { date, phase: 'safe', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: true };
    }
    if (date > fertileEnd && date < predictedStart) {
      return { date, phase: 'safe', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: true };
    }

    // Follicular phase: between period end and ovulation
    if (date > latestEnd && date < ovulationDate) {
      return { date, phase: 'follicular', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: false };
    }
    // Luteal phase: after ovulation until next predicted period
    if (date > ovulationDate && date < predictedStart) {
      return { date, phase: 'luteal', isPeriod: false, isPredictedPeriod: false, isOvulation: false, isFertile: false, isSafe: false };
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

export { toDateStr, addDays, daysBetween };
