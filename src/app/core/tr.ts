import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from './i18n.service';
import { StateService } from './state.service';

@Pipe({ name: 'tr', standalone: true, pure: false })
export class TrPipe implements PipeTransform {
  private i18n = inject(I18nService);
  private st = inject(StateService);

  transform(v: string) {
    this.st.state();            // نقرأ الحالة عشان الـ pipe يتحدث لما تتغير اللغة
    return this.i18n.tr(v);
  }
}