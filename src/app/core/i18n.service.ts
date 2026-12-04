import { Injectable, effect, inject } from '@angular/core';
import { StateService } from './state.service';
import { RAW } from './dict';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private st = inject(StateService);
  private DM: Record<string, string> | null = null;
  private DR: RegExp | null = null;

  get lang() { return this.st.state().lang || 'ar'; }
  get locale() { return this.lang === 'en' ? 'en' : 'ar'; }

  constructor() {
    effect(() => {
      const l = this.st.state().lang || 'ar';
      const h = document.documentElement;
      h.lang = l;
      h.dir = l === 'en' ? 'ltr' : 'rtl';
      document.title = l === 'en' ? 'My Training' : 'برنامجي التدريبي';
    });
  }

  set(l: 'ar' | 'en') { this.st.update(s => { s.lang = l; }); }

  private init() {
    const DM: Record<string, string> = {};
    RAW.split('\n').forEach(l => {
      const i = l.indexOf('=');
      if (i > 0) DM[l.slice(0, i)] = l.slice(i + 1);
    });
    const ks = Object.keys(DM)
      .sort((a, b) => b.length - a.length)
      .map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    this.DM = DM;
    this.DR = new RegExp(
      '(^|[^\\u0621-\\u0652\\u0671-\\u06D3])(' + ks.join('|') + ')(?![\\u0621-\\u0652\\u0671-\\u06D3])', 'g');
  }

  /** بيترجم أي نص، حتى لو فيه كلمات عربي وأرقام ممزوجة */
  tr(s: string): string {
    if (this.lang !== 'en' || !/[\u0600-\u06FF]/.test(s)) return s;
    if (!this.DR) this.init();
    if (this.DM![s]) return this.DM![s];
    return s.replace(this.DR!, (_m, p, k) => p + this.DM![k]);
  }
}