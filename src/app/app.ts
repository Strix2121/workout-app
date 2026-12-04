import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from './core/i18n.service';
import { TrPipe } from './core/tr-pipe';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TrPipe],
  template: `
    <header id="top">
      <div class="brand">
        <span class="logo">🏋</span>
        <div>
          <b>{{ 'برنامجي التدريبي' | tr }}</b>
          <small>{{ dateText() }}</small>
        </div>
      </div>
      <div class="seg">
        <button [class.on]="i18n.lang !== 'en'" (click)="i18n.set('ar')">ع</button>
        <button [class.on]="i18n.lang === 'en'" (click)="i18n.set('en')">EN</button>
      </div>
    </header>

    <main id="v"><router-outlet /></main>

    <nav id="nav">
      @for (t of tabs; track t.path) {
        <button [routerLink]="t.path" routerLinkActive="on">{{ t.label | tr }}</button>
      }
    </nav>
  `,
})
export class App {
  i18n = inject(I18nService);
  tabs = [
    { path: '/workout', label: 'التمارين' },
    { path: '/nutrition', label: 'السعرات' },
    { path: '/charts', label: 'الرسم' },
    { path: '/settings', label: 'الإعدادات' },
  ];

  dateText() {
    return new Date().toLocaleDateString(this.i18n.locale, {
      weekday: 'long', day: 'numeric', month: 'long',
    });
  }
}