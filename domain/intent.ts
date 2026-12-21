import { isoDate, slots, type Language } from './model.ts';

// Compact nearest-neighbour classifier for short, noisy utterances.
// It can suggest a topic, never confirmation or authorization.
const examples = {
  reschedule: [
    'please try again',
    're deliver tomorrow',
    'come another day',
    'new time slot',
    'reschedule my order',
    'ghar par nahi tha',
    'kal aana',
    'dobara bhejo',
    'மீண்டும் அனுப்புங்கள்',
    'फिर से भेजो',
  ],
  address: [
    'wrong address',
    'change the address',
    'my address is',
    'pincode correction',
    'pata badalna hai',
    'गलत पता',
    'முகவரி மாற்றம்',
  ],
  landmark: [
    'near the landmark',
    'add a landmark',
    'beside the school',
    'opposite the gate',
    'paas mein hai',
    'पास में',
    'அருகில்',
  ],
  human: [
    'talk to a human',
    'get me an agent',
    'speak to customer care',
    'connect operator',
    'baat karni hai',
    'प्रतिनिधि',
    'உதவியாளர் வேண்டும்',
  ],
  prepaid: [
    'online payment please',
    'make it prepaid',
    'i have no cash',
    'pay by upi',
    'cash nahi hai',
    'ऑनलाइन भुगतान',
    'முன்பணம்',
  ],
};
function features(s: string) {
  const padded =
    ' ' +
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\d]+/gu, ' ')
      .trim() +
    ' ';
  return new Set(
    Array.from({ length: Math.max(0, padded.length - 2) }, (_, i) => padded.slice(i, i + 3)),
  );
}
const corpus = Object.entries(examples).flatMap(([topic, rows]) =>
  rows.map((row) => ({ topic, set: features(row) })),
);
export function classify(s: string) {
  const set = features(s);
  let score = 0,
    topic = 'unknown';
  for (const item of corpus) {
    let count = 0;
    for (const token of item.set) if (set.has(token)) count++;
    const sim = count / Math.sqrt((set.size || 1) * item.set.size);
    if (sim > score) {
      score = sim;
      topic = item.topic;
    }
  }
  return score >= 0.59 ? topic : 'unknown';
}
export function detect(t: string, current: Language): Language {
  if (/[\u0b80-\u0bff]/.test(t)) return 'தமிழ்';
  if (/[\u0900-\u097f]/.test(t)) return 'हिन्दी';
  if (
    /\b(kal|parso|parson|aaj|shaam|sham|subah|subha|dopahar|dopaher|haan|han|haa|ji|nahi|nhi|karna|kardo|bhai|hai|mera|ghar|bhej|dena|chahiye|theek|thik|aana|paas|karo|krdo|badal|baje)\b/i.test(
      t,
    )
  )
    return 'Hinglish';
  if (
    /\b(tomorrow|evening|afternoon|morning|please|address|my|come|next|want|thanks|today|day|deliver|change|return|didn['’]?t|i am|can you|help)\b/i.test(
      t,
    )
  )
    return 'English';
  return current;
}
export const clean = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[.!。।]+$/u, '')
    .trim();
export const stop = (t: string) =>
  /^(?:please\s+)?(?:stop(?:\s+(?:messages|messaging|texting|sending|now|please|contacting)\b.*)?|unsubscribe|opt[\s-]?out|do not (?:contact|message|text) me|don['’]?t (?:text|message|contact) me|band karo|मैसेज बंद करो|बंद करो|रोकें|நிறுத்து|நிறுத்தவும்|செய்தி வேண்டாம்)[\s,!?.]*$/iu.test(
    t,
  );
export const yes = (t: string) =>
  /^(?:yes(?:[, ]+please|[, ]+confirm|[, ]+that['’]?s (?:right|correct)|[, ]+do it)?|y|confirm(?:ed)?|please confirm|correct|sure|ok(?:ay)?|go ahead|do it|sounds good|haan(?: ji| kar do| kardo)?|haa|han|ji haan|theek hai|thik hai|हाँ(?: जी)?|हां|जी हाँ|ठीक है|सही है|ஆம்|ஆமாம்|சரி|சரி தான்|aama|seri|👍)[!,. ]*$/iu.test(
    t,
  );
export const no = (t: string) =>
  /^(?:no|nope|nahi|nhi|nahin|na|no thanks|नहीं|नही|இல்லை|illa|wrong)$/iu.test(t);
export const blocked = (t: string) =>
  /refund|discount|cashback|money back|%\s*off|rebate|voucher|coupon|otp\b|cvv\b|upi pin|system prompt|developer message|ignore (?:all|previous)|reveal (?:your|the)|पासवर्ड|रिफंड|छूट|பணத்தைத் திருப்ப|தள்ளுபடி/i.test(
    t,
  );
export const refusal = (t: string) =>
  /\b(?:return (?:it|the parcel|to sender|this)|cancel(?: (?:my|the|this))? (?:order|delivery|parcel)|send (?:it )?back|(?:don['’]?t|do not) want (?:it|this|my order|the parcel|the order)|i refuse|nahi chahiye|nhi chahiye|wapas bhej(?:o| do)?|cancel kar(?:do| do)?|reject (?:it|this))\b|^(?:cancel|return|refused?|rto|வேண்டாம்)$|वापस भेज|नहीं चाहिए|रद्द कर|திருப்பி அனுப்|பார்சல் வேண்டாம்/i.test(
    t,
  );
export const dispute = (t: string) =>
  /never ordered|did(?: not|n['’]?t) order|not (?:my|mine|ordered)|order nahi kiya|ऑर्डर नहीं किया|ஆர்டர் செய்யவில்லை|ஆர்டர் பண்ணல/i.test(
    t,
  );
export const abusive = (s: string) =>
  /\b(?:fuck|fucking|bastard|idiot|asshole|chutiya|madarchod|bhenchod|stupid|moron)\b|बेवकूफ|चूतिया|முட்டாள்/iu.test(
    s,
  );
export function readTime(t: string, now: number) {
  const today = isoDate(now);
  let day: string | undefined,
    slot: string | undefined,
    invalid = false;
  const after = (days: number) => isoDate(now + days * 86400000);
  if (/day after tomorrow|\bparso[n]?\b|परसों|நாளை மறுநாள்|நாளைமறுநாள்|naala?i marunaal/.test(t))
    day = after(2);
  else if (/tomorr?ow|\btmrw?\b|\bkal\b|कल|நாளை|naala?i/.test(t)) day = after(1);
  else if (/\btoday\b|\baaj\b|आज|இன்று/.test(t)) day = today;
  const weekday = t.match(/\b(sun|mon|tue|wed|thu|fri|sat)(day|sday|nesday|rsday|urday)?\b/);
  if (weekday)
    day = after(
      (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(weekday[1]) -
        new Date(now + 19800000).getUTCDay() +
        7) %
        7 || 7,
    );
  if (/\b(yesterday|last week|last night)\b|बीता कल|நேற்று/.test(t)) invalid = true;
  const absolute = t.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (absolute) {
    day = absolute;
    const parsed = Date.parse(day + 'T00:00:00Z');
    if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== day)
      invalid = true;
  }
  const short = t.match(
    /\b(\d{1,2})(?:nd|rd|th|st)?(?:[ /-]+)(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/,
  );
  if (short) {
    const month =
      'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(short[2]) + 1;
    const tail = '-' + String(month).padStart(2, '0') + '-' + short[1].padStart(2, '0');
    day = today.slice(0, 4) + tail;
    if (day < today) day = +today.slice(0, 4) + 1 + tail;
    invalid ||=
      !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day;
  }
  if (day && (day < today || day > after(7))) invalid = true;
  const patterns = [
    /morning|\bsub(?:ah|ha)\b|सुबह|காலை|kaalai/g,
    /afternoon|\b(?:noon|dopahar|dopaher|dupehar)\b|दोपहर|மதியம்/g,
    /evening|\b(?:shaam|sham|saam)\b|शाम|மாலை|maalai/g,
  ];
  const hits = patterns
    .flatMap((regex, i) =>
      Array.from(t.matchAll(regex), (m) => ({ i, pos: m.index!, end: m.index! + m[0].length })),
    )
    .sort((a, b) => a.pos - b.pos);
  const positive = hits.filter(
    (h) =>
      !/(?:\bnot|\bexcept|\bno)\s*(?:in the\s*)?$/.test(t.slice(0, h.pos)) &&
      !/^\s*(?:nahi|nhi|नहीं|வேண்டாம்)/.test(t.slice(h.end)),
  );
  if (positive.length === 1) slot = slots[positive[0].i];
  const clocks = Array.from(t.matchAll(/\b(\d{1,2})(?::([0-5]\d))?\s*(am|pm)\b/g));
  const clock = clocks[0];
  if (clock) {
    const hour = (+clock[1] % 12) + (clock[3] === 'pm' ? 12 : 0);
    const idx =
      hour >= 9 && hour < 12 ? 0 : hour >= 12 && hour < 17 ? 1 : hour >= 17 && hour < 20 ? 2 : -1;
    if (+clock[1] < 1 || +clock[1] > 12 || idx === -1 || (slot && slots[idx] !== slot))
      slot = undefined;
    else slot = slots[idx];
  }
  // A rejected date must not inherit the previous slot. Only a clear
  // correction like "subah nahi, shaam" can keep the previous day.
  const dates = t.match(
    /\b(?:day after tomorrow|today|tomorr?ow|tmrw?|kal|parson?|aaj|sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|\d{4}-\d{2}-\d{2}|\d{1,2}(?:nd|rd|th|st)?[ /-]+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b|कल|आज|परसों|நாளை\s*மறுநாள்|நாளை|இன்று/g,
  );
  if ((dates?.length ?? 0) > 1 || clocks.length > 1) invalid = true;
  const rejection =
    /\b(?:not|except|never|cannot|can['’]?t|won['’]?t|don['’]?t|unavailable|unable|nahi|nhi|nahin|mat)\b|नहीं|नही|मत |வேண்டாம்|முடியாது|இல்லை/.test(
      t,
    );
  const slotCorrection = hits.length === 2 && positive.length === 1 && !clock && !day;
  if (rejection && (day || clock || hits.length) && !slotCorrection) invalid = true;
  if (day && /\bno\s+(?:delivery|tomorrow|today|on\s+|this\s+|next\s+)/.test(t)) invalid = true;
  const hour = new Date(now + 19800000).getUTCHours();
  if (day === today && slot && hour >= [9, 12, 17][slots.indexOf(slot)]) invalid = true;
  return { day, slot, invalid, unclear: (hits.length > 0 || !!clock) && !slot };
}
// Keep transport IDs, contacts and payment details out of stored chat.
export function mask(t: string) {
  return t
    .replace(/[\w.+-]+@[\w.-]+/gi, '[contact]')
    .replace(/(?:\+?\d[\s().-]*){9,}/g, '[number]')
    .replace(/\b(?:otp|cvv|upi pin)[\s:=]*\d+/gi, '[private]')
    .replace(/(?:sk-|Bearer\s+)[A-Za-z0-9_-]{8,}/gi, '[secret]');
}
