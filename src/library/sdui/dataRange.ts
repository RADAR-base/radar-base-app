import { createContext, createElement, startTransition, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/** The period data cards show, chosen with the Day / Week / Month filter. */
export type DataRange = 'day' | 'week' | 'month';

export const DATA_RANGES: DataRange[] = ['day', 'week', 'month'];

// One range for the app: the filter and the cards it drives are siblings, with no shared parent to
// hold it in context.
let current: DataRange = 'day';
/** Whether the participant has picked one, after which a blueprint's default no longer applies. */
let chosen = false;
const listeners = new Set<(range: DataRange) => void>();

export function getDataRange(): DataRange {
  return current;
}

function publish(range: DataRange): void {
  if (range === current) return;
  current = range;
  // The cards follow as a transition, so the filter's own pill moves at once and stays smooth.
  startTransition(() => listeners.forEach((listener) => listener(range)));
}

/** The participant's choice. */
export function setDataRange(range: DataRange): void {
  chosen = true;
  publish(range);
}

/** A blueprint's starting range; ignored once the participant has chosen one. */
export function setDefaultDataRange(range: DataRange): void {
  if (!chosen) publish(range);
}

export function useDataRange(): DataRange {
  const [range, setRange] = useState(current);
  useEffect(() => {
    listeners.add(setRange);
    // It may have changed between render and subscribing.
    setRange(current);
    return () => {
      listeners.delete(setRange);
    };
  }, []);
  return range;
}

// ---------------------------------------------------------------------------
// Earlier periods
// ---------------------------------------------------------------------------

/**
 * How many days, weeks or months back the cards under it look: 0 is the current one. Only a page with
 * period arrows provides it, so the rest of the app always shows the current period and does no work
 * while someone steps back. `null` outside such a page.
 */
export const DataOffsetContext = createContext<number | null>(null);

export function useDataOffset(): number {
  return useContext(DataOffsetContext) ?? 0;
}

/** Under a page with period arrows, where the period before is worth fetching ahead. */
export function useBrowsingPeriods(): boolean {
  return useContext(DataOffsetContext) != null;
}

/** A page's period arrows: how far back it is, and a way to move. */
export const PeriodStepContext = createContext<{ back: number; setBack: (back: number) => void } | null>(null);

/**
 * Holds a page's period for its cards and its filter's arrows (a `DataRangeNode` with `stepper: true`).
 * A new range starts from its current period.
 */
export function PeriodStepProvider({ children }: { children: ReactNode }) {
  const range = useDataRange();
  const [step, setStep] = useState({ range, back: 0 });
  const back = step.range === range ? step.back : 0;
  const value = useMemo(() => ({ back, setBack: (next: number) => setStep({ range, back: Math.min(0, next) }) }), [back, range]);
  return createElement(
    PeriodStepContext.Provider,
    { value },
    createElement(DataOffsetContext.Provider, { value: back }, children),
  );
}

/** The period `offset` back: its first moment, the next period's, and how far its data runs (now, for the current one). */
export function periodOf(range: DataRange, back: number, now = new Date()): { start: Date; end: Date; until: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  let start: Date;
  let end: Date;
  if (range === 'day') {
    start = new Date(y, m, d + back);
    end = new Date(y, m, d + back + 1);
  } else if (range === 'week') {
    // Weeks start on Monday, as their labels run M–S.
    const monday = d - ((now.getDay() + 6) % 7);
    start = new Date(y, m, monday + back * 7);
    end = new Date(y, m, monday + back * 7 + 7);
  } else {
    start = new Date(y, m + back, 1);
    end = new Date(y, m + back + 1, 1);
  }
  return { start, end, until: back === 0 ? now : new Date(end.getTime() - 1) };
}

// ---------------------------------------------------------------------------
// Per-range props
// ---------------------------------------------------------------------------

export function isDataRange(value: unknown): value is DataRange {
  return typeof value === 'string' && (DATA_RANGES as string[]).includes(value);
}

/** A prop written per range: `{ "day": …, "week": …, "month": … }`. */
export function isRanged(value: unknown): value is Partial<Record<DataRange, unknown>> {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    DATA_RANGES.some((range) => range in (value as object))
  );
}

/** The props a data card may write per range. */
const RANGED_KEYS = [
  'values',
  'value',
  'target',
  'title',
  'description',
  'labels',
  'summary',
  'periodLabel',
  'highlight',
  'reference',
  'usualRange',
  'stages',
  'barColor',
  'sleepScore',
  // The stress level card's calm time, its calmest stretch and the reading's time.
  'calm',
  'calmest',
  'time',
  // The sleep card's nights (its Week and Month rows).
  'nights',
] as const;

/**
 * The node with each per-range prop replaced by the current range's entry, so a card reads its
 * props as before. A range the blueprint leaves out falls back to `week`, then to any entry.
 */
export function useRangedNode<T extends Record<string, unknown>>(node: T): T {
  const range = useDataRange();
  return useMemo(() => {
    let resolved: T | null = null;
    for (const key of RANGED_KEYS) {
      const prop = node[key];
      if (!isRanged(prop)) continue;
      resolved ??= { ...node };
      (resolved as Record<string, unknown>)[key] =
        prop[range] ?? prop.week ?? Object.values(prop)[0];
    }
    return resolved ?? node;
  }, [node, range]);
}
