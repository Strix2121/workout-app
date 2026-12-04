export const iso = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export const today = () => iso(new Date());
export const nn = (v: unknown) => +(v as number) || 0;
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const e1rm = (w: number, q: number) => (q > 0 ? w * (1 + q / 30) : w);
export const pcn = (v: number, g: number) => (g > 0 ? Math.round((v / g) * 100) : 0);

export const addDays = (d: string, n: number) => {
  const x = new Date(d + 'T12:00');
  x.setDate(x.getDate() + n);
  return iso(x);
};

/** توحيد الحروف العربية للبحث */
export const nz = (s: string) =>
  s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652]/g, '');