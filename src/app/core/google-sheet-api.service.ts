import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AppState } from './models';
import { StateService } from './state.service';
import { EMPTY, Subject, catchError, debounceTime, switchMap, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class GoogleSheetApiService {
  private readonly http = inject(HttpClient);
  private readonly state = inject(StateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly changes = new Subject<AppState>();
  readonly syncStatus = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  private readonly url =
    'https://script.google.com/macros/s/AKfycbybmRAQwxQVFE-9w1WXzrzKxgT3h146JqmM62NtSBKpgvd44QYUEO7xQVsXd4aSa6bEzA/exec';

  constructor() {
    if (!this.isBrowser) return;

    this.changes.pipe(
      debounceTime(600),
      switchMap(state => {
        this.syncStatus.set('saving');
        return this.save(state).pipe(
          tap(() => this.syncStatus.set('saved')),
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

  save(payload: unknown) {
    return this.http.post(
      this.url,
      JSON.stringify({
        type: 'app-state',
        payload,
      }),
      {
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        responseType: 'text',
      },
    );
  }

  getData() {
    return this.http.get<unknown[]>(this.url);
  }
}