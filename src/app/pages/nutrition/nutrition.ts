import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { StateService } from '../../core/state.service';
import { I18nService } from '../../core/i18n.service';
import { UiService } from '../../core/ui.service';
import { AppState, Food, Macros, Meal } from '../../core/models';
import { FOODS, CATS } from '../../core/foods';
import { totals } from '../../core/stats';
import { addDays, nz, pcn, r1 } from '../../core/utils';

interface FoodRef { f: Food; src: 'b' | 'c' | 'x'; o: string | number; }
interface SgItem {
  n: string; k: number; p: number; c: number; f: number;
  g: number; m: number; cat: string; base: Food;
}
interface Sug { kind: 'done' | 'first' | 'none' | 'combo' | 'list' | 'ok'; items: SgItem[]; sk: number; after: string; left: number; }

@Component({
  selector: 'app-nutrition',
  standalone: true,
  imports: [NgTemplateOutlet],
  template: `
    <!-- قالب نقاط الماكروز -->
    <ng-template #dots let-m>
      <span class="dot" style="background:var(--p)"></span>{{ m.p }}
      <span class="dot" style="background:var(--c)"></span>{{ m.c }}
      <span class="dot" style="background:var(--f)"></span>{{ m.f }}
    </ng-template>

    <!-- ملخص اليوم -->
    <div class="card">
      <div class="dt">
        <button (click)="ui.shift(-1)">{{ i18n.lang === 'en' ? '‹' : '›' }}</button>
        <b>{{ ui.dname(date()) }}</b>
        <button (click)="ui.shift(1)">{{ i18n.lang === 'en' ? '›' : '‹' }}</button>
      </div>
      <div class="big" style="margin-top:12px">
        <div class="ring">
          <svg width="110" height="110" viewBox="0 0 110 110" style="transform:rotate(-90deg)">
            <circle cx="55" cy="55" r="49" fill="none" stroke="var(--bg)" stroke-width="12"/>
            <circle cx="55" cy="55" r="49" fill="none" stroke-width="12" stroke-linecap="round"
                    [attr.stroke]="over() ? '#d33' : 'var(--ac)'"
                    [attr.stroke-dasharray]="RC"
                    [attr.stroke-dashoffset]="RC * (1 - min(1, tot().k / st.state().goal))"/>
          </svg>
          <b style="text-align:center;line-height:1.1">
            <span>
              <span style="font-size:24px;font-weight:800;display:block">{{ pk() }}%</span>
              <span style="font-size:12px;color:var(--mu);display:block">{{ tot().k }} {{ t('سعرة') }}</span>
            </span>
          </b>
        </div>
        <div class="mac">
          <div>
            <h2>{{ abs(left()) }}</h2>
            {{ left() >= 0 ? t('سعرة باقية') : t('سعرة فوق الهدف') }}
          </div>
          @for (b of macroBars(); track b.l) {
            <div>
              <div class="mr">
                <span>{{ t(b.l) }} <small>{{ b.v }}/{{ b.g }}{{ t('غ') }}</small></span>
                <span><b [style.color]="b.o ? '#d33' : 'var(--tx)'">{{ b.q }}%</b> ·
                  {{ b.o ? t('زيادة') + ' ' + b.over : t('باقي') + ' ' + b.left }}{{ t('غ') }}</span>
              </div>
              <div class="mb"><i [style.width.%]="min(100, b.q)" [style.background]="b.q > 110 ? '#d33' : b.col"></i></div>
            </div>
          }
        </div>
      </div>
    </div>

    <!-- وجبات اليوم -->
    <div class="card">
      <div class="mh">
        <h3><i class="bi bi-egg-fried section-icon" aria-hidden="true"></i> {{ t('وجبات اليوم') }}</h3>
        <small style="color:var(--mu)">{{ meals().length ? tot().k + ' ' + t('سعرة') : '' }}</small>
      </div>

      @for (g of groups(); track g.label) {
        <div class="gh">
          <span><i class="bi {{ g.icon }}" aria-hidden="true"></i> {{ t(g.label) }}</span>
          @if (g.k) { <small>{{ g.k }} {{ t('سعرة') }}</small> }
          @if (g.slot && g.items.length) { <button (click)="saveTpl(g.key)" [attr.aria-label]="t('احفظ القالب')"><i class="bi bi-bookmark-plus" aria-hidden="true"></i></button> }
          @if (g.slot) { <button (click)="openSheet(g.key)" [attr.aria-label]="t('أضف أكل')"><i class="bi bi-plus-lg" aria-hidden="true"></i></button> }
        </div>
        @for (it of g.items; track it.i) {
          @let m = it.m;
          @if (editIdx() === it.i) {
            <div class="ed">
              <input #en [value]="m.n" style="text-align:start">
              <div class="g4">
                <input #ek type="number" inputmode="decimal" [value]="m.k">
                <input #ep type="number" inputmode="decimal" [value]="m.p">
                <input #ec type="number" inputmode="decimal" [value]="m.c">
                <input #ef type="number" inputmode="decimal" [value]="m.f">
              </div>
              <p class="nt" style="margin:0">{{ t('سعرات') }} · {{ t('بروتين') }} · {{ t('كارب') }} · {{ t('دهون') }}</p>
              <select #es style="margin-top:8px">
                @for (s of SLOTS; track s[0]) {
                  <option [value]="s[0]" [selected]="m.s === s[0]">{{ t(s[2]) }}</option>
                }
              </select>
              <div class="two" style="margin-top:8px">
                <button class="add" (click)="saveEdit(it.i, en.value, ek.value, ep.value, ec.value, ef.value, es.value)">{{ t('حفظ') }}</button>
                <button (click)="editIdx.set(-1)">{{ t('إلغاء') }}</button>
              </div>
            </div>
          } @else {
            <div class="sr">
              <span>
                <b>{{ t(m.n) }}</b>
                <small>{{ m.k }} {{ t('سعرة') }} · <ng-container [ngTemplateOutlet]="dots" [ngTemplateOutletContext]="{ $implicit: m }"></ng-container></small>
              </span>
              <span class="sa">
                <button (click)="editIdx.set(it.i)" [attr.aria-label]="t('تعديل')"><i class="bi bi-pencil" aria-hidden="true"></i></button>
                <button (click)="delMeal(it.i)" [attr.aria-label]="t('حذف')"><i class="bi bi-trash3" aria-hidden="true"></i></button>
              </span>
            </div>
          }
        }
      }

      @if (!meals().length && prevMeals().length) {
        <button class="add" style="margin-top:10px" (click)="copyPrev()">
          {{ t('انسخ وجبات اليوم السابق') }} ({{ prevK() }} {{ t('سعرة') }})
        </button>
      }
    </div>

    <!-- اقتراحات -->
    <details class="card" open>
      <summary><span><i class="bi bi-lightbulb section-icon" aria-hidden="true"></i> {{ t('اقتراحات تكمّل يومك') }}</span></summary>
      <div class="cats" style="padding:10px 0 0">
        @for (x of SGT; track x[0]) {
          <button [class.on]="sgt() === x[0]" (click)="sgt.set(x[0])"><i class="bi {{ x[1] }}" aria-hidden="true"></i> {{ t(x[2]) }}</button>
        }
      </div>

      <ng-template #sgcard let-x>
        <div class="sc">
          <b>{{ t(sgName(x)) }}</b>
          <small>{{ t(sgQty(x)) }}</small>
          <span class="kc">{{ x.k }} <small>{{ t('سعرة') }}</small></span>
          <small><ng-container [ngTemplateOutlet]="dots" [ngTemplateOutletContext]="{ $implicit: x }"></ng-container></small>
          <button (click)="addSug(x)">+ {{ t('أضف') }}</button>
        </div>
      </ng-template>

      @let sg = sug();
      @if (sg.kind === 'done') {
        <p class="nt" style="text-align:center">✔ {{ t('وصلت لهدف السعرات اليوم.') }}</p>
      } @else if (sg.kind === 'first') {
        <p class="nt">{{ t('سجّل أول وجبة وبقترحلك وجبة بتكمّل يومك.') }}</p>
      } @else if (sg.kind === 'none') {
        <p class="nt">{{ t('ما لقيت تركيبة مناسبة، جرب التبويبات التانية.') }}</p>
      } @else if (sg.kind === 'ok') {
        <p class="nt">✓ {{ t('ما في نقص كبير بهالعنصر') }}</p>
      } @else if (sg.kind === 'combo') {
        <div class="hs">
          @for (x of sg.items; track x.n) {
            <ng-container [ngTemplateOutlet]="sgcard" [ngTemplateOutletContext]="{ $implicit: x }"></ng-container>
          }
        </div>
        <p class="nt" style="margin:6px 0 8px">{{ sg.after }}</p>
        <button class="add" (click)="addAll(sg.items)">+ {{ t('أضف الكل') }} ({{ sg.sk }} {{ t('سعرة') }})</button>
      } @else {
        <p class="nt" style="margin:8px 0 0">{{ t('باقيلك') }} {{ sg.left }}{{ t('غ') }} · {{ t('اسحب لتشوف الباقي') }}</p>
        <div class="hs">
          @for (x of sg.items; track x.n) {
            <ng-container [ngTemplateOutlet]="sgcard" [ngTemplateOutletContext]="{ $implicit: x }"></ng-container>
          }
        </div>
      }
    </details>

    <!-- الماء -->
    <div class="card">
      <div class="mh">
        <h3><i class="bi bi-droplet-half section-icon" aria-hidden="true"></i> {{ t('الماء') }}</h3>
        <span class="sa">
          <button (click)="wset(water() - 1)">−</button>
          <b style="align-self:center;min-width:64px;text-align:center">{{ water() * 0.25 }} {{ t('لتر') }}</b>
          <button (click)="wset(water() + 1)">+</button>
        </span>
      </div>
      <div class="cups">
        @for (c of cups(); track c) {
          <button class="cup" [class.on]="c < water()" (click)="wset(c < water() && c === water() - 1 ? c : c + 1)"></button>
        }
      </div>
      <p class="nt" style="margin:8px 0 0">{{ t('الكاسة = 250 مل · الهدف 2 لتر') }}</p>
    </div>

    <!-- الهدف والحاسبة -->
    <details class="card">
      <summary><span>🧮 {{ t('الهدف والحاسبة') }}</span></summary>
      <div class="two" style="margin-top:10px">
        <label class="nt" style="margin:0">{{ t('الهدف اليومي') }} ({{ t('سعرة') }})
          <input type="number" inputmode="numeric" [value]="st.state().goal" (change)="setGoal($any($event.target).value)">
        </label>
        <label class="nt" style="margin:0">{{ t('الوزن (كغ)') }}
          <input type="number" step="0.1" inputmode="decimal" [value]="cv('w', '')" (input)="setCalc('w', $any($event.target).value)">
        </label>
      </div>
      <p class="nt" style="margin:8px 0 0">
        {{ st.state().auto ? '🔄 ' + t('الهدف بيتحدث تلقائي لما تغيّر وزنك أو هدفك بالحاسبة.') : t('الهدف يدوي. فعّل التحديث التلقائي من الحاسبة تحت.') }}
      </p>
      <div class="two" style="margin-top:12px">
        <select (change)="setCalc('sx', $any($event.target).value)">
          <option value="m" [selected]="cv('sx', 'm') === 'm'">{{ t('ذكر') }}</option>
          <option value="f" [selected]="cv('sx', 'm') === 'f'">{{ t('أنثى') }}</option>
        </select>
        <input type="number" inputmode="numeric" [placeholder]="t('العمر (سنة)')" [value]="cv('a', '')" (input)="setCalc('a', $any($event.target).value)">
      </div>
      <div class="two" style="margin-top:8px">
        <input type="number" inputmode="decimal" [placeholder]="t('الطول (سم)')" [value]="cv('h', '')" (input)="setCalc('h', $any($event.target).value)">
        <select (change)="setCalc('act', +$any($event.target).value)">
          @for (a of ACT; track a[0]) {
            <option [value]="a[0]" [selected]="+cv('act', 1.55) === a[0]">{{ t(a[1]) }}</option>
          }
        </select>
      </div>
      <select style="margin-top:8px" (change)="setCalc('g', +$any($event.target).value)">
        @for (a of GL; track a[0]) {
          <option [value]="a[0]" [selected]="+cv('g', 0) === a[0]">{{ t(a[1]) }}</option>
        }
      </select>

      @let r = calcR();
      <div style="margin-top:12px">
        @if (r.kind === 'empty') {
          <p class="nt">{{ t('دخّل عمرك ووزنك وطولك لتشوف النتيجة.') }}</p>
        } @else if (r.kind === 'bad') {
          <p class="nt" style="color:#d33">{{ t('تأكد من القيم (العمر بالسنين، الوزن بالكغ، الطول بالسم).') }}</p>
        } @else {
          <p class="nt" style="margin:0 0 8px">{{ t('الحرق الأساسي (BMR)') }}: <b>{{ r.bmr }}</b> · {{ t('حرقك اليومي مع نشاطك') }}: <b>{{ r.tdee }}</b> {{ t('سعرة') }}</p>
          <div class="fsel" style="margin-top:0">
            <b style="font-size:22px">{{ r.t }} {{ t('سعرة باليوم') }}</b>
            <div class="nt" style="margin:4px 0 0">{{ t('بروتين') }} {{ r.p }}{{ t('غ') }} · {{ t('كارب') }} {{ r.cb }}{{ t('غ') }} · {{ t('دهون') }} {{ r.f }}{{ t('غ') }}</div>
            <button class="add" (click)="applyCalc(r)" style="margin-top:10px">{{ t('اعتمدها كهدف يومي') }}</button>
            <label class="nt" style="display:flex;gap:10px;align-items:center;margin-top:10px">
              <input type="checkbox" style="width:22px;height:22px" [checked]="st.state().auto" (change)="setAuto($any($event.target).checked)">
              {{ t('حدّث هدفي تلقائياً لما أغير الوزن أو الهدف أو النشاط') }}
            </label>
          </div>
          <p class="nt">{{ t('تقدير تقريبي بمعادلة Mifflin-St Jeor، والبروتين 2غ لكل كغ والدهون 0.8غ لكل كغ. راقب وزنك 2-3 أسابيع وعدّل الهدف حسب النتيجة.') }}</p>
        }
      </div>
    </details>

    <!-- نافذة إضافة أكل -->
    @if (sheet()) {
      <div id="sheet">
        <div class="sh-bg" (click)="closeSheet()"></div>
        <div class="sh-box">
          <div class="sh-h"><h3><i class="bi bi-plus-circle section-icon" aria-hidden="true"></i> {{ t('أضف أكل') }}</h3><button (click)="closeSheet()" [attr.aria-label]="t('إغلاق')"><i class="bi bi-x-lg" aria-hidden="true"></i></button></div>

          <div class="cats" style="padding:0 0 10px">
            @for (s of SLOTS; track s[0]) {
              <button [class.on]="curSl() === s[0]" (click)="msl.set(s[0])"><i class="bi {{ s[1] }}" aria-hidden="true"></i> {{ t(s[2]) }}</button>
            }
          </div>
          <div class="cats" style="padding:0 0 10px">
            <button [class.on]="shm() === 'q'" (click)="shm.set('q')"><i class="bi bi-lightning-charge-fill" aria-hidden="true"></i> {{ t('سريع') }}</button>
            <button [class.on]="shm() === 'f'" (click)="shm.set('f')"><i class="bi bi-search" aria-hidden="true"></i> {{ t('كل الأكل') }}</button>
          </div>

          @if (shm() === 'q') {
            <div class="cats" style="padding:0 0 6px">
              @for (q of QT; track q[0]) {
                <button [class.on]="shq() === q[0]" (click)="setShq(q[0])"><i class="bi {{ q[1] }}" aria-hidden="true"></i> {{ t(q[2]) }}</button>
              }
            </div>
            @if (shq() !== 't') {
              @if (qlist().length) {
                <div class="qb">
                  @for (x of qlist(); track $index) {
                    <div class="sr">
                      <span><b>{{ t(x.n) }}</b>
                        <small>{{ x.k }} {{ t('سعرة') }} · <ng-container [ngTemplateOutlet]="dots" [ngTemplateOutletContext]="{ $implicit: x }"></ng-container></small></span>
                      <span class="sa">
                        <button class="add" (click)="qadd(x)">+</button>
                        @if (shq() === 'r') { <button (click)="qfav(x)">{{ isFav(x) ? '★' : '☆' }}</button> }
                        @else { <button (click)="qfd(x)">✕</button> }
                      </span>
                    </div>
                  }
                </div>
              } @else {
                <p class="nt">{{ shq() === 'r' ? t('لما تسجل وجبات، آخر أكلاتك بتطلع هون.') : t('ما في مفضلة بعد. اضغط النجمة على أي أكلة بالأخيرة.') }}</p>
              }
            } @else {
              @if (tpls().length) {
                <div class="qb">
                  @for (x of tpls(); track $index; let i = $index) {
                    <div class="sr">
                      <span><b>{{ x.n }}</b>
                        <small>{{ x.items.length > 1 ? x.items.length + ' ' + t('أصناف') : t('صنف واحد') }} · {{ tplK(x.items) }} {{ t('سعرة') }}</small></span>
                      <span class="sa">
                        <button class="add" (click)="tadd(i)">+</button>
                        <button (click)="tdel(i)">🗑</button>
                      </span>
                    </div>
                  }
                </div>
              } @else {
                <p class="nt">{{ t('ما في قوالب. اضغط أيقونة الحفظ جنب عنوان الوجبة لتحفظها.') }}</p>
              }
            }
          } @else {
            <input [value]="fq()" (input)="fq.set($any($event.target).value)" [placeholder]="t('ابحث: دجاج، رز، بيض...')" style="text-align:start">
            <select (change)="fcat.set($any($event.target).value)" style="margin-top:10px">
              <option value="all" [selected]="fcat() === 'all'">{{ t('كل التصنيفات') }} ({{ allF().length }})</option>
              @for (c of catList(); track c.k) {
                <option [value]="c.k" [selected]="fcat() === c.k">{{ t(c.l) }} ({{ c.n }})</option>
              }
            </select>
            <div class="fr">
              @for (r of rows(); track r.ref.src + '-' + r.ref.o) {
                <button class="fb" (click)="pick(r.ref)">
                  <span style="min-width:0">
                    <b>{{ t(r.name) }}</b>
                    <small style="display:block;white-space:normal">
                      {{ r.u ? '1 ' + t(r.unit) + ' · ' : '100' + t('غ') + ' · ' }}{{ r.k }} {{ t('سعرة') }} ·
                      <ng-container [ngTemplateOutlet]="dots" [ngTemplateOutletContext]="{ $implicit: r }"></ng-container>
                    </small>
                  </span>
                  <i style="color:var(--mu);font-style:normal">{{ i18n.lang === 'en' ? '›' : '‹' }}</i>
                </button>
              } @empty {
                <p class="nt">{{ t('ما لقينا الأكلة. أضفها يدوي تحت.') }}</p>
              }
            </div>
          }

          <!-- الأكلة المختارة -->
          @if (fsel(); as fs) {
            @if (!fedit()) {
              <div class="fsel">
                <b>{{ t(fs.f[0]) }}</b>
                <div class="two" style="margin:8px 0">
                  <input type="number" inputmode="decimal" step="any" [value]="fqty()" (input)="fqty.set(+$any($event.target).value || 0)">
                  <select (change)="setUnit($any($event.target).value)">
                    @if (fs.f[5]) {
                      <option value="u" [selected]="fu() === 'u'">{{ t(fs.f[5]!) }} (~{{ fs.f[6] }}{{ t('غ') }})</option>
                    }
                    <option value="g" [selected]="fu() === 'g'">{{ t('غرام') }}</option>
                  </select>
                </div>
                <div class="nt">
                  <b style="color:var(--tx);font-size:18px">{{ pv().k }} {{ t('سعرة') }}</b> ·
                  {{ t('بروتين') }} {{ pv().p }}{{ t('غ') }} · {{ t('كارب') }} {{ pv().c }}{{ t('غ') }} · {{ t('دهون') }} {{ pv().f }}{{ t('غ') }}
                </div>
                <button class="add" (click)="addSel()" style="margin-top:10px">+ {{ t('أضف للوجبات') }}</button>
                @if (fs.src === 'x') {
                  <button (click)="saveX()" style="width:100%;margin-top:8px">💾 {{ t('احفظها بقائمة الأكل') }}</button>
                } @else {
                  <div class="two" style="margin-top:8px">
                    <button (click)="fedit.set(true)">✎ {{ t('عدّل الأكلة') }}</button>
                    <button (click)="delFood()">🗑 {{ t('احذفها من القائمة') }}</button>
                  </div>
                }
              </div>
            } @else {
              <div class="fsel">
                <b>{{ t('تعديل الأكلة') }} ({{ t('القيم') }} {{ t('لكل') }} 100 {{ t('غرام') }})</b>
                <input #xn [value]="fs.f[0]" style="text-align:start;margin-top:8px">
                <div class="g4">
                  <input #xk type="number" inputmode="decimal" [value]="fs.f[1]">
                  <input #xp type="number" inputmode="decimal" [value]="fs.f[2]">
                  <input #xc type="number" inputmode="decimal" [value]="fs.f[3]">
                  <input #xf type="number" inputmode="decimal" [value]="fs.f[4]">
                </div>
                <p class="nt" style="margin:0">{{ t('سعرات') }} · {{ t('بروتين') }} · {{ t('كارب') }} · {{ t('دهون') }}</p>
                <div class="two" style="margin-top:8px">
                  <input #xu [value]="fs.f[5] || ''" [placeholder]="t('اسم الوحدة (بيضة، صحن)')">
                  <input #xg type="number" inputmode="decimal" [value]="fs.f[6] || ''" [placeholder]="t('وزنها بالغرام')">
                </div>
                <select #xcat style="margin-top:8px">
                  @for (c of CATS; track c[0]) {
                    <option [value]="c[0]" [selected]="(fs.f[7] || 'my') === c[0]">{{ t(c[2]) }}</option>
                  }
                </select>
                <div class="two" style="margin-top:8px">
                  <button class="add" (click)="saveFood(xn.value, xk.value, xp.value, xc.value, xf.value, xu.value, xg.value, xcat.value)">{{ t('حفظ') }}</button>
                  <button (click)="fedit.set(false)">{{ t('إلغاء') }}</button>
                </div>
              </div>
            }
          }

          <div class="two" style="margin-top:8px">
            <button (click)="startScan(vid)">▮▯ {{ t('باركود') }}</button>
            <button (click)="manual.set(!manual())">✎ {{ t('يدوي') }}</button>
          </div>

          <div [hidden]="!scanning()" style="margin-top:12px">
            <video #vid playsinline muted autoplay style="width:100%;max-height:300px;object-fit:cover;border-radius:16px;background:#000"></video>
            <p class="nt">{{ scanMsg() || t('وجّه الكاميرا على الباركود') }}</p>
            <div class="two" style="margin-top:8px">
              <input #bcn type="number" inputmode="numeric" [placeholder]="t('أو اكتب رقم الباركود')">
              <button (click)="lookup(bcn.value)">{{ t('ابحث') }}</button>
            </div>
            <button (click)="stopScan()" style="width:100%;margin-top:8px">{{ t('إغلاق الكاميرا') }}</button>
          </div>
          @if (scanMsg() && !scanning()) {
            <p class="nt" style="color:#d33">{{ scanMsg() }}</p>
          }

          @if (manual()) {
            <div style="margin-top:10px">
              <input #mn [placeholder]="t('اسم الوجبة')" style="text-align:start">
              <div class="g4">
                <input #mk type="number" inputmode="decimal" [placeholder]="t('سعرات')">
                <input #mp type="number" inputmode="decimal" [placeholder]="t('بروتين')">
                <input #mc type="number" inputmode="decimal" [placeholder]="t('كارب')">
                <input #mf type="number" inputmode="decimal" [placeholder]="t('دهون')">
              </div>
              <label class="nt"><input #ms type="checkbox" style="width:20px;height:20px;vertical-align:middle"> {{ t('احفظها بقائمة الأكل (كحصة)') }}</label>
              <select #mcat style="margin-top:8px">
                @for (c of CATS; track c[0]) { <option [value]="c[0]" [selected]="c[0] === 'my'">{{ t(c[2]) }}</option> }
              </select>
              <button class="add" (click)="addManual(mn, mk, mp, mc, mf, ms, mcat)" style="margin-top:10px">+ {{ t('أضف') }}</button>
              <p class="nt">{{ t('اترك السعرات فاضية وبنحسبها من الماكروز.') }}</p>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class Nutrition {
  st = inject(StateService);
  i18n = inject(I18nService);
  ui = inject(UiService);
  t = (s: string) => this.i18n.tr(s);
  min = Math.min;
  abs = Math.abs;

  date = this.ui.date;
  RC = 2 * Math.PI * 49;
  CATS = CATS;
  SLOTS: string[][] = [['b', 'bi-sunrise', 'فطور'], ['l', 'bi-sun', 'غدا'], ['d', 'bi-moon-stars', 'عشا'], ['s', 'bi-apple', 'سناك']];
  QT: string[][] = [['r', 'bi-clock-history', 'الأخيرة'], ['v', 'bi-star', 'المفضلة'], ['t', 'bi-collection', 'قوالب']];
  SGT: string[][] = [['m', 'bi-egg-fried', 'وجبة'], ['p', 'bi-lightning-charge', 'بروتين'], ['c', 'bi-basket2', 'كارب'], ['f', 'bi-droplet', 'دهون']];
  ACT: [number, string][] = [
    [1.2, 'قليل الحركة (بدون تمرين)'], [1.375, 'نشاط خفيف (تمرين 1-3 أيام)'],
    [1.55, 'نشاط متوسط (تمرين 3-5 أيام)'], [1.725, 'نشاط عالي (تمرين 6-7 أيام)'],
  ];
  GL: [number, string][] = [[-0.2, 'هدفي: خسارة دهون (-20%)'], [0, 'هدفي: ثبات الوزن'], [0.1, 'هدفي: زيادة عضل (+10%)']];

  editIdx = signal(-1);
  sheet = signal(false);
  msl = signal<string | null>(null);
  shm = signal<'q' | 'f'>('q');
  shq = signal<'r' | 'v' | 't'>('r');
  fq = signal('');
  fcat = signal('all');
  fsel = signal<FoodRef | null>(null);
  fedit = signal(false);
  fqty = signal(100);
  fu = signal<'u' | 'g'>('g');
  manual = signal(false);
  scanning = signal(false);
  scanMsg = signal('');
  sgt = signal('m');
  private stream: MediaStream | null = null;
  private bt: any = null;

  setShq(k: string) { this.shq.set(k as 'r' | 'v' | 't'); }

  /* ---------- بيانات اليوم ---------- */
  meals = computed(() => this.st.state().meals[this.date()] ?? []);
  tot = computed(() => totals(this.meals()));
  MT = computed<Macros>(() => this.st.state().mt || { p: 150, c: 300, f: 80 });
  left = computed(() => this.st.state().goal - this.tot().k);
  over = computed(() => this.tot().k > this.st.state().goal * 1.05);
  pk = computed(() => pcn(this.tot().k, this.st.state().goal));

  macroBars = computed(() => {
    const t = this.tot(), T = this.MT();
    return ([['بروتين', 'p', 'var(--p)'], ['كارب', 'c', 'var(--c)'], ['دهون', 'f', 'var(--f)']] as const).map(([l, m, col]) => {
      const g = T[m], d = g - t[m];
      return { l, v: r1(t[m]), g, q: g > 0 ? Math.round((t[m] / g) * 100) : 0, col, o: d < -0.5, over: Math.round(-d), left: Math.max(0, Math.round(d)) };
    });
  });

  groups = computed(() => {
    const ix = this.meals().map((m, i) => ({ m, i }));
    const grp = (key: string | null, icon: string, label: string) => {
      const items = ix.filter(({ m }) => (key ? m.s === key : !this.SLOTS.some(s => s[0] === m.s)));
      return { key: key ?? '', slot: !!key, icon, label, items, k: items.reduce((a, x) => a + x.m.k, 0) };
    };
    return [grp(null, 'bi-egg-fried', 'بدون تصنيف'), ...this.SLOTS.map(s => grp(s[0], s[1], s[2]))].filter(g => g.slot || g.items.length);
  });

  prevMeals = computed(() => this.st.state().meals[addDays(this.date(), -1)] ?? []);
  prevK = computed(() => this.prevMeals().reduce((a, m) => a + m.k, 0));

  water = computed(() => (this.st.state().wt || {})[this.date()] || 0);
  cups = computed(() => Array.from({ length: Math.max(8, this.water()) }, (_, i) => i));

  /* ---------- وجبات ---------- */
  private slotNow() {
    const h = new Date().getHours();
    return h >= 5 && h < 11 ? 'b' : h >= 11 && h < 16 ? 'l' : h >= 16 && h < 18 ? 's' : h >= 18 && h < 23 ? 'd' : 's';
  }
  curSl = computed(() => this.msl() || this.slotNow());

  private push(x: { n: string; k: number; p: number; c: number; f: number }) {
    const d = this.date(), sl = this.curSl();
    this.st.update(s => { (s.meals[d] ??= []).push({ n: x.n, k: x.k, p: x.p, c: x.c, f: x.f, s: sl }); });
  }

  private slotLabel() { return this.t(this.SLOTS.find(x => x[0] === this.curSl())![2]); }

  delMeal(i: number) {
    if (!confirm(this.t('احذف هالوجبة؟'))) return;
    const d = this.date();
    this.st.update(s => { s.meals[d].splice(i, 1); });
  }

  saveEdit(i: number, n: string, k: string, p: string, c: string, f: string, sl: string) {
    const d = this.date(), P = +p || 0, C = +c || 0, F = +f || 0;
    this.st.update(s => {
      const m = s.meals[d][i];
      m.n = n.trim() || m.n;
      if (sl) m.s = sl;
      m.p = P; m.c = C; m.f = F;
      m.k = +k || Math.round(P * 4 + C * 4 + F * 9);
    });
    this.editIdx.set(-1);
  }

  copyPrev() {
    const d = this.date(), p = this.prevMeals();
    this.st.update(s => { s.meals[d] = (s.meals[d] ?? []).concat(p.map(m => ({ ...m }))); });
  }

  wset(n: number) {
    const d = this.date();
    this.st.update(s => { s.wt ??= {}; s.wt[d] = Math.max(0, n); });
  }

  saveTpl(key: string) {
    const L = this.meals().filter(m => m.s === key);
    if (!L.length) return;
    const sl = this.SLOTS.find(x => x[0] === key);
    const n = prompt(this.t('اسم القالب'), sl ? this.t(sl[2]) : '');
    if (!n) return;
    this.st.update(s => {
      (s.tpl ??= []).push({ n: n.trim(), items: L.map(m => ({ n: m.n, k: m.k, p: m.p, c: m.c, f: m.f })) });
    });
    this.ui.toast('✔ ' + this.t('انحفظ القالب') + ': ' + n.trim());
  }

  /* ---------- النافذة ---------- */
  openSheet(k?: string) {
    if (k) this.msl.set(k);
    const s = this.st.state();
    this.shm.set(this.recents().length || (s.fav || []).length || (s.tpl || []).length ? 'q' : 'f');
    this.sheet.set(true);
    document.body.style.overflow = 'hidden';
  }

  closeSheet() {
    this.stopScan();
    this.msl.set(null);
    this.fsel.set(null);
    this.fedit.set(false);
    this.manual.set(false);
    this.scanMsg.set('');
    this.sheet.set(false);
    document.body.style.overflow = '';
  }

  private ok(n: string) { this.ui.toast('✔ ' + this.t(n) + ' · ' + this.slotLabel()); }

  /* ---------- سريع: الأخيرة / المفضلة / القوالب ---------- */
  recents = computed(() => {
    const ms = this.st.state().meals, o: Meal[] = [], seen: Record<string, 1> = {};
    for (const d of Object.keys(ms).sort().reverse()) {
      const L = ms[d] || [];
      for (let i = L.length - 1; i >= 0; i--) {
        const m = L[i];
        if (seen[m.n]) continue;
        seen[m.n] = 1;
        o.push({ n: m.n, k: m.k, p: m.p, c: m.c, f: m.f });
        if (o.length >= 15) return o;
      }
    }
    return o;
  });
  qlist = computed(() => (this.shq() === 'r' ? this.recents() : this.st.state().fav || []));
  tpls = computed(() => this.st.state().tpl || []);
  tplK = (items: Meal[]) => items.reduce((a, m) => a + m.k, 0);
  isFav = (x: Meal) => (this.st.state().fav || []).some(f => f.n === x.n);

  qadd(x: Meal) { this.push(x); this.ok(x.n); }
  qfav(x: Meal) {
    this.st.update(s => {
      s.fav ??= [];
      const j = s.fav.findIndex(f => f.n === x.n);
      if (j >= 0) s.fav.splice(j, 1); else s.fav.push({ n: x.n, k: x.k, p: x.p, c: x.c, f: x.f });
    });
  }
  qfd(x: Meal) { this.st.update(s => { s.fav = (s.fav || []).filter(f => f.n !== x.n); }); }
  tadd(i: number) {
    const t = this.tpls()[i];
    if (!t) return;
    t.items.forEach(m => this.push(m));
    this.ok(t.n);
  }
  tdel(i: number) {
    if (!confirm(this.t('تحذف هالقالب؟'))) return;
    this.st.update(s => { s.tpl!.splice(i, 1); });
  }

  /* ---------- قائمة الأكل ---------- */
  allF = computed(() => {
    const s = this.st.state(), fx = s.fx || {}, A: FoodRef[] = [];
    FOODS.forEach(f => {
      const v = fx[f[0]];
      if (v === null) return;
      const a = ((v || f) as Food).slice() as Food;
      if (!a[7]) a[7] = f[7];
      A.push({ f: a, src: 'b', o: f[0] });
    });
    (s.foods || []).forEach((f, i) => A.push({ f: f.slice() as Food, src: 'c', o: i }));
    return A;
  });

  catList = computed(() => {
    const A = this.allF();
    return CATS.map(c => ({ k: c[0], l: c[2], n: A.filter(r => (r.f[7] || 'my') === c[0]).length })).filter(c => c.n);
  });

  rows = computed(() => {
    const q = nz(this.fq().trim()), cat = this.fcat();
    return this.allF()
      .filter(r => (cat === 'all' || (r.f[7] || 'my') === cat) && nz(r.f[0]).includes(q))
      .map(r => {
        const f = r.f, u = !!f[5] && (f[6] || 0) > 0, k = (u ? f[6]! : 100) / 100;
        return {
          ref: r, name: f[0], u, unit: f[5] || '',
          k: Math.round(f[1] * k), p: r1(f[2] * k), c: r1(f[3] * k), f: r1(f[4] * k),
        };
      });
  });

  pick(r: FoodRef) {
    this.fsel.set(r);
    this.fedit.set(false);
    this.fu.set(r.f[5] ? 'u' : 'g');
    this.fqty.set(r.f[5] ? 1 : 100);
  }

  setUnit(v: string) {
    this.fu.set(v as 'u' | 'g');
    this.fqty.set(v === 'u' ? 1 : 100);
  }

  pv = computed(() => {
    const fs = this.fsel();
    if (!fs) return { k: 0, p: 0, c: 0, f: 0 };
    const g = this.fu() === 'u' ? this.fqty() * (fs.f[6] || 0) : this.fqty(), m = g / 100, f = fs.f;
    return { k: Math.round(f[1] * m), p: r1(f[2] * m), c: r1(f[3] * m), f: r1(f[4] * m) };
  });

  addSel() {
    const fs = this.fsel(), q = this.fqty();
    if (!fs || !q) return;
    const u = this.fu() === 'u', p = this.pv();
    this.push({ n: fs.f[0] + ' · ' + q + ' ' + (u ? fs.f[5] : 'غ'), k: p.k, p: p.p, c: p.c, f: p.f });
    this.ok(fs.f[0]);
    this.fsel.set(null);
  }

  saveFood(n: string, k: string, p: string, c: string, f: string, u: string, g: string, cat: string) {
    const fs = this.fsel();
    n = n.trim();
    if (!fs || !n) return;
    const G = +g || 0, ok = !!u.trim() && G > 0;
    const a: Food = [n, +k || 0, +p || 0, +c || 0, +f || 0, ok ? u.trim() : '', ok ? G : 0, cat];
    this.st.update(s => {
      if (fs.src === 'b') { s.fx ??= {}; s.fx[fs.o as string] = a; }
      else if (fs.src === 'c') { s.foods![fs.o as number] = a; }
    });
    this.fsel.set(null);
    this.fedit.set(false);
  }

  delFood() {
    const fs = this.fsel();
    if (!fs || !confirm(this.t('تحذف "' + fs.f[0] + '" من قائمة الأكل؟'))) return;
    this.st.update(s => {
      if (fs.src === 'b') { s.fx ??= {}; s.fx[fs.o as string] = null; }
      else if (fs.src === 'c') s.foods!.splice(fs.o as number, 1);
    });
    this.fsel.set(null);
  }

  saveX() {
    const fs = this.fsel();
    if (!fs) return;
    const f = fs.f;
    const a: Food = [f[0], f[1], f[2], f[3], f[4], f[5] || '', f[6] || 0, 'my'];
    this.st.update(s => { (s.foods ??= []).push(a); });
    this.ui.toast('✔ ' + this.t('انحفظت بالقائمة'));
  }

  addManual(mn: HTMLInputElement, mk: HTMLInputElement, mp: HTMLInputElement, mc: HTMLInputElement,
            mf: HTMLInputElement, ms: HTMLInputElement, mcat: HTMLSelectElement) {
    const n = mn.value.trim() || this.t('وجبة'), p = +mp.value || 0, c = +mc.value || 0, f = +mf.value || 0;
    const k = +mk.value || Math.round(p * 4 + c * 4 + f * 9);
    if (!k) return;
    if (ms.checked) {
      const a: Food = [n, k, p, c, f, 'حصة', 100, mcat.value];
      this.st.update(s => { (s.foods ??= []).push(a); });
    }
    this.push({ n, k, p, c, f });
    [mn, mk, mp, mc, mf].forEach(e => (e.value = ''));
    this.ok(n);
  }

  /* ---------- باركود ---------- */
  async startScan(v: HTMLVideoElement) {
    this.scanMsg.set('');
    this.scanning.set(true);
    try {
      if (!('BarcodeDetector' in window)) {
        this.scanMsg.set(this.t('ما قدرت أفتح الكاميرا. اسمح للموقع بالكاميرا، أو اكتب رقم الباركود.'));
        return;
      }
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      v.srcObject = this.stream;
      await v.play();
      const det = new (window as any).BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      this.bt = setInterval(async () => {
        try { const r = await det.detect(v); if (r.length) this.lookup(r[0].rawValue); } catch {}
      }, 400);
    } catch {
      this.scanMsg.set(this.t('ما قدرت أفتح الكاميرا. اسمح للموقع بالكاميرا، أو اكتب رقم الباركود.'));
    }
  }

  stopScan() {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    clearInterval(this.bt);
    this.bt = null;
    this.scanning.set(false);
  }

  async lookup(code: string) {
    code = String(code || '').replace(/\D/g, '');
    if (code.length < 6) return;
    this.stopScan();
    this.scanMsg.set('⏳ ' + code);
    try {
      const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code +
        '.json?fields=product_name,product_name_ar,brands,nutriments,serving_quantity');
      const d = await r.json(), p = d.product;
      if (d.status !== 1 || !p) {
        this.scanMsg.set(this.t('ما لقيت هالمنتج بالقاعدة') + ' (' + this.t('باركود') + ': ' + code + '). ' + this.t('أضفه يدوي'));
        return;
      }
      const n = p.nutriments || {};
      const k = +n['energy-kcal_100g'] || (+n['energy_100g'] ? +n['energy_100g'] / 4.184 : 0);
      if (!k) { this.scanMsg.set(this.t('بيانات المنتج ناقصة بالقاعدة') + '. ' + this.t('أضفه يدوي')); return; }
      const name = (p.product_name_ar || p.product_name || this.t('منتج')) + (p.brands ? ' - ' + String(p.brands).split(',')[0] : '');
      const sq = +p.serving_quantity || 0;
      const f: Food = [name.slice(0, 60), Math.round(k), r1(+n.proteins_100g || 0), r1(+n.carbohydrates_100g || 0), r1(+n.fat_100g || 0)];
      if (sq > 0) { f[5] = 'حصة'; f[6] = sq; }
      this.scanMsg.set('');
      this.pick({ f, src: 'x', o: 0 });
    } catch {
      this.scanMsg.set(this.t('ما قدرت أجيب بيانات المنتج. تأكد من النت.'));
    }
  }

  /* ---------- اقتراحات ---------- */
  sgName = (x: SgItem) => { const i = x.n.lastIndexOf(' · '); return i > 0 ? x.n.slice(0, i) : x.n; };
  sgQty = (x: SgItem) => { const i = x.n.lastIndexOf(' · '); return i > 0 ? x.n.slice(i + 3) : ''; };

  private item(f: Food, m: number): SgItem {
    const u = !!f[5] && (f[6] || 0) > 0, g = (u ? f[6]! : 100) * m, k = g / 100;
    return {
      n: f[0] + ' · ' + r1(u ? m : g) + ' ' + (u ? f[5] : 'غ'),
      k: Math.round(f[1] * k), p: r1(f[2] * k), c: r1(f[3] * k), f: r1(f[4] * k),
      g, m, cat: f[7] || 'my', base: f,
    };
  }

  cands = computed(() => {
    const o: SgItem[] = [];
    this.allF().forEach(r => {
      const f = r.f, cat = f[7] || 'my';
      if (cat === 'drink' || cat === 'sweet') return;
      const u = !!f[5] && (f[6] || 0) > 0, ms = u && f[6]! <= 60 ? [1, 2, 3] : [0.5, 1, 1.5];
      ms.forEach(m => {
        const x = this.item(f, m);
        if (x.g > 350 || x.k < 30 || x.k > 600) return;
        o.push(x);
      });
    });
    return o;
  });

  private combo(C: SgItem[], T: Macros, t: { p: number; c: number; f: number }, remk: number) {
    const d = { p: T.p - t.p, c: T.c - t.c, f: T.f - t.f };
    const err = (d: Macros) => (['p', 'c', 'f'] as const).reduce((s, m) => {
      const e = d[m] / (T[m] || 1);
      return s + (e < 0 ? 3 : 1) * e * e;
    }, 0);
    const out: SgItem[] = [], nm: Record<string, 1> = {}, uc: Record<string, 1> = {};
    let used = remk + 40, cur = err(d);
    for (let i = 0; i < 4; i++) {
      let best: SgItem | null = null, be = cur;
      for (const x of C) {
        if (x.cat === 'sauce' || nm[x.base[0]] || uc[x.cat] || x.k > used) continue;
        const e = err({ p: d.p - x.p, c: d.c - x.c, f: d.f - x.f });
        if (e < be - 0.004) { be = e; best = x; }
      }
      if (!best) break;
      out.push(best); nm[best.base[0]] = 1; uc[best.cat] = 1;
      d.p -= best.p; d.c -= best.c; d.f -= best.f; used -= best.k; cur = be;
    }
    return out;
  }

  private top(m: 'p' | 'c' | 'f', C: SgItem[], rem: Macros, remk: number) {
    const mn = { p: 10, c: 15, f: 8 }[m], k = m === 'f' ? 9 : 4;
    const seen: Record<string, 1> = {}, cc: Record<string, number> = {};
    return C.filter(x => x.m === 1 && x.k <= remk + 40 && x[m] >= mn && x[m] <= rem[m] * 1.3 + 3 && x.cat !== 'sauce'
        && (m === 'f' || x.f <= Math.max(rem.f * 1.2, 8))
        && (m === 'p' || m === 'f' || x.p <= Math.max(rem.p * 1.3, 10)))
      .sort((a, b) => (b[m] * k) / b.k - (a[m] * k) / a.k)
      .filter(x => {
        if (seen[x.base[0]] || (cc[x.cat] || 0) >= 4) return false;
        seen[x.base[0]] = 1; cc[x.cat] = (cc[x.cat] || 0) + 1;
        return true;
      }).slice(0, 10);
  }

  sug = computed<Sug>(() => {
    const G = this.st.state().goal, t = this.tot(), T = this.MT(), remk = G - t.k;
    const rem = { p: T.p - t.p, c: T.c - t.c, f: T.f - t.f }, tab = this.sgt();
    const E: Sug = { kind: 'ok', items: [], sk: 0, after: '', left: 0 };
    if (remk < 30) return { ...E, kind: 'done' };
    const C = this.cands();
    if (tab === 'm') {
      if (t.k <= 0) return { ...E, kind: 'first' };
      const cb = this.combo(C, T, t, remk);
      if (!cb.length) return { ...E, kind: 'none' };
      const sum = (key: 'k' | 'p' | 'c' | 'f') => cb.reduce((a, x) => a + x[key], 0);
      const after = this.t('بعدها بتصير') + ': ' + this.t('سعرة') + ' ' + pcn(t.k + sum('k'), G) + '% · ' +
        this.t('بروتين') + ' ' + pcn(t.p + sum('p'), T.p) + '% · ' + this.t('كارب') + ' ' + pcn(t.c + sum('c'), T.c) + '% · ' +
        this.t('دهون') + ' ' + pcn(t.f + sum('f'), T.f) + '%';
      return { kind: 'combo', items: cb, sk: sum('k'), after, left: 0 };
    }
    const key = tab as 'p' | 'c' | 'f', th = { p: 10, c: 20, f: 6 }[key];
    const L = rem[key] >= th ? this.top(key, C, rem, remk) : [];
    if (!L.length) return { ...E, kind: 'ok' };
    return { ...E, kind: 'list', items: L, left: Math.round(rem[key]) };
  });

  addSug(x: SgItem) { this.push(x); this.ui.toast('✔ ' + this.t(this.sgName(x))); }
  addAll(L: SgItem[]) { L.forEach(x => this.push(x)); this.ui.toast('✔ ' + L.length); }

  /* ---------- الحاسبة ---------- */
  cv(k: string, d: number | string) {
    const c = this.st.state().calc;
    return c && c[k] != null ? c[k] : d;
  }

  private calcRes(s: AppState) {
    const c = s.calc || {};
    const a = +(c['a'] || 0), w = +(c['w'] || 0), h = +(c['h'] || 0);
    const Z = { kind: 'empty' as 'empty' | 'bad' | 'ok', bmr: 0, tdee: 0, t: 0, p: 0, f: 0, cb: 0 };
    if (!a || !w || !h) return Z;
    if (a < 14 || a > 90 || w < 30 || w > 250 || h < 120 || h > 230) return { ...Z, kind: 'bad' as const };
    const bmr = 10 * w + 6.25 * h - 5 * a + (c['sx'] === 'f' ? -161 : 5);
    const tdee = bmr * +(c['act'] ?? 1.55);
    const t = Math.round(tdee * (1 + +(c['g'] ?? 0)));
    const p = Math.round(w * 2), f = Math.round(w * 0.8);
    const cb = Math.max(0, Math.round((t - p * 4 - f * 9) / 4));
    return { kind: 'ok' as const, bmr: Math.round(bmr), tdee: Math.round(tdee), t, p, f, cb };
  }
  calcR = computed(() => this.calcRes(this.st.state()));

  setCalc(k: string, v: string | number) {
    this.st.update(s => {
      s.calc ??= {};
      s.calc[k] = v;
      const r = this.calcRes(s);
      if (s.auto && r.kind === 'ok') { s.goal = r.t; s.mt = { p: r.p, c: r.cb, f: r.f }; }
    });
  }
  setGoal(v: string) { this.st.update(s => { s.goal = +v || 2500; s.auto = false; }); }
  applyCalc(r: { t: number; p: number; cb: number; f: number }) {
    this.st.update(s => { s.goal = r.t; s.mt = { p: r.p, c: r.cb, f: r.f }; s.auto = true; });
  }
  setAuto(v: boolean) {
    this.st.update(s => {
      s.auto = v;
      const r = this.calcRes(s);
      if (v && r.kind === 'ok') { s.goal = r.t; s.mt = { p: r.p, c: r.cb, f: r.f }; }
    });
  }
}