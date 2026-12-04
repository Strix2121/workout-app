import { Component, computed, inject, signal } from '@angular/core';
import { StateService } from '../../core/state.service';
import { I18nService } from '../../core/i18n.service';
import { TrPipe } from '../../core/tr-pipe';
import { Exercise } from '../../core/models';
import { today } from '../../core/utils';
import { GoogleSheetApiService } from '../../core/google-sheet-api.service';

@Component({
  selector: 'app-workout',
  standalone: true,
  imports: [TrPipe],
  template: `
    <button class="add" (click)="saveWorkout()" style="margin-bottom:12px">
      حفظ في Google Sheets
    </button>

    <div class="hero">
      <div>
        <small>{{ 'يوم' | tr }} {{ di() + 1 }} {{ 'من' | tr }} 7</small>
        <input [value]="day().t" (change)="rename($any($event.target).value)">
        <div class="st">
          <span><b>{{ stats().ex }}/{{ day().e.length }}</b> {{ 'تمارين' | tr }}</span>
          <span><b>{{ stats().dn }}/{{ stats().tt }}</b> {{ 'مجموعات' | tr }}</span>
        </div>
      </div>
      <div class="ring">
        <svg width="84" height="84" viewBox="0 0 84 84" style="transform:rotate(-90deg)">
          <circle cx="42" cy="42" r="37.5" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="9"/>
          <circle cx="42" cy="42" r="37.5" fill="none" stroke="#fff" stroke-width="9"
                  stroke-linecap="round"
                  [attr.stroke-dasharray]="C"
                  [attr.stroke-dashoffset]="C * (1 - stats().p)"/>
        </svg>
        <b>{{ stats().pct }}%</b>
      </div>
    </div>

    <div class="card dt" style="margin:0 0 10px;padding:8px 10px">
      <button (click)="sw(-1)">{{ i18n.lang === 'en' ? '‹' : '›' }}</button>
      <b>{{ 'الأسبوع' | tr }} {{ st.state().week }}</b>
      <button (click)="sw(1)">{{ i18n.lang === 'en' ? '›' : '‹' }}</button>
    </div>

    <div class="days">
      @for (d of st.state().days; track $index) {
        <button [class.on]="$index === di()" [class.rest]="!d.e.length" (click)="di.set($index)">
          <b>{{ $index + 1 }}</b>
          <small>{{ d.t }}</small>
        </button>
      }
    </div>

    @if (!day().e.length) {
      <div class="empty">{{ 'يوم راحة' | tr }}</div>
    }

    @for (x of day().e; track $index; let i = $index) {
      @let o = wd(x);
      <div class="ex" [class.fin]="x.s > 0 && o.d.every(isTrue)">
        <div class="eh">
          <span class="n">{{ i + 1 }}</span>
          <h3>{{ x.n | tr }}</h3>
        </div>

        <div class="chips">
          <label class="chip">{{ 'راحة' | tr }}
            <input type="number" step="0.5" min="0" [value]="x.r"
                   (change)="setRest(x, $any($event.target).value)"> {{ 'د' | tr }}
          </label>
          <span class="chip">
            <button (click)="setSets(x, -1)">−</button>
            {{ x.s }} {{ 'مجموعات' | tr }}
            <button (click)="setSets(x, 1)">+</button>
          </span>
        </div>

        <div class="cols">
          <span></span><span>{{ 'الوزن (كغ)' | tr }}</span><span>{{ 'العدات' | tr }}</span><span></span>
        </div>

        @for (w of o.w; track $index; let j = $index) {
          <div class="set" [class.done]="o.d[j]">
            <span>{{ j + 1 }}</span>
            <input type="number" inputmode="decimal" placeholder="0" [value]="w"
                   (change)="setW(x, j, $any($event.target).value)">
            <input type="number" inputmode="numeric" placeholder="0" [value]="o.q[j]"
                   (change)="setQ(x, j, $any($event.target).value)">
            <button class="ok" (click)="toggle(x, j)">✓</button>
          </div>
        }
      </div>
    }
  `,
})
export class Workout {
  st = inject(StateService);
  i18n = inject(I18nService);
  private readonly sheetApi = inject(GoogleSheetApiService);
  di = signal(0);
  C = 2 * Math.PI * 37.5;
  isTrue = (v: boolean) => v;

  saveWorkout() {
    this.sheetApi.save({
      savedAt: new Date().toISOString(),
      week: this.st.state().week,
      days: this.st.state().days,
    }).subscribe({
      next: () => alert('تم الحفظ في Google Sheets'),
      error: () => alert('تعذر الحفظ'),
    });
  }

  day = computed(() => this.st.state().days[this.di()]);

  stats = computed(() => {
    const wk = this.st.state().week;
    let tt = 0, dn = 0, ex = 0;
    for (const x of this.day().e) {
      const n = (x.wk[wk]?.d ?? []).slice(0, x.s).filter(Boolean).length;
      tt += x.s; dn += n;
      if (x.s > 0 && n === x.s) ex++;
    }
    const p = tt ? dn / tt : 0;
    return { tt, dn, ex, p, pct: Math.round(p * 100) };
  });

  /** بيجهّز بيانات الأسبوع الحالي للتمرين (ينسخ من أسبوع سابق إذا ما في) */
  wd(x: Exercise) {
    const wk = this.st.state().week;
    if (!x.wk[wk]) {
      let p = null;
      for (let k = wk - 1; k >= 1; k--) if (x.wk[k]) { p = x.wk[k]; break; }
      x.wk[wk] = { w: p ? p.w.slice() : [], q: p ? p.q.slice() : [], d: [] };
    }
    const o = x.wk[wk];
    while (o.w.length < x.s) { o.w.push(''); o.q.push(''); }
    while (o.w.length > x.s) { o.w.pop(); o.q.pop(); }
    while (o.d.length < x.s) o.d.push(false);
    while (o.d.length > x.s) o.d.pop();
    return o;
  }

  rename(v: string) { this.st.update(s => { s.days[this.di()].t = v || 'يوم'; }); }
  sw(n: number) { this.st.update(s => { s.week = Math.max(1, s.week + n); }); }
  setRest(x: Exercise, v: string) { this.st.update(() => { x.r = +v; }); }
  setW(x: Exercise, j: number, v: string) { this.st.update(() => { this.wd(x).w[j] = v; }); }
  setQ(x: Exercise, j: number, v: string) { this.st.update(() => { this.wd(x).q[j] = v; }); }

  setSets(x: Exercise, d: number) {
    if (x.s + d < 1) return;
    this.st.update(() => { x.s += d; });
  }

  toggle(x: Exercise, j: number) {
    this.st.update(s => {
      const o = this.wd(x);
      o.d[j] = !o.d[j];
      s.tl ??= {};
      const t = today();
      s.tl[t] = Math.max(0, (s.tl[t] || 0) + (o.d[j] ? 1 : -1));
    });
    const o = this.wd(x);
    if (o.d[j]) {
      if (!this.st.sessionRunning()) this.st.startWorkout();
      if (this.st.state().at !== false) this.st.startRest(x.r);
    }
  }
}