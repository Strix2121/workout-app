export interface WeekData { w: string[]; q: string[]; d: boolean[]; }

export interface Exercise {
  n: string;
  s: number;
  r: number;
  wk: Record<number, WeekData>;
  tr?: number;
  note?: string;
}

export interface Day { t: string; e: Exercise[]; }
export interface Macros { p: number; c: number; f: number; }
export interface Meal extends Macros { n: string; k: number; s?: string; }
export interface Template { n: string; items: Meal[]; }
export interface Session { st: number; acc: number; run: boolean; }

/** [الاسم, سعرات, بروتين, كارب, دهون, اسم الوحدة, وزنها بالغرام, التصنيف] لكل 100غ */
export type Food = [string, number, number, number, number, string?, number?, string?];

export interface AppState {
  goal: number;
  week: number;
  days: Day[];
  meals: Record<string, Meal[]>;
  lang?: 'ar' | 'en';
  mt?: Macros;
  auto?: boolean;
  at?: boolean;
  vb?: boolean;
  bk?: number;
  sv?: number;
  fav?: Meal[];
  tpl?: Template[];
  foods?: Food[];
  fx?: Record<string, Food | null>;
  calc?: Record<string, number | string>;
  wt?: Record<string, number>;
  tl?: Record<string, number>;
  dur?: Record<string, number>;
  ses?: Session | null;
}