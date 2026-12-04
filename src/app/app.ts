import { Component, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from './core/i18n.service';
import { StateService } from './core/state.service';
import { GoogleSheetApiService } from './core/google-sheet-api.service';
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
          @if (sheetApi.syncStatus() !== 'idle') {
            <small class="sync-state" [class.error]="sheetApi.syncStatus() === 'error'" role="status" aria-live="polite">
              {{ syncLabel() | tr }}
            </small>
          }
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
        <b>{{ st.formatSeconds(st.restRemaining()!) }}</b>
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
  sheetApi = inject(GoogleSheetApiService);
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

  syncLabel() {
    switch (this.sheetApi.syncStatus()) {
      case 'saving': return 'جارٍ الحفظ على Google Sheets';
      case 'sent': return 'تم إرسال طلب الحفظ إلى Google Sheets';
      case 'error': return 'تعذّر الحفظ على Google Sheets';
      default: return '';
    }
  }

  finishWorkout() {
    if (confirm(this.i18n.tr('أنهي التمرين وأحفظ المدة؟'))) {
      this.st.finishWorkout();
    }
  }
}