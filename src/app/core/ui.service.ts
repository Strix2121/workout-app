import { Injectable, inject, signal } from '@angular/core';
import { I18nService } from './i18n.service';
import { addDays, today } from './utils';

@Injectable({ providedIn: 'root' })
export class UiService {
  private i18n = inject(I18nService);

  /** التاريخ المختار (مشترك بين صفحة السعرات والرسم) */
  date = signal(today());
  toasts = signal<{ id: number; msg: string }[]>([]);
  private n = 0;

  shift(d: number) { this.date.update(v => addDays(v, d)); }

  dname(d: string) {
    if (d === today()) return this.i18n.tr('اليوم');
    return new Date(d + 'T12:00').toLocaleDateString(this.i18n.locale, {
      weekday: 'long', day: 'numeric', month: 'long',
    });
  }

  toast(msg: string) {
    const id = ++this.n;
    this.toasts.update(t => [...t, { id, msg }]);
    setTimeout(() => this.toasts.update(t => t.filter(x => x.id !== id)), 3500);
  }
}