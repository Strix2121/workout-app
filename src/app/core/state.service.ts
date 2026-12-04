import { Injectable, OnDestroy, effect, signal } from '@angular/core';
import { AppState } from './models';
import { defaultState } from './defaults';
import { iso } from './utils';

export const KEY = 'ali-shahidah-v1';

function migrate(d: any): AppState {
  if (!d || typeof d !== 'object') return defaultState();

  const base = defaultState();
  d.week = Number.isFinite(d.week) && d.week >= 1 ? d.week : 1;
  d.goal = Number.isFinite(d.goal) && d.goal > 0 ? d.goal : base.goal;
  d.meals = d.meals && typeof d.meals === 'object' && !Array.isArray(d.meals) ? d.meals : {};

  d.days = Array.isArray(d.days) ? d.days : base.days;
  d.days.forEach((y: any) => {
    y.e = Array.isArray(y.e) ? y.e : [];
    y.e.forEach((x: any) => {
      if (!x.wk || typeof x.wk !== 'object') {
        const w = Array.isArray(x.w) ? x.w : [];
        x.wk = { 1: { w: w.slice(), q: Array.isArray(x.q) ? x.q : w.map(() => ''), d: Array.isArray(x.d) ? x.d : [] } };
        delete x.w;
        delete x.q;
        delete x.d;
      }
    });
  });
  return d as AppState;
}

export const hasData = (x: AppState) =>
  Object.keys(x.meals || {}).length > 0 ||
  x.days.some(d => d.e.some(e => Object.values(e.wk || {}).some(o => (o.w || []).some(Boolean))));

@Injectable({ providedIn: 'root' })
export class StateService implements OnDestroy {
  readonly state = signal<AppState>(this.load());
  snapshot: AppState | null = null;
  snapshotDate = '';
  restRemaining = signal<number | null>(null);
  sessionElapsed = signal(0);
  sessionRunning = signal(false);
  private restTimer: number | null = null;
  private sessionTimer: number | null = null;
  private audioContext: AudioContext | null = null;

  constructor() {
    try {
      const r = localStorage.getItem(KEY + '-snap');
      if (r) { const d = JSON.parse(r); if (d?.days && d?.meals) this.snapshot = d; }
      this.snapshotDate = localStorage.getItem(KEY + '-sd') || '';
    } catch {}
    effect(() => this.persist(this.state()));
    this.restoreSession();
  }

  ngOnDestroy() {
    this.clearRestTimer();
    this.clearSessionTimer();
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

  startWorkout() {
    if (this.sessionRunning()) return;
    const elapsed = this.sessionElapsed();
    this.sessionRunning.set(true);
    this.update(s => { s.ses = { st: Date.now(), acc: elapsed, run: true }; });
    this.startSessionTimer();
  }

  finishWorkout() {
    if (!this.sessionRunning()) return;
    const elapsed = this.getSessionElapsed();
    const seconds = Math.max(0, Math.round(elapsed));
    this.sessionRunning.set(false);
    this.sessionElapsed.set(seconds);
    this.clearSessionTimer();
    this.update(s => {
      s.ses = null;
      s.dur ??= {};
      s.dur[iso(new Date())] = (s.dur[iso(new Date())] || 0) + seconds;
    });
  }

  startRest(minutes: number) {
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    this.clearRestTimer();
    this.restRemaining.set(Math.round(minutes * 60));
    if (typeof window === 'undefined') return;
    this.restTimer = window.setInterval(() => {
      const next = (this.restRemaining() ?? 0) - 1;
      if (next <= 0) {
        this.restRemaining.set(null);
        this.clearRestTimer();
        this.restFinished();
      } else {
        this.restRemaining.set(next);
      }
    }, 1000);
  }

  addRest(seconds: number) {
    if (this.restRemaining() === null) return;
    this.restRemaining.set(this.restRemaining()! + seconds);
  }

  skipRest() {
    this.restRemaining.set(null);
    this.clearRestTimer();
  }

  formatSeconds(seconds: number) {
    const total = Math.max(0, Math.round(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  private getSessionElapsed() {
    const s = this.state().ses;
    if (!this.sessionRunning() || !s) return this.sessionElapsed();
    return s.acc + (Date.now() - s.st) / 1000;
  }

  private restoreSession() {
    const ses = this.state().ses;
    if (!ses?.run) {
      this.sessionRunning.set(false);
      this.sessionElapsed.set(ses?.acc || 0);
      return;
    }
    this.sessionElapsed.set(ses.acc + Math.max(0, (Date.now() - ses.st) / 1000));
    this.sessionRunning.set(true);
    this.startSessionTimer();
  }

  private startSessionTimer() {
    this.clearSessionTimer();
    if (typeof window === 'undefined') return;
    this.sessionTimer = window.setInterval(() => {
      this.sessionElapsed.set(Math.round(this.getSessionElapsed()));
    }, 1000);
  }

  private clearRestTimer() {
    if (this.restTimer !== null && typeof window !== 'undefined') window.clearInterval(this.restTimer);
    this.restTimer = null;
  }

  private clearSessionTimer() {
    if (this.sessionTimer !== null && typeof window !== 'undefined') window.clearInterval(this.sessionTimer);
    this.sessionTimer = null;
  }

  private restFinished() {
    try {
      if (navigator.vibrate) navigator.vibrate([160, 80, 160]);
      if (typeof AudioContext !== 'undefined') {
        this.audioContext ??= new AudioContext();
        const ctx = this.audioContext;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.frequency.value = 880;
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.25);
      }
    } catch {}
  }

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