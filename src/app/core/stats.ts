import { AppState, Exercise, Meal } from './models';
import { nn } from './utils';

export interface SetRec { k: number; j: number; w: number; q: number; }

/** كل المجموعات المعلّمة بوزن > 0 لتمرين (مع إمكانية استثناء مجموعة) */
export function dsets(x: Exercise, skK?: number, skJ?: number): SetRec[] {
  const o: SetRec[] = [];
  Object.keys(x.wk || {}).forEach(ks => {
    const k = +ks, r = x.wk[k];
    (r.w || []).forEach((w, j) => {
      if (!r.d || !r.d[j] || (k === skK && j === skJ)) return;
      const W = nn(w);
      if (W > 0) o.push({ k, j, w: W, q: nn((r.q || [])[j]) });
    });
  });
  return o;
}

/** حجم التمرين (وزن × عدات) لكل أسبوع */
export function volByWeek(s: AppState): Record<number, number> {
  const V: Record<number, number> = {};
  s.days.forEach(d => d.e.forEach(x => Object.keys(x.wk || {}).forEach(ks => {
    const k = +ks, r = x.wk[k];
    (r.w || []).forEach((w, j) => {
      if (r.d && r.d[j]) V[k] = (V[k] || 0) + nn(w) * nn((r.q || [])[j]);
    });
  })));
  return V;
}

export const totals = (L: Meal[]) =>
  L.reduce((a, m) => ({ k: a.k + m.k, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }), { k: 0, p: 0, c: 0, f: 0 });