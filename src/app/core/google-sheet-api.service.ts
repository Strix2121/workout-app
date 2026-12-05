import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AppState } from './models';
import { StateService } from './state.service';
import { EMPTY, Subject, catchError, debounceTime, from, map, switchMap, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class GoogleSheetApiService {
  private readonly state = inject(StateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly changes = new Subject<AppState>();
  readonly syncStatus = signal<'idle' | 'saving' | 'sent' | 'error'>('idle');
  private readonly url =
    'https://script.google.com/macros/s/AKfycbyoMYUxG6XphorFWjc7I4ndvjr3zp9fpwJI4B28ZKWLxpEkK49lWiLHnLEVY8bH0qU6IA/exec';

  constructor() {
    if (!this.isBrowser) return;

    this.changes.pipe(
      debounceTime(600),
      switchMap(state => {
        this.syncStatus.set('saving');
        return this.save(state).pipe(
          tap(() => this.syncStatus.set('sent')),
          catchError((error: unknown) => {
            console.error('Google Sheets sync failed', error);
            this.syncStatus.set('error');
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();

    let initialState = true;
    effect(() => {
      const snapshot = JSON.parse(JSON.stringify(this.state.state())) as AppState;
      if (initialState) {
        initialState = false;
        return;
      }
      this.changes.next(snapshot);
    });
  }

  private save(payload: AppState) {
    return from(fetch(this.url, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        type: 'app-state',
        payload,
      }),
    })).pipe(map(() => undefined));
  }

  exportNow() {
    if (!this.isBrowser) return EMPTY;
    const snapshot = JSON.parse(JSON.stringify(this.state.state())) as AppState;
    this.syncStatus.set('saving');
    return this.save(snapshot).pipe(
      tap({
        next: () => this.syncStatus.set('sent'),
        error: (error: unknown) => {
          this.syncStatus.set('error');
          console.error('Google Sheets export failed', error);
        },
      }),
    );
  }
}