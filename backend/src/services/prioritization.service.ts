export interface OperationalPriority {
  score: number;
  tier: 'CRITICAL_HIGH' | 'ELEVATED' | 'STANDARD';
  label: string;
  disclaimer: string;
}

const URGENCY_BASE: Record<string, number> = {
  CRITICAL: 70,
  URGENT: 45,
  NORMAL: 20,
};

/**
 * Operational coordination sorting helper based on urgency, units needed, and elapsed wait time.
 * Explicitly operational only — never a substitute for clinical medical triage.
 */
export function computeOperationalPriority(params: {
  urgency: string;
  unitsRequired: number;
  createdAt: string;
  status: string;
}): OperationalPriority {
  if (params.status === 'COMPLETED' || params.status === 'CANCELLED') {
    return {
      score: 0,
      tier: 'STANDARD',
      label: params.status === 'COMPLETED' ? 'Closed (Completed)' : 'Closed (Cancelled)',
      disclaimer: 'Operational sorting only; not medical triage advice.',
    };
  }

  const base = URGENCY_BASE[params.urgency] ?? 20;
  const unitsBonus = Math.min(15, Math.max(0, (params.unitsRequired - 1) * 4));
  const createdMs = new Date(params.createdAt.replace(' ', 'T') + (params.createdAt.endsWith('Z') ? '' : 'Z')).getTime();
  const hoursElapsed = Number.isNaN(createdMs)
    ? 0
    : Math.max(0, (Date.now() - createdMs) / (1000 * 60 * 60));
  const ageBonus = Math.min(15, Math.round(hoursElapsed * 2));

  const score = Math.min(100, base + unitsBonus + ageBonus);
  const tier =
    score >= 70 ? 'CRITICAL_HIGH' : score >= 45 ? 'ELEVATED' : 'STANDARD';
  const label =
    tier === 'CRITICAL_HIGH'
      ? 'Immediate Coordination'
      : tier === 'ELEVATED'
        ? 'High Coordination'
        : 'Standard Coordination';

  return {
    score,
    tier,
    label,
    disclaimer: 'Operational sorting only; not medical triage advice.',
  };
}
