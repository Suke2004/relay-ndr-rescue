import {
  type Shipment,
  type Policy,
  type Choice,
  log,
  say,
  pinTable,
  finished,
  isoDate,
  slots,
} from './model.ts';
import { greeting, confirmText, response } from './copy.ts';
import {
  abusive,
  blocked,
  classify,
  clean,
  detect,
  dispute,
  mask,
  no,
  readTime,
  refusal,
  stop,
  yes,
} from './intent.ts';

export type Origin = Pick<Shipment, 'awb' | 'reason' | 'lang' | 'name' | 'city' | 'brand' | 'amount'>;
export function begin(
  data: Origin,
  policy: Policy,
  at: number,
  id: string = crypto.randomUUID(),
): Shipment {
  const s: Shipment = {
    ...data,
    id,
    status: 'Waiting',
    messages: [],
    events: [],
    created: at,
    changed: at,
    version: 0,
  };
  log(s, at, 'NDR received', s.reason);
  if (!policy.languages.includes(s.lang)) {
    s.status = 'Review';
    log(s, at, 'Language needs review');
    return s;
  }
  say(s, at, greeting(s, policy));
  s.nextReminder = at + policy.reminder * 60000;
  return s;
}
export function remind(s: Shipment, now: number) {
  if (s.status !== 'Waiting' || s.reminded || s.optedOut || !s.nextReminder || s.nextReminder > now)
    return false;
  const at = now;
  s.reminded = true;
  delete s.nextReminder;
  say(s, at, response(s, 'reminder'));
  log(s, at, 'Single reminder sent');
  return true;
}
function withdraw(s: Shipment, at: number) {
  if (s.draft) log(s, at, 'Proposal withdrawn', 'v' + s.version + ' can no longer be accepted');
  delete s.draft;
  delete s.signed;
  delete s.pending;
}
export function takeover(s: Shipment, at: number) {
  if (finished(s) || s.status === 'Verifying') return;
  withdraw(s, at);
  delete s.nextReminder;
  if (s.status === 'Human') {
    s.status = 'In chat';
    log(s, at, 'Automation resumed');
    say(s, at, response(s, s.reason));
  } else {
    s.status = 'Human';
    s.transferred = true;
    log(s, at, 'Operator took over', 'Automatic replies paused');
  }
}
export function turn(s: Shipment, raw: string, policy: Policy, at: number) {
  const t = clean(raw);
  if (!t || s.optedOut) return;
  if (stop(t)) {
    s.lang = detect(t, s.lang);
    if (!s.verified && s.status !== 'Verifying') withdraw(s, at);
    s.optedOut = true;
    delete s.nextReminder;
    say(s, at, 'STOP', 'customer');
    log(s, at, 'Opted out', 'Reminders cancelled');
    if (!s.verified && s.status !== 'Verifying') s.status = 'Stopped';
    say(s, at, response(s, 'stop'));
    return;
  }
  if (finished(s) || s.status === 'Verifying') {
    if (yes(t) && s.signed && s.events.at(-1)?.label !== 'Duplicate ignored') {
      say(s, at, mask(raw), 'customer');
      log(s, at, 'Duplicate ignored', 'No second write');
    }
    return;
  }
  delete s.nextReminder;
  const input = mask(raw.trim());
  say(s, at, input, 'customer');
  if (s.status === 'Human' || s.status === 'Review') return;
  s.lang = detect(t, s.lang);
  s.status = 'In chat';
  const reply = (key: Parameters<typeof response>[1]) => say(s, at, response(s, key));
  const handoff = (reason: string) => {
    withdraw(s, at);
    s.status = 'Review';
    log(s, at, 'Review requested', reason);
    reply('handoff');
  };
  const propose = (c: Choice) => {
    if (!policy.actions.includes(c.kind)) return handoff('Brand policy excludes ' + c.kind);
    withdraw(s, at);
    s.version++;
    s.draft = c;
    s.status = 'Confirming';
    s.mistakes = 0;
    log(s, at, 'Proposal v' + s.version, c.kind);
    say(s, at, confirmText(s, c));
  };
  if (!policy.languages.includes(s.lang)) return handoff('Language outside brand policy');
  if (abusive(t)) {
    withdraw(s, at);
    s.status = 'Closed';
    log(s, at, 'Chat closed', 'Abuse, no return requested');
    reply('close');
    return;
  }
  if (blocked(t)) {
    withdraw(s, at);
    log(s, at, 'Safety rule applied');
    reply('safe');
    return;
  }
  if (/\b(?:human|agent|operator|person|customer care)\b|ऑपरेटर|इंसान|कर्मचारी|உதவியாளர்/.test(t))
    return handoff('Customer asked for help');
  if (yes(t) && !s.draft && s.pending?.kind === 'Reschedule') {
    reply(s.pending.day ? 'slot' : 'day');
    return;
  }
  if (yes(t) && s.draft) {
    if (!policy.actions.includes(s.draft.kind)) return handoff('Policy changed before confirmation');
    const c = s.draft;
    if (
      c.day &&
      (c.day < isoDate(at) ||
        (c.day === isoDate(at) &&
          new Date(at + 19800000).getUTCHours() >= [9, 12, 17][slots.indexOf(c.slot!)]))
    ) {
      withdraw(s, at);
      s.pending = { kind: 'Reschedule' };
      reply('day');
      return;
    }
    s.signed = s.version;
    s.status = 'Verifying';
    log(s, at, 'Customer confirmed', 'v' + s.version);
    return;
  }
  if (no(t) && s.draft) {
    withdraw(s, at);
    reply('no');
    return;
  }
  if (
    /(?:do(?:n['’]?t| not)|never)\s+(?:return|cancel)|cancel mat|कैंसल मत|return nahi|रद्द मत|ரத்து செய்ய வேண்டாம்/.test(
      t,
    )
  ) {
    withdraw(s, at);
    reply('Unreachable');
    return;
  }
  const when = readTime(t, at);
  if ((refusal(t) || dispute(t)) && (when.day || when.slot || t.includes('?'))) {
    withdraw(s, at);
    reply('clarify');
    return;
  }
  if (refusal(t) || dispute(t)) return propose({ kind: 'Return', detail: 'Return to sender' });
  const topic = classify(input);
  if (topic === 'human') return handoff('Customer asked for help');
  if (
    /prepaid|pre-paid|pay online|pay (?:via|by) upi|ऑनलाइन|प्रीपेड|முன்பணம்/.test(t) ||
    topic === 'prepaid'
  ) {
    if (/no prepaid|not prepaid|don['’]?t|nahi|नहीं|வேண்டாம்/.test(t)) {
      withdraw(s, at);
      reply('clarify');
      return;
    }
    return propose({ kind: 'Prepaid', detail: 'Request prepaid conversion' });
  }
  const old = s.draft || s.pending;
  const pin = t.match(/(?:^|\D)(\d{6})(?!\d)/)?.[1];
  const addr =
    /\b(?:address|street|road|apartment|flat|plot|nagar|sector|lane|gali|pincode|pin code)\b|पता|मकान|गली|முகவரி|தெரு/.test(
      t,
    ) || topic === 'address';
  const marker =
    /\b(?:near|opposite|beside|landmark|next to|paas|samne)\b|के पास|सामने|அருகில்|எதிரில்/.test(t);
  if ((when.day || when.slot || when.unclear || when.invalid) && (pin || addr || marker)) {
    withdraw(s, at);
    reply('clarify');
    return;
  }
  if (
    when.day ||
    when.slot ||
    when.invalid ||
    when.unclear ||
    topic === 'reschedule' ||
    /\breschedule|redeliver|reattempt|try again|dobara|दोबारा|மீண்டும்/.test(t)
  ) {
    const previous = old?.kind === 'Reschedule' ? old : undefined;
    withdraw(s, at);
    if (when.invalid) {
      s.pending = { kind: 'Reschedule' };
      reply('day');
      return;
    }
    const day = when.day || previous?.day;
    const slot = when.unclear ? undefined : when.slot || previous?.slot;
    s.pending = { kind: 'Reschedule', day, slot };
    if (!day) {
      reply('day');
      return;
    }
    if (!slot) {
      reply('slot');
      return;
    }
    if (
      day === isoDate(at) &&
      new Date(at + 19800000).getUTCHours() >= [9, 12, 17][slots.indexOf(slot)]
    ) {
      delete s.pending.day;
      reply('day');
      return;
    }
    return propose({ kind: 'Reschedule', day, slot, detail: day + ' · ' + slot + ' IST' });
  }
  if (
    (marker || topic === 'landmark' || (s.reason === 'Missing landmark' && !s.draft)) &&
    !pin &&
    !addr &&
    old?.kind !== 'Address'
  ) {
    const name = input.replace(/^(?:the |my )?landmark\s*(?:is|:)?\s*/i, '').trim();
    withdraw(s, at);
    if (yes(t) || no(t) || name.length < 4 || name.split(/\s+/).length < 2 || name.includes('?')) {
      reply('Missing landmark');
      return;
    }
    return propose({ kind: 'Landmark', detail: name, landmark: name });
  }
  if (pin || addr || old?.kind === 'Address' || (s.reason === 'Wrong address' && !s.draft)) {
    if (yes(t) || no(t)) {
      withdraw(s, at);
      reply('Wrong address');
      return;
    }
    const previous = old?.kind === 'Address' ? old : undefined;
    const code = pin || (/\b\d{4,}\b/.test(t) ? undefined : previous?.pin);
    const candidate = input
      .replace(/\b\d{6}\b/g, '')
      .replace(/(?:\b(?:new address|my address|address|pin code|pincode|pin|is)\b|:)\s*/gi, ' ')
      .replace(/^[\s,.-]+|[\s,.-]+$/g, '')
      .trim();
    const street =
      candidate.length >= 5 &&
      /\p{L}/u.test(candidate) &&
      /\d/.test(candidate) &&
      !candidate.includes('?') &&
      !/\b\d{5,}\b/.test(candidate)
        ? candidate
        : previous?.street;
    withdraw(s, at);
    s.pending = { kind: 'Address', street, pin: code };
    if (!code || !/^[1-9]\d{5}$/.test(code)) {
      delete s.pending.pin;
      reply('pin');
      return;
    }
    if (!pinTable[s.city]?.includes(code)) {
      delete s.pending.pin;
      log(s, at, 'PIN check failed', 'Outside demo coverage for ' + s.city);
      reply('unsupported');
      return;
    }
    if (!street) {
      reply('street');
      return;
    }
    log(s, at, 'PIN matched', 'Simulator zone · ' + s.city);
    return propose({ kind: 'Address', pin: code, street, detail: street + ', ' + code });
  }
  if (yes(t) && !old) {
    reply('Unreachable');
    return;
  }
  withdraw(s, at);
  s.mistakes = (s.mistakes || 0) + 1;
  if (s.mistakes >= 2) return handoff('Two unclear replies');
  reply('clarify');
}
export function verified(s: Shipment, record: Choice, at: number) {
  if (s.verified || s.status !== 'Verifying' || !s.draft || s.signed !== s.version) return;
  const fields: (keyof Choice)[] = ['kind', 'detail', 'day', 'slot', 'pin', 'street', 'landmark'];
  if (fields.some((key) => record[key] !== s.draft![key])) {
    s.status = 'Review';
    log(s, at, 'Carrier mismatch', 'No retry until an operator checks');
    if (!s.optedOut) say(s, at, response(s, 'handoff'));
    return;
  }
  s.verified = record;
  s.resultAt = at;
  s.status = record.kind === 'Return' ? 'Returned' : 'Updated';
  log(s, at, 'Carrier record verified', record.kind + ' · v' + s.version);
  if (!s.optedOut) say(s, at, response(s, record.kind === 'Return' ? 'returned' : 'done'));
}
