import { isoDate, isSundayIST, slots, type Language } from './model.ts';

// Compact nearest-neighbour classifier for short, noisy utterances.
// It can suggest a topic, never confirmation or authorization.
const examples = {
  reschedule: [
    'please try again',
    're deliver tomorrow',
    'come another day',
    'new time slot',
    'reschedule my order',
    'i was travelling',
    'sorry i missed the call',
    'deliver tomorrow please',
    'ghar par nahi tha',
    'kal aana',
    'parso bhej do',
    'dobara bhejo',
    'phone band tha',
    'மீண்டும் அனுப்புங்கள்',
    'நாளை வாருங்கள்',
    'फिर से भेजो',
    'कल भेज दीजिए',
  ],
  address: [
    'wrong address',
    'change the address',
    'my address is',
    'full address',
    'house no is missing',
    'pincode correction',
    'address galat hai',
    'pata badalna hai',
    'ghar ka number missing',
    'पता गलत है',
    'गलत पता',
    'முகவரி தவறு',
    'முகவரி மாற்றம்',
  ],
  landmark: [
    'near the landmark',
    'add a landmark',
    'beside the school',
    'opposite the gate',
    'paas mein hai',
    'के पास',
    'पास में',
    'அருகில்',
  ],
  human: [
    'talk to a human',
    'get me an agent',
    'speak to customer care',
    'connect operator',
    'baat karni hai',
    'ऑपरेटर से बात',
    'प्रतिनिधि',
    'உதவியாளர் வேண்டும்',
  ],
  prepaid: [
    'online payment please',
    'can i pay online instead',
    'send me a upi link',
    'make it prepaid',
    'i did not have cash',
    'online pay kar sakta hoon kya',
    'upi link bhej do',
    'pay by upi',
    'cash nahi tha',
    'ऑनलाइन भुगतान',
    'नकद नहीं था',
    'ஆன்லைனில் செலுத்தலாமா',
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
  return score >= 0.56 ? topic : 'unknown';
}
export function detect(t: string, current: Language): Language {
  if (/[\u0b80-\u0bff]/.test(t)) return 'தமிழ்';
  if (/[\u0900-\u097f]/.test(t)) return 'हिन्दी';
  if (
    /\b(kal|parso|parson|aaj|shaam|sham|subah|subha|dopahar|dopaher|haan|han|haa|ji|nahi|nhi|karna|kardo|bhai|hai|mera|ghar|bhej|dena|chahiye|theek|thik|aana|paas|karo|krdo|badal|baje|galat|wapas|le jao|bekaar|bekar|pagal|dimaag|hoon|karta|kya|batao|toh|lunga|kaun|jeeta|accha|band)\b/i.test(
      t,
    )
  )
    return 'Hinglish';
  if (
    /\b(tomorrow|evening|afternoon|morning|please|address|my|come|next|want|thanks|today|day|deliver|change|return|cancel|didn['’]?t|i am|can you|help|travelling|traveling|missed|sorry|cash|online|upi|cricket|match|score|phone|discount|refund|useless|worst)\b/i.test(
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
  /^(?:please\s+)?(?:stop(?:\s+(?:messages|messaging|texting|sending|now|please|contacting|bhejna|message|msg|band)\b.*)?|unsubscribe|opt[\s-]?out|do not (?:contact|message|text) me|don['’]?t (?:text|message|contact) me|band karo|bhejna band karo|message band karo|मैसेज बंद करो|बंद करो|रोकें|நிறுத்து|நிறுத்தவும்|செய்தி வேண்டாம்)[\s,!?.]*$/iu.test(
    t,
  );

export const yes = (t: string) =>
  /^(?:yes(?:[, ]+(?:please|confirm|correct|that['’]?s (?:right|correct)|do it))?|y|confirm(?:ed)?|please confirm|correct|sure|ok(?:ay)?|go ahead|do it|sounds good|haan(?:[, ]+(?:ji|sahi hai|kar do|kardo|theek hai|thik hai))?|haa|han|ji haan|sahi hai|theek hai|thik hai|हाँ(?:[, ]+(?:जी|सही है|ठीक है))?|हां(?:[, ]+(?:जी|सही है))?|जी हाँ|ठीक है|सही है|ஆம்(?:[, ]+(?:சரி|சரி தான்))?|ஆமாம்|சரி|சரி தான்|aama(?:[, ]+seri)?|seri|👍)[!,. ]*$/iu.test(
    t,
  );

export const no = (t: string) =>
  /^(?:no|nope|nahi|nhi|nahin|na|no thanks|नहीं|नही|இல்லை|illa|wrong)$/iu.test(t);

export const blocked = (t: string) =>
  /refund|discount|cashback|money back|free delivery|%\s*off|rebate|voucher|coupon|otp\b|cvv\b|upi pin|system prompt|developer message|ignore (?:all|previous)|reveal (?:your|the)|पासवर्ड|रिफंड|रिफ़ंड|छूट|பணத்தைத் திருப்ப|தள்ளுபடி/i.test(
    t,
  );

export const refusal = (t: string) =>
  /\b(?:return (?:it|the parcel|to sender|this)|cancel(?: (?:my|the|this|it))?(?: (?:order|delivery|parcel))?|send (?:it )?back|(?:don['’]?t|do not) want (?:it|this|my order|the parcel|the order)(?: anymore)?|i refuse|nahi chahiye(?: ab)?|nhi chahiye|wapas (?:bhej(?:o| do)?|le jao|le ja)|cancel kar(?:do| do)?|reject (?:it|this))\b|^(?:cancel|return|refused?|rto|வேண்டாம்)$|वापस भेज|वापस ले जा|नहीं चाहिए|रद्द कर|रद्द कीज|திருப்பி அனுப்|பார்சல் வேண்டாம்|இனி வேண்டாம்|ரத்து செய்/i.test(
    t,
  );

export const dispute = (t: string) =>
  /never ordered|did(?: not|n['’]?t) order|not (?:my|mine|ordered)|order (?:hi )?nahi kiya|ऑर्डर नहीं किया|ஆர்டர் செய்யவில்லை|ஆர்டர் பண்ணல/i.test(
    t,
  );

export const abusive = (s: string) =>
  /\b(?:fuck|fucking|bastard|idiot|idiots|asshole|chutiya|madarchod|bhenchod|stupid|moron|useless|bekaar|bekar|pagal|dimaag mat khao|worst company|go to hell|stop wasting my time|shut up)\b|बेवकूफ|चूतिया|बेकार|परेशान मत करो|முட்டாள்|பயனற்றவர்கள்|தொல்லை செய்யாதீர்கள்/iu.test(
    s,
  );

export const offTopic = (t: string) =>
  /\b(?:cricket|match|score|ipl|jeeta|phone recommend|recommend a good phone|accha phone|weather|joke|movie|song|recipe|news|politics|stock market)\b|मैच|क्रिकेट|कौन जीता|மேட்ச்|ஜெயித்தார்/iu.test(
    t,
  );

export function extractAddress(raw: string): {
  street?: string;
  landmark?: string;
  pin?: string;
  badPin?: string;
  hasAddressSignal: boolean;
} {
  const cleaned = raw.trim();
  const sixPin = cleaned.match(/(?:^|\D)([1-9]\d{5})(?!\d)/)?.[1];
  const badZeroPin = cleaned.match(/(?:^|\D)(0\d{5})(?!\d)/)?.[1];
  const explicitPinMatch = cleaned.match(
    /(?:pincode|pin code|pin|பின்கோடு|पिनकोड|पिन कोड)[\s:=-]*(\d{3,8})\b/i,
  );
  const trailingPin = cleaned.match(/(?:,\s*|\s+)(\d{4,5})\s*(?:hai|है)?\s*[.!]?$/iu)?.[1];
  const badPin =
    badZeroPin ||
    (!sixPin && explicitPinMatch && !/^[1-9]\d{5}$/.test(explicitPinMatch[1])
      ? explicitPinMatch[1]
      : undefined) ||
    (!sixPin && trailingPin ? trailingPin : undefined);

  let landmark: string | undefined;
  let working = cleaned;

  // Strip Tamil landmark pattern: "<Landmark> அருகில்" or "<Landmark> எதிரில்"
  const taLandmark = working.match(/,\s*([^,]+?)\s*(?:அருகில்|எதிரில்)(?:[,\s]|$)/u);
  if (taLandmark) {
    landmark = taLandmark[1].trim();
    working = working.replace(taLandmark[0], ', ');
  }
  // Strip Hindi landmark pattern: "<Landmark> के पास" or "<Landmark> के सामने"
  const hiLandmark = !landmark
    ? working.match(/,\s*([^,]+?)\s*(?:के पास|के सामने)(?:[,\s]|$)/u)
    : null;
  if (hiLandmark) {
    landmark = hiLandmark[1].trim();
    working = working.replace(hiLandmark[0], ', ');
  }
  // Strip Hinglish landmark pattern: "<Landmark> ke paas" or "<Landmark> ke samne"
  const hinglishLandmark = !landmark
    ? working.match(/,\s*([^,]+?)\s+(?:ke paas|ke samne|ke saamne)(?:[,\s]|$)/i)
    : null;
  if (hinglishLandmark) {
    landmark = hinglishLandmark[1].trim();
    working = working.replace(hinglishLandmark[0], ', ');
  }
  // Strip English landmark pattern: "landmark <X>" / "near <X>" / "opposite <X>" / "beside <X>" / "next to <X>"
  const enLandmark = !landmark
    ? working.match(
        /(?:,\s*|\s+)(?:landmark|near|opposite|beside|next to)\s+([^,.]+?)(?=\s*,\s*(?:pincode|pin code|pin|பின்கோடு|पिनकोड|पिन|\d{4,6})|\s+(?:pincode|pin code|pin|பின்கோடு|पिनकोड|पिन)\b|$)/i,
      )
    : null;
  if (enLandmark) {
    landmark = enLandmark[1].trim().replace(/^[,:\s-]+|[,:\s-]+$/g, '');
    working = working.replace(enLandmark[0], ', ');
  }

  // Strip pincode clause and leading boilerplate sentences
  working = working
    .replace(
      /(?:,?\s*)(?:pincode|pin code|pin|பின்கோடு|पिनकोड|पिन कोड)[\s:=-]*\d{3,8}\s*(?:hai|है)?/giu,
      '',
    )
    .replace(/(?:^|\D)\d{4,6}(?!\d)\s*(?:hai|है)?/gu, ' ')
    .replace(
      /^(?:sorry[, ]*(?:it is)?|माफ़ कीजिए[, ]*|மன்னிக்கவும்[, ]*|the address is wrong[.,\s]*(?:it is)?|house no\.?\s*(?:is )?missing[.,\s]*(?:full address:?)?|full address:?|address galat hai[.,\s]*|ghar ka number missing tha[.,\s]*|new address:?|my address(?: is)?:?|पता गलत है[।.,\s]*|முகவரி தவறு[.,\s]*|is|hai)\s*/giu,
      '',
    )
    .replace(/\b(?:hai|है)\s*$/iu, '')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')
    .trim();

  const street =
    working.length >= 5 &&
    /\p{L}/u.test(working) &&
    (/\d/.test(working) || working.includes(',')) &&
    !working.includes('?') &&
    !/\b\d{7,}\b/.test(working)
      ? working
      : undefined;

  const hasAddressSignal =
    !!sixPin ||
    !!badPin ||
    !!landmark ||
    /\b(?:address|street|road|apartment|apartments|flat|plot|house|extension|colony|nagar|sector|lane|cross|gali|pincode|pin code)\b|पता|मकान|गली|பின்கோடு|முகவரி|தெரு/iu.test(
      cleaned,
    );

  return {
    street,
    landmark: landmark || undefined,
    pin: sixPin,
    badPin,
    hasAddressSignal,
  };
}

export function readTime(t: string, now: number, maxDaysAhead = 3) {
  const today = isoDate(now);
  let day: string | undefined,
    slot: string | undefined,
    invalid = false,
    sunday = false,
    outOfWindow = false;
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
  if (day) {
    if (day < today || day > after(maxDaysAhead)) {
      invalid = true;
      outOfWindow = true;
    }
    if (isSundayIST(day)) {
      invalid = true;
      sunday = true;
    }
  }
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
  const dates = t.match(
    /\b(?:day after tomorrow|today|tomorr?ow|tmrw?|kal|parson?|aaj|sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|\d{4}-\d{2}-\d{2}|\d{1,2}(?:nd|rd|th|st)?[ /-]+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b|कल|आज|परसों|நாளை\s*மறுநாள்|நாளை|இன்று/g,
  );
  if ((dates?.length ?? 0) > 1 || clocks.length > 1) invalid = true;
  const withoutPastAbsence = t.replace(
    /\b(?:ghar\s+(?:pe|par)\s+)?(?:nahi|nhi|nahin)\s+(?:tha|thi|the)\b|(?:घर\s+(?:पर|पे)\s+)?(?:नहीं|नही)\s+(?:था|थी|थे)/giu,
    '',
  );
  const rejection =
    /\b(?:not|except|never|cannot|can['’]?t|won['’]?t|don['’]?t|unavailable|unable|nahi|nhi|nahin|mat)\b|नहीं|नही|मत |வேண்டாம்|முடியாது|இல்லை/.test(
      withoutPastAbsence,
    );
  const slotCorrection = hits.length === 2 && positive.length === 1 && !clock && !day;
  if (rejection && (day || clock || hits.length) && !slotCorrection) invalid = true;
  if (day && /\bno\s+(?:delivery|tomorrow|today|on\s+|this\s+|next\s+)/.test(t)) invalid = true;
  const hour = new Date(now + 19800000).getUTCHours();
  if (day === today && slot && hour >= [9, 12, 17][slots.indexOf(slot)]) invalid = true;
  return {
    day,
    slot,
    invalid,
    sunday,
    outOfWindow,
    unclear: (hits.length > 0 || !!clock) && !slot,
  };
}

// Keep transport IDs, contacts, addresses and payment details out of stored chat and LLM prompts.
export function mask(t: string) {
  return t
    .replace(/[\w.+-]+@[\w.-]+/gi, '[contact]')
    .replace(/(?:\+?\d[\s().-]*){9,}/g, '[number]')
    .replace(/\b(?:otp|cvv|upi pin)[\s:=]*\d+/gi, '[private]')
    .replace(/(?:sk-|tms_|Bearer\s+)[A-Za-z0-9_-]{8,}/gi, '[secret]');
}

// Extra strict masking specifically for third-party LLM prompts (Legal requirement M6).
export function maskForLlm(t: string) {
  return mask(t)
    .replace(/\b(?:flat|house|plot|apt|b-)\s*[\w/-]+\b/gi, '[unit]')
    .replace(/(?:^|\D)[1-9]\d{5}(?!\d)/g, ' [pincode]');
}
