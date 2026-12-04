import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from './core/i18n.service';
import { StateService } from './core/state.service';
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
      @if (st.sessionRunning()) {
        <button class="session-header" (click)="finishWorkout()">
          {{ st.formatSeconds(st.sessionElapsed()) }}
          <span>{{ 'إنهاء' | tr }}</span>
        </button>
      } @else {
        <button class="session-header start" (click)="st.startWorkout()">
          ▶ <span>{{ 'ابدأ التمرين' | tr }}</span>
        </button>
      }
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

    @if (st.restRemaining() !== null) {
      <div id="tb">
        <b>{{ formatRest(st.restRemaining()!) }}</b>
        <div class="timer-actions">
          <button (click)="st.addRest(30)">+30 {{ 'ث' | tr }}</button>
          <button (click)="st.skipRest()">{{ 'تخطي' | tr }}</button>
        </div>
      </div>
    }
  `,
})
export class App {
  i18n = inject(I18nService);
  st = inject(StateService);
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

  formatRest(seconds: number) {
    return this.st.formatSeconds(seconds);
  }

  finishWorkout() {
    if (confirm(this.i18n.tr('أنهي التمرين وأحفظ المدة؟'))) {
      this.st.finishWorkout();
    }
  }
}