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
        <span class="logo"><i class="bi bi-heart-pulse" aria-hidden="true"></i></span>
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
          <span><i class="bi bi-stop-fill" aria-hidden="true"></i> {{ 'إنهاء' | tr }}</span>
        </button>
      } @else {
        <button class="session-header start" (click)="st.startWorkout()">
          <i class="bi bi-play-fill" aria-hidden="true"></i>
          <span>{{ 'ابدأ التمرين' | tr }}</span>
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
        <button [routerLink]="t.path" routerLinkActive="on">
          <span class="ic"><i class="bi {{ t.icon }}" aria-hidden="true"></i></span>
          <span>{{ t.label | tr }}</span>
        </button>
      }
    </nav>

    @if (st.restRemaining() !== null) {
      <div id="tb">
        <b>{{ st.formatSeconds(st.restRemaining()!) }}</b>
        <div class="timer-actions">
          <button (click)="st.addRest(30)"><i class="bi bi-plus-circle" aria-hidden="true"></i> +30 {{ 'ث' | tr }}</button>
          <button (click)="st.skipRest()"><i class="bi bi-skip-forward-fill" aria-hidden="true"></i> {{ 'تخطي' | tr }}</button>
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
    { path: '/workout', label: 'التمارين', icon: 'bi-activity' },
    { path: '/nutrition', label: 'السعرات', icon: 'bi-egg-fried' },
    { path: '/charts', label: 'الرسم', icon: 'bi-bar-chart-line' },
    { path: '/settings', label: 'الإعدادات', icon: 'bi-gear' },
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