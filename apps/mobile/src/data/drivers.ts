/**
 * Which habits change the risk of one cause of death, ranked by how far
 * apart their levels are in the model. A habit counts for a cause when the
 * evidence table has a relative risk for that cause, or an all-cause risk
 * that the model applies to every cause. The numbers shown come from the
 * source rows as the papers report them.
 */
import type { EvidenceBundle, RiskRow, Sex } from '@vitalic/engine';
import rows from '@vitalic/evidence/bundles/sources.json';
import { isModelFactor, REFERENCE } from './factors';
import type { ModelFactor, SourceRow } from './factors';

/**
 * One relative risk as shown: the paper's numbers when the source row has
 * them, otherwise the model's (road risks are worked out from death counts
 * per kilometre, which the source sheet shows).
 */
export interface DriverRisk {
  level: string;
  rr: number;
  low: number | null;
  high: number | null;
  row: SourceRow | undefined;
}

export interface Driver {
  factor: ModelFactor;
  chapter: string;
  /** True when the studies measured this cause; false when an all-cause risk stands in. */
  specific: boolean;
  /** The level with the largest difference from the comparison level. */
  strongest: DriverRisk;
  /** The user's own level, when it has a row. */
  mine: DriverRisk | null;
  /** The user's level is the comparison level, so their relative risk is 1. */
  atReference: boolean;
  /** Largest log relative risk between two levels in the model, for ranking. */
  spread: number;
}

const byId = new Map((rows as SourceRow[]).map((r) => [r.id, r]));

function riskOf(r: RiskRow): DriverRisk {
  const row = byId.get(r.risk.sourceId);
  if (row && row.rr !== null) return { level: r.level, rr: row.rr, low: row.low, high: row.high, row };
  return { level: r.level, rr: r.risk.rr, low: r.risk.low, high: r.risk.high, row };
}

export function driversFor(bundle: EvidenceBundle, cause: string, sex: Sex, levelOf: (factor: string) => string | null): Driver[] {
  const out: Driver[] = [];
  for (const f of bundle.factors) {
    if (!isModelFactor(f.id)) continue;
    const rows = f.risks.filter((r) => !r.sex || r.sex === sex);
    const own = rows.filter((r) => r.cause === cause);
    const used = own.length ? own : rows.filter((r) => r.cause === '*');
    if (used.length === 0) continue;
    // Levels without a row sit at relative risk 1, so the spread runs from 1 to the farthest row.
    const logs = [0, ...used.map((r) => Math.log(r.risk.rr))];
    const spread = Math.max(...logs) - Math.min(...logs);
    const strongestRow = used.reduce((best, r) => (Math.abs(Math.log(r.risk.rr)) > Math.abs(Math.log(best.risk.rr)) ? r : best));
    const level = levelOf(f.id);
    const mineRow = level ? used.find((r) => r.level === level) : undefined;
    // Fruit and vegetables are reported per 200 g, so no row belongs to one level.
    const perAmount = REFERENCE[f.id] === null;
    out.push({
      factor: f.id,
      chapter: f.chapter,
      specific: own.length > 0,
      strongest: riskOf(strongestRow),
      mine: !perAmount && mineRow ? riskOf(mineRow) : null,
      atReference: !perAmount && level !== null && level === REFERENCE[f.id],
      spread,
    });
  }
  return out.filter((d) => d.spread > 0.01).sort((a, b) => b.spread - a.spread);
}
