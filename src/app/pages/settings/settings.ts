import { Component, computed, inject, signal } from '@angular/core';
import { StateService } from '../../core/state.service';
import { I18nService } from '../../core/i18n.service';
import { today } from '../../core/utils';
import { GoogleSheetApiService } from '../../core/google-sheet-api.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  template: `
    <div class="card">
      <h3>{{ t('النسخة الاحتياطية') }}</h3>
      <p class="nt">{{ t('آخر نسخة') }}: {{ bk() }}</p>
      <button class="add" (click)="share()" style="margin-top:10px"><i class="bi bi-whatsapp" aria-hidden="true"></i> {{ t('شارك على واتساب') }}</button>
      <div class="two" style="margin-top:8px">
        <button (click)="download()"><i class="bi bi-download" aria-hidden="true"></i> {{ t('تحميل نسخة') }}</button>
        <button (click)="imf.click()"><i class="bi bi-folder2-open" aria-hidden="true"></i> {{ t('استرجاع نسخة') }}</button>
      </div>
      <button (click)="exportToSheet()" [disabled]="exporting()" style="width:100%;margin-top:8px">
        <i class="bi bi-cloud-arrow-up" aria-hidden="true"></i> {{ t('تصدير نسخة إلى Google Sheets') }}
      </button>
      @if (sheetMsg()) {
        <p class="nt" role="status" aria-live="polite">{{ sheetMsg() }}</p>
      }
      <input #imf type="file" accept=".txt,.json,text/plain,application/json" hidden (change)="im(imf)">
      <button (click)="imf2.click()" style="background:none;padding:6px 0;font-size:13px;color:var(--mu)">{{ t('ما لقيت ملفك؟ اختر من كل الملفات') }}</button>
      <input #imf2 type="file" hidden (change)="im(imf2)">
      <p class="nt" style="color:var(--tx)">{{ msg() }}</p>
      <p class="nt">{{ t('ابعت النسخة لنفسك على واتساب. لما تحتاجها، احفظ الملف وبعدين اضغط "استرجاع نسخة" واختاره.') }}</p>
    </div>

    <div class="card">
      <h3>{{ t('إعدادات') }}</h3>
      <label class="nt" style="display:flex;gap:10px;align-items:center">
        <input type="checkbox" style="width:24px;height:24px" [checked]="st.state().at !== false" (change)="setAt($any($event.target).checked)">
        {{ t('شغّل مؤقت الراحة تلقائياً لما أعلّم مجموعة') }}
      </label>
      <label class="nt" style="display:flex;gap:10px;align-items:center">
        <input type="checkbox" style="width:24px;height:24px" [checked]="st.state().vb !== false" (change)="setVb($any($event.target).checked)">
        {{ t('اهتزاز عند بدء وانتهاء مؤقت الراحة') }}
      </label>
    </div>

    <div class="card">
      <h3>{{ t('حالة التخزين') }}</h3>
      <p class="nt" style="direction:ltr;text-align:start;word-break:break-all">{{ origin }}</p>
      <p class="nt"><i class="bi bi-lightbulb section-icon" aria-hidden="true"></i> {{ t('ضيف التطبيق للشاشة الرئيسية. Safari بيمسح بيانات المواقع اللي ما استخدمتها 7 أيام، وتخزين Safari منفصل عن تخزين التطبيق اللي على الشاشة الرئيسية، فإذا بدك تنقل بياناتك استعمل النسخة الاحتياطية.') }}</p>
      <p class="nt">{{ t('تخزين دائم') }}: <b>{{ persisted() }}</b></p>
      <p class="nt">{{ t('آخر حفظ') }}: {{ lastSave() }}<br>{{ days() }} {{ t('يوم فيه وجبات') }} · {{ sets() }} {{ t('مجموعة بأوزان') }}</p>
      <button (click)="persist()" style="width:100%">{{ t('اطلب تخزين دائم') }}</button>
      @if (undo()) {
        <button (click)="doUndo()" style="width:100%;margin-top:8px"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> {{ t('تراجع عن آخر مسح أو استرجاع') }}</button>
      }
    </div>

    <div class="card">
      <h3>{{ t('حتى ما تضيع بياناتك') }}</h3>
      <p class="nt">{{ t('آيفون: افتح الموقع بسفاري ← مشاركة ← "إضافة إلى الشاشة الرئيسية". بدونها آيفون ممكن يمسح بيانات المواقع إذا ما فتحتها أسبوع.') }}<br>{{ t('أندرويد: كروم ← ⋮ ← "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".') }}<br>{{ t('لا تفتح الموقع بوضع التصفح الخفي، ولا تمسح بيانات الموقع من إعدادات المتصفح.') }}</p>
    </div>

    <div class="card"><button (click)="restoreFoods()" style="width:100%">{{ t('رجّع قائمة الأكل الأصلية') }}</button></div>
    <div class="card"><button (click)="wipe()" style="width:100%;color:#d33">{{ t('مسح كل البيانات') }}</button></div>
  `,
})
export class Settings {
  st = inject(StateService);
  i18n = inject(I18nService);
  private readonly sheetApi = inject(GoogleSheetApiService);
  t = (s: string) => this.i18n.tr(s);

  origin = location.origin + location.pathname;
  msg = signal('');
  persisted = signal('…');
  undo = signal(this.st.hasUndo());
  exporting = signal(false);
  sheetMsg = signal('');

  constructor() { this.checkPersist(); }

  bk = computed(() => {
    const b = this.st.state().bk;
    return b
      ? new Date(b).toLocaleDateString(this.i18n.locale, { weekday: 'long', day: 'numeric', month: 'long' })
      : this.t('ما أخدت ولا وحدة');
  });
  lastSave = computed(() => {
    const v = this.st.state().sv;
    return v ? new Date(v).toLocaleString(this.i18n.locale) : '—';
  });
  days = computed(() => Object.keys(this.st.state().meals).length);
  sets = computed(() =>
    this.st.state().days.reduce((a, d) => a + d.e.reduce((b, x) =>
      b + Object.values(x.wk || {}).reduce((c, o) => c + (o.w || []).filter(Boolean).length, 0), 0), 0));

  setAt(v: boolean) { this.st.update(s => { s.at = v; }); }
  setVb(v: boolean) {
    this.st.update(s => { s.vb = v; });
    if (v && navigator.vibrate) navigator.vibrate(120);
  }

  exportToSheet() {
    this.exporting.set(true);
    this.sheetMsg.set(this.t('جارٍ إرسال النسخة إلى Google Sheets'));
    this.sheetApi.exportNow().subscribe({
      next: () => {
        this.exporting.set(false);
        this.sheetMsg.set(this.t('تم إرسال طلب التصدير إلى Google Sheets؛ تحقق من الشيت للتأكد من ظهوره.'));
      },
      error: () => {
        this.exporting.set(false);
        this.sheetMsg.set(this.t('تعذر إرسال النسخة إلى Google Sheets.'));
      },
    });
  }

  /* ---------- نسخ احتياطي ---------- */
  private json() { return JSON.stringify(this.st.state()); }
  private done() { this.st.update(s => { s.bk = Date.now(); }); }

  async share() {
    const f = new File([this.json()], 'workout-backup-' + today() + '.txt', { type: 'text/plain' });
    const nav: any = navigator;
    if (nav.canShare && nav.canShare({ files: [f] })) {
      try {
        await nav.share({ files: [f], title: 'نسخة احتياطية - برنامجي التدريبي' });
        this.done();
        this.msg.set(this.t('تمت المشاركة'));
        return;
      } catch (e: any) { if (e && e.name === 'AbortError') return; }
    }
    this.download();
  }

  download() {
    try {
      const u = URL.createObjectURL(new Blob([this.json()], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = u;
      a.download = 'workout-backup-' + today() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 4000);
      this.done();
      this.msg.set(this.t('تم تنزيل الملف. دور عليه بمجلد التنزيلات (Downloads) وابعته على واتساب. إذا ما نزل، افتح الموقع من كروم أو سفاري مباشرة (مش من داخل تطبيق).'));
    } catch {
      this.msg.set(this.t('التحميل مش مدعوم هون. افتح الموقع من كروم أو سفاري مباشرة.'));
    }
  }

  im(el: HTMLInputElement) {
    const f = el.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => this.load(String(r.result));
    r.readAsText(f);
    el.value = '';
  }

  private load(txt: string) {
    try {
      const d = JSON.parse(txt.trim().replace(/[“”„]/g, '"'));
      if (d.days && d.meals) {
        this.st.saveUndo();
        this.st.replace(d);
        this.undo.set(true);
        alert(this.t('تم استرجاع البيانات'));
      } else alert(this.t('النسخة مش صحيحة'));
    } catch { alert(this.t('النسخة مش صحيحة')); }
  }

  doUndo() {
    if (this.st.undo()) { this.undo.set(false); alert(this.t('رجّعت البيانات')); }
  }

  wipe() {
    if (confirm(this.t('بدك تمسح كل البيانات؟ ما بتقدر ترجعها إلا من نسخة احتياطية.')) && confirm(this.t('متأكد؟'))) {
      this.st.wipe();
      this.undo.set(true);
    }
  }

  restoreFoods() {
    if (confirm(this.t('بدك ترجّع قائمة الأكل الأصلية؟ بيلغي تعديلاتك وحذفك للأكلات الأساسية (الأكلات اللي أضفتها إنت بتضل).')))
      this.st.update(s => { s.fx = {}; });
  }

  /* ---------- تخزين دائم ---------- */
  async checkPersist() {
    try {
      const p = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
      this.persisted.set(p === null ? this.t('غير مدعوم') : p ? this.t('مفعّل') : this.t('مش مفعّل (المتصفح ممكن يمسح بياناتك إذا الجهاز ضاق)'));
    } catch { this.persisted.set('—'); }
  }

  async persist() {
    try {
      const g = navigator.storage?.persist ? await navigator.storage.persist() : false;
      alert(g ? this.t('تم تفعيل التخزين الدائم') : this.t('المتصفح ما وافق. ثبّت التطبيق على الشاشة الرئيسية وجرب تاني.'));
    } catch {}
    this.checkPersist();
  }
}