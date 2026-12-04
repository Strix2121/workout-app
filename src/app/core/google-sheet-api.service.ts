import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class GoogleSheetApiService {
  private readonly http = inject(HttpClient);
  private readonly url =
    'https://script.google.com/macros/s/AKfycbwn_uN5Mbmmh8D0BoJnr9JAd9H8-doqQAXJB1Mc0Nc_tKeGijmJEG7FFKSrH-5wLVMxnw/exec';

  save(payload: unknown) {
    return this.http.post(
      this.url,
      JSON.stringify({
        type: 'workout',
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