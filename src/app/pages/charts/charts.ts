import { Component, computed, inject } from '@angular/core';
import { StateService } from '../../core/state.service';
import { I18nService } from '../../core/i18n.service';
import { UiService } from '../../core/ui.service';
import { dsets, totals, volByWeek } from '../../core/stats';
import { addDays, e1rm, pcn, today } from '../../core/utils';

@Component({
  selector: 'app-charts',
  standalone: true,
  template: `
    <div class="card">
      <div class="dt">
        <button (click)="ui.shift(-1)">{{ i18n.lang === 'en' ? '‹' : '›' }}</button>
        <b>{{ ui.dname(date()) }}</b>
        <button (click)="ui.shift(1)">{{ i18n.lang === 'en' ? '›' : '‹' }}</button>
      </div>
    </div>

    <!-- ملخص 7 أيام -->
    <div class="card">
      <h3><i class="bi bi-bar-chart-line section-icon" aria-hidden="true"></i> {{ t('ملخص آخر 7 أيام') }}</h3>
      <div class="kpg">
        @for (k of kpis(); track k.l) {
          <div class="kp"><small>{{ t(k.l) }}</small><b>{{ k.v }}</b><small>{{ k.sb }}</small></div>
        }
      </div>
    </div>

    <!-- أعمدة السعرات -->
    <div class="card">
      <h3>{{ t('آخر 7 أيام') }}</h3>
      <svg class="ch" viewBox="0 0 330 200">
        <line x1="0" x2="330" [attr.y1]="bars().gy" [attr.y2]="bars().gy" stroke="var(--mu)" stroke-dasharray="4"/>
        @for (r of bars().rects; track $index) {
          <rect [attr.x]="r.x" [attr.y]="r.y" width="34" [attr.height]="r.h" [attr.fill]="r.c" rx="3"/>
        }
        @for (tp of bars().tops; track $index) {
          <text [attr.x]="tp.x" [attr.y]="tp.y" text-anchor="middle" font-size="10" font-weight="700" fill="var(--tx)">{{ tp.k || '' }}</text>
        }
        @for (d of bars().days; track $index) {
          <text [attr.x]="d.x" y="190" text-anchor="middle" font-size="10" fill="var(--mu)">{{ d.t }}</text>
        }
      </svg>
      <p class="nt" style="margin-top:0">{{ t('الخط المتقطع هو هدفك اليومي') }} ({{ st.state().goal }} {{ t('سعرة') }}).</p>
    </div>

    <!-- حجم التمرين -->
    <div class="card">
      <h3><i class="bi bi-activity section-icon" aria-hidden="true"></i> {{ t('حجم التمرين الأسبوعي') }}</h3>
      @if (vol().any) {
        <svg class="ch" viewBox="0 0 330 150">
          @for (b of vol().bars; track b.k) {
            <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="vol().bw" [attr.height]="b.h" rx="4" [attr.fill]="b.cur ? 'var(--ac)' : 'var(--ln)'"/>
            <text [attr.x]="b.x + vol().bw / 2" [attr.y]="b.y - 4" text-anchor="middle" font-size="10" font-weight="700" fill="var(--tx)">{{ b.lab }}</text>
            <text [attr.x]="b.x + vol().bw / 2" y="142" text-anchor="middle" font-size="10" fill="var(--mu)">{{ t('أ') }}{{ b.k }}</text>
          }
        </svg>
        <p class="nt" style="margin-top:0">{{ t('الحجم = الوزن × العدات لكل المجموعات اللي علّمتها (كغ)') }}.</p>
      } @else {
        <p class="nt">{{ t('علّم مجموعاتك بعلامة الصح مع الوزن والعدات لتشوف الحجم الأسبوعي') }}.</p>
      }
    </div>

    <!-- تقويم -->
    <div class="card">
      <h3><i class="bi bi-calendar3 section-icon" aria-hidden="true"></i> {{ t('تقويم التمارين') }}</h3>
      <div class="hmg">
        @for (h of heat().hd; track $index) { <small>{{ h }}</small> }
        @for (c of heat().cells; track $index) { <i [class]="'hm l' + c.l">{{ c.d }}</i> }
      </div>
      <p class="nt" style="margin-bottom:0">
        {{ heat().cnt ? t('تمرنت') + ' ' + heat().cnt + ' ' + t('يوم بآخر 5 أسابيع') + '. ' : '' }}{{ t('كل مربع يوم، وكل ما كان أغمق كل ما كانت المجموعات أكتر') }}. {{ t('بيتسجل من هلأ ورايح') }}.
      </p>
    </div>

    <!-- أرقام قياسية -->
    <div class="card">
      <h3><i class="bi bi-trophy section-icon" aria-hidden="true"></i> {{ t('أرقامك القياسية') }}</h3>
      @if (prs().length) {
        <div class="qb" style="margin-top:10px">
          @for (p of prs(); track p.n) {
            <div class="sr">
              <span><b>{{ t(p.n) }}</b><small>{{ p.bw }} {{ t('كغ') }} × {{ p.q || '?' }} {{ t('عدة') }}</small></span>
              <span style="flex:none;color:var(--mu);font-size:12px">1RM≈{{ p.be }}</span>
            </div>
          }
        </div>
      } @else {
        <p class="nt">{{ t('علّم مجموعاتك بعلامة الصح لتظهر أرقامك هون') }}.</p>
      }
    </div>

    <!-- دونات -->
    <div class="card">
      <h3>{{ t('شو بيحتوي أكل') }} {{ ui.dname(date()) }}</h3>
      <div class="dn" [style.background]="donut().bg"><div><span>{{ donut().k }}<small>{{ t('سعرة') }}</small></span></div></div>
      <div class="lg">
        @for (l of donut().legend; track l.l) {
          <span><i class="dot" [style.background]="l.col"></i>{{ t(l.l) }} {{ l.g }}{{ t('غ') }} ({{ l.pc }}%)</span>
        }
      </div>
    </div>
  `,
})
export class Charts {
  st = inject(StateService);
  i18n = inject(I18nService);
  ui = inject(UiService);
  t = (s: string) => this.i18n.tr(s);
  date = this.ui.date;

  ds = computed(() => Array.from({ length: 7 }, (_, i) => addDays(this.date(), i - 6)));
  TT = computed(() => this.ds().map(d => totals(this.st.state().meals[d] || [])));

  kpis = computed(() => {
    const s = this.st.state(), G = s.goal, P = (s.mt || { p: 150 }).p;
    const tr = this.TT().filter(x => x.k > 0), n = tr.length;
    const ak = n ? Math.round(tr.reduce((a, x) => a + x.k, 0) / n) : 0;
    const ap = n ? Math.round(tr.reduce((a, x) => a + x.p, 0) / n) : 0;
    const ok = tr.filter(x => Math.abs(x.k - G) <= G * 0.1).length;
    return [
      { l: 'متوسط السعرات', v: n ? ak : '—', sb: n ? pcn(ak, G) + '%' : '' },
      { l: 'متوسط البروتين', v: n ? ap + 'غ' : '—', sb: n ? pcn(ap, P) + '%' : '' },
      { l: 'ضمن الهدف', v: n ? ok + '/' + n : '—', sb: '±10%' },
      { l: 'أيام مسجلة', v: n + '/7', sb: '' },
    ];
  });

  bars = computed(() => {
    const G = this.st.state().goal, TT = this.TT(), ds = this.ds(), en = this.i18n.lang === 'en';
    const mx = Math.max(G, ...TT.map(x => x.k), 1) * 1.15, H = 150, gy = H + 10 - (G / mx) * H;
    const rects: { x: number; y: number; h: number; c: string }[] = [];
    const tops: { x: number; y: number; k: number }[] = [];
    const days: { x: number; t: string }[] = [];
    TT.forEach((d, i) => {
      const x = (en ? i : 6 - i) * 47 + 8;
      let y = H + 10;
      const o = Math.max(0, d.k - d.p * 4 - d.c * 4 - d.f * 9);
      ([[d.p * 4, '--p'], [d.c * 4, '--c'], [d.f * 9, '--f'], [o, '--ln']] as [number, string][]).forEach(([v, c]) => {
        const h = (v / mx) * H;
        y -= h;
        rects.push({ x, y, h, c: 'var(' + c + ')' });
      });
      tops.push({ x: x + 17, y: y - 4, k: d.k });
      days.push({ x: x + 17, t: new Date(ds[i] + 'T12:00').toLocaleDateString(this.i18n.locale, { weekday: 'short' }) });
    });
    return { gy, rects, tops, days };
  });

  vol = computed(() => {
    const s = this.st.state(), V = volByWeek(s), wk = s.week, en = this.i18n.lang === 'en';
    const ks: number[] = [];
    for (let k = Math.max(1, wk - 7); k <= wk; k++) ks.push(k);
    const vs = ks.map(k => Math.round(V[k] || 0)), mx = Math.max(...vs, 1);
    const n = ks.length, st = 330 / n, bw = Math.min(34, st - 8);
    const bars = ks.map((k, i) => {
      const h = (vs[i] / mx) * 105;
      return {
        k, h, y: 125 - h, x: (en ? i : n - 1 - i) * st + (st - bw) / 2, cur: k === wk,
        lab: vs[i] >= 1000 ? (vs[i] / 1000).toFixed(1) + 'k' : vs[i] || '',
      };
    });
    return { any: vs.some(v => v > 0), bars, bw };
  });

  heat = computed(() => {
    const s = this.st.state(), TL = s.tl || {}, DU = s.dur || {};
    const t = new Date(today() + 'T12:00'), dow = (t.getDay() + 1) % 7;
    const st = new Date(t);
    st.setDate(t.getDate() - dow - 28);
    const hd: string[] = [], cells: { d: number; l: number }[] = [];
    let cnt = 0;
    for (let c = 0; c < 7; c++) {
      const d = new Date(st); d.setDate(st.getDate() + c);
      hd.push(d.toLocaleDateString(this.i18n.locale, { weekday: 'narrow' }));
    }
    for (let i = 0; i < 35; i++) {
      const d = new Date(st); d.setDate(st.getDate() + i);
      const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const fut = d > t, n = TL[k] || 0, act = n > 0 || DU[k] > 0;
      if (!fut && act) cnt++;
      cells.push({ d: d.getDate(), l: fut ? -1 : n >= 15 ? 4 : n >= 9 ? 3 : n >= 4 ? 2 : act ? 1 : 0 });
    }
    return { hd, cells, cnt };
  });

  prs = computed(() => {
    const M: Record<string, { bw: number; q: number; be: number }> = {};
    this.st.state().days.forEach(d => d.e.forEach(x => {
      const a = dsets(x);
      if (!a.length) return;
      const bw = Math.max(...a.map(z => z.w));
      const be = Math.max(...a.map(z => e1rm(z.w, z.q)));
      const tp = a.filter(z => z.w === bw).sort((p, q) => q.q - p.q)[0];
      const m = M[x.n];
      if (!m || be > m.be) M[x.n] = { bw, q: tp.q, be };
    }));
    return Object.entries(M)
      .sort((a, b) => b[1].be - a[1].be)
      .map(([n, m]) => ({ n, bw: m.bw, q: m.q, be: Math.round(m.be) }));
  });

  donut = computed(() => {
    const t = totals(this.st.state().meals[this.date()] || []);
    const a = t.p * 4, b = t.c * 4, c = t.f * 9, sum = a + b + c;
    const pa = (a / sum) * 100, pb = pa + (b / sum) * 100, pc = (v: number) => (sum ? Math.round((v / sum) * 100) : 0);
    return {
      k: t.k,
      bg: sum ? 'conic-gradient(var(--p) 0 ' + pa + '%,var(--c) ' + pa + '% ' + pb + '%,var(--f) ' + pb + '% 100%)' : 'var(--ln)',
      legend: [
        { l: 'بروتين', g: t.p, col: 'var(--p)', pc: pc(a) },
        { l: 'كارب', g: t.c, col: 'var(--c)', pc: pc(b) },
        { l: 'دهون', g: t.f, col: 'var(--f)', pc: pc(c) },
      ],
    };
  });
}