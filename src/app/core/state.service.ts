import { Injectable, effect, signal } from '@angular/core';
import { AppState } from './models';
import { defaultState } from './defaults';
import { iso } from './utils';

export const KEY = 'ali-shahidah-v1';

function migrate(d: any): AppState {
  d.week = d.week || 1;
  d.days.forEach((y: any) => y.e.forEach((x: any) => {
    if (!x.wk) {
      x.wk = { 1: { w: x.w || [], q: x.q || (x.w || []).map(() => ''), d: x.d || [] } };
      delete x.w; delete x.q; delete x.d;
    }
  }));
  return d as AppState;
}

export const hasData = (x: AppState) =>
  Object.keys(x.meals || {}).length > 0 ||
  x.days.some(d => d.e.some(e => Object.values(e.wk || {}).some(o => (o.w || []).some(Boolean))));

@Injectable({ providedIn: 'root' })
export class StateService {
  readonly state = signal<AppState>(this.load());
  snapshot: AppState | null = null;
  snapshotDate = '';

  constructor() {
    try {
      const r = localStorage.getItem(KEY + '-snap');
      if (r) { const d = JSON.parse(r); if (d?.days && d?.meals) this.snapshot = d; }
      this.snapshotDate = localStorage.getItem(KEY + '-sd') || '';
    } catch {}
    effect(() => this.persist(this.state()));
  }

  update(fn: (s: AppState) => void) {
    this.state.update(s => { fn(s); return { ...s }; });
  }

  replace(d: any) { this.state.set(migrate(d)); }

  /* ---- نسخة تلقائية ---- */
  needsRestore() {
    return !!this.snapshot && !hasData(this.state()) && hasData(this.snapshot);
  }
  restoreSnapshot() {
    if (!this.snapshot) return;
    this.replace(JSON.parse(JSON.stringify(this.snapshot)));
    this.snapshot = null;
  }
  backupDue() {
    const s = this.state();
    return hasData(s) && (!s.bk || Date.now() - s.bk > 6048e5);
  }

  /* ---- تراجع ---- */
  saveUndo() { try { localStorage.setItem(KEY + '-undo', JSON.stringify(this.state())); } catch {} }
  hasUndo() { try { return !!localStorage.getItem(KEY + '-undo'); } catch { return false; } }
  undo() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY + '-undo')!);
      if (d?.days && d?.meals) { this.replace(d); localStorage.removeItem(KEY + '-undo'); return true; }
    } catch {}
    return false;
  }
  wipe() { this.saveUndo(); this.state.set(defaultState()); }

  private load(): AppState {
    try {
      const raw = localStorage.getItem(KEY);
      try { return migrate(JSON.parse(raw!)); }
      catch { if (raw) localStorage.setItem(KEY + '-bad', raw); }
    } catch {}
    return defaultState();
  }

  private persist(s: AppState) {
    try {
      s.sv = Date.now();
      const j = JSON.stringify(s);
      localStorage.setItem(KEY, j);
      if (hasData(s)) {
        const d = iso(new Date());
        if (localStorage.getItem(KEY + '-sd') !== d) {
          localStorage.setItem(KEY + '-sd', d);
          localStorage.setItem(KEY + '-snap', j);
        }
      }
    } catch {}
  }
}