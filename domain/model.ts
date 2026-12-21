export const languages = ['English', 'Hinglish', 'हिन्दी', 'தமிழ்'] as const;
export type Language = (typeof languages)[number];
export const reasons = [
  'Unreachable',
  'Wrong address',
  'Not ordered',
  'Refused',
  'Missing landmark',
  'COD issue',
] as const;
export type Reason = (typeof reasons)[number];
export const actions = ['Reschedule', 'Address', 'Landmark', 'Prepaid', 'Return'] as const;
export type Action = (typeof actions)[number];
export type Status =
  | 'Waiting'
  | 'In chat'
  | 'Confirming'
  | 'Human'
  | 'Review'
  | 'Verifying'
  | 'Updated'
  | 'Returned'
  | 'Stopped'
  | 'Closed';
export const brands = ['Northstar', 'Bloom & Co', 'Studio Nine'] as const;
export type Brand = (typeof brands)[number];
export type Policy = {
  tone: 'Friendly' | 'Direct';
  actions: Action[];
  languages: Language[];
  reminder: number;
};
export type Rules = Record<Brand, Policy>;
export const defaults = () =>
  Object.fromEntries(
    brands.map((name, i) => [
      name,
      {
        tone: i === 2 ? 'Direct' : 'Friendly',
        actions: [...actions],
        languages: [...languages],
        reminder: 30,
      },
    ]),
  ) as Rules;
export type Choice = {
  kind: Action;
  detail: string;
  day?: string;
  slot?: string;
  pin?: string;
  street?: string;
  landmark?: string;
};
export type Event = { label: string; at: number; note?: string };
export type Message = { role: 'customer' | 'agent' | 'operator'; text: string; at: number };
export type Shipment = {
  id: string;
  awb: string;
  name: string;
  city: string;
  brand: Brand;
  amount: number;
  reason: Reason;
  lang: Language;
  status: Status;
  created: number;
  changed: number;
  messages: Message[];
  events: Event[];
  version: number;
  draft?: Choice;
  pending?: Partial<Choice>;
  signed?: number;
  verified?: Choice;
  resultAt?: number;
  nextReminder?: number;
  reminded?: boolean;
  transferred?: boolean;
  mistakes?: number;
  withheld?: boolean;
  delivered?: number;
  kind?: 'replay';
  optedOut?: boolean;
};
export type Workspace = { cases: Shipment[]; policies: Rules };
export const finished = (s: Shipment) => ['Updated', 'Returned', 'Stopped', 'Closed'].includes(s.status);
export const log = (s: Shipment, at: number, label: string, note?: string) => {
  s.events.push({ label, at, note });
  s.changed = at;
};
export const say = (s: Shipment, at: number, text: string, role: Message['role'] = 'agent') => {
  s.messages.push({ role, text, at });
  log(
    s,
    at,
    role === 'agent' ? 'Agent replied' : role === 'customer' ? 'Customer replied' : 'Operator replied',
  );
};
export function metrics(items: Shipment[]) {
  const cases = items.filter((c) => c.kind !== 'replay');
  const contacted = cases.filter((c) => c.messages.some((m) => m.role === 'agent')).length;
  const resolved = cases.filter((c) => c.verified && c.resultAt);
  const minutes = resolved.map((c) => (c.resultAt! - c.created) / 60000).sort((a, b) => a - b);
  const rescued = cases.filter((c) => c.delivered && c.verified?.kind !== 'Return').length;
  const returns = resolved.filter((c) => c.verified?.kind === 'Return').length;
  return {
    total: cases.length,
    contacted,
    resolved: resolved.length,
    returns,
    rescued,
    active: cases.filter((s) => !finished(s)).length,
    updated: resolved.length - returns,
    rate: contacted ? Math.round((100 * rescued) / contacted) : 0,
    mean: minutes.length ? minutes.reduce((a, b) => a + b, 0) / minutes.length : 0,
    median: minutes.length
      ? (minutes[Math.floor((minutes.length - 1) / 2)] + minutes[Math.floor(minutes.length / 2)]) / 2
      : 0,
  };
}
export const pinTable: Record<string, string[]> = {
  Bengaluru: ['560001', '560034', '560038', '560066', '560103'],
  Hyderabad: ['500001', '500081', '500032', '500072'],
  Chennai: ['600001', '600020', '600028', '600042', '600096'],
  Mumbai: ['400001', '400050', '400053', '400076'],
  Delhi: ['110001', '110016', '110017', '110019', '110092'],
  Pune: ['411001', '411014', '411028', '411045'],
  Kolkata: ['700001', '700019', '700091'],
  Warangal: ['506001', '506002', '506004'],
  Jaipur: ['302001', '302017'],
};
export const timeIST = (n: number) =>
  new Date(n)
    .toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    })
    .replace(/am|pm/gi, (x) => x.toUpperCase());
export const dateIST = (n: number) =>
  new Date(n).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
export const isoDate = (n: number) => new Date(n + 19800000).toISOString().slice(0, 10);
export const slots = ['Morning (9 am–12 pm)', 'Afternoon (12–5 pm)', 'Evening (5–8 pm)'];
