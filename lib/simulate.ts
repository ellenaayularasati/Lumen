import { parseAmount } from "./money";
import type { SimFactor, SimOption, SimulatorState } from "./schemas";

// Scoring for the lifestyle simulator. Everything here uses only the numbers and
// ratings the person typed in; nothing is looked up or invented.

export const FACTOR_LABELS: Record<SimFactor, { title: string; help: string }> = {
  money: { title: "Money left over", help: "Take-home pay minus living costs" },
  time: { title: "Time", help: "Work hours plus commuting each week" },
  stress: { title: "Stress", help: "How demanding the job feels" },
  family: { title: "Near your people", help: "Close to family and friends" },
  growth: { title: "Career growth", help: "Room to learn and move up" },
};

const WEIGHT = { low: 1, medium: 2, high: 3 } as const;

export function remaining(option: SimOption): number | null {
  const pay = parseAmount(option.pay);
  const costs = parseAmount(option.costs);
  if (pay === null || costs === null) return null;
  return pay - costs;
}

/** Hours a week spent on work plus a five-day return commute. */
export function weeklyHours(option: SimOption): number | null {
  const hours = option.hours.trim() === "" ? null : Number(option.hours);
  const commute = option.commute.trim() === "" ? null : Number(option.commute);
  if (hours === null || !Number.isFinite(hours)) return null;
  const commuteHours = commute !== null && Number.isFinite(commute) ? (commute * 2 * 5) / 60 : 0;
  return Math.round((hours + commuteHours) * 10) / 10;
}

/** A value per option where higher is better, or null when not filled in. */
function factorValue(option: SimOption, factor: SimFactor): number | null {
  switch (factor) {
    case "money":
      return remaining(option);
    case "time": {
      const h = weeklyHours(option);
      return h === null ? null : -h;
    }
    case "stress":
      return option.stress === "" ? null : { low: 3, medium: 2, high: 1 }[option.stress];
    case "family":
      return option.family === "" ? null : { yes: 3, partly: 2, no: 1 }[option.family];
    case "growth":
      return option.growth === "" ? null : { low: 1, medium: 2, high: 3 }[option.growth];
  }
}

export type FactorResult = {
  factor: SimFactor;
  /** Indexes of the options that do best; empty when tied or incomplete. */
  winners: number[];
  complete: boolean;
};

export type Comparison = {
  factors: FactorResult[];
  /** Index of the option the weighting leans toward, or null if too close or not enough data. */
  leader: number | null;
  close: boolean;
  missing: SimFactor[];
};

export function compare(state: SimulatorState): Comparison {
  const { options, weights } = state;
  const scores = options.map(() => 0);
  let totalWeight = 0;
  const factors: FactorResult[] = [];
  const missing: SimFactor[] = [];

  for (const factor of Object.keys(FACTOR_LABELS) as SimFactor[]) {
    const values = options.map((o) => factorValue(o, factor));
    if (values.some((v) => v === null)) {
      factors.push({ factor, winners: [], complete: false });
      missing.push(factor);
      continue;
    }
    const nums = values as number[];
    const max = Math.max(...nums);
    const min = Math.min(...nums);
    if (max === min) {
      factors.push({ factor, winners: [], complete: true });
      continue;
    }
    const weight = WEIGHT[weights[factor]];
    totalWeight += weight;
    nums.forEach((v, i) => {
      scores[i] += weight * ((v - min) / (max - min));
    });
    factors.push({ factor, winners: nums.flatMap((v, i) => (v === max ? [i] : [])), complete: true });
  }

  if (totalWeight === 0) return { factors, leader: null, close: false, missing };
  const ranked = scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s);
  const close = ranked[0].s - ranked[1].s < totalWeight * 0.12;
  return { factors, leader: close ? null : ranked[0].i, close, missing };
}
