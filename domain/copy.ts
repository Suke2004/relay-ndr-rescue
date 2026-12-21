import { languages, type Language, type Shipment, type Choice, type Policy } from './model.ts';

// Customer-facing text is controlled by the policy layer. No free-form model output.
export function pick(lang: Language, en: string, hinglish: string, hi: string, ta: string) {
  return [en, hinglish, hi, ta][languages.indexOf(lang)] || en;
}
export function response(s: Shipment, key: keyof typeof lines) {
  return lines[key][languages.indexOf(s.lang)];
}
export const lines = {
  Unreachable: [
    'We missed you on our delivery attempt. What day and time would work for another try?',
    'Delivery ke waqt aapse contact nahi hua. Dobara delivery kis din aur kis time karein?',
    'डिलीवरी के समय आपसे संपर्क नहीं हुआ। दोबारा किस दिन और किस समय आएँ?',
    'டெலிவரியின்போது உங்களைத் தொடர்புகொள்ள முடியவில்லை. மீண்டும் எந்த நாள், எந்த நேரத்தில் வரலாம்?',
  ],
  'Wrong address': [
    'We couldn’t find your address. Please share the house number, street and six-digit PIN.',
    'Address nahi mila. House number, street aur 6 digit PIN bhej dijiye.',
    'आपका पता नहीं मिला। मकान नंबर, गली और छह अंकों का पिन कोड भेजें।',
    'உங்கள் முகவரி கிடைக்கவில்லை. வீட்டு எண், தெரு, ஆறு இலக்க அஞ்சல் குறியீட்டைச் சொல்லுங்கள்.',
  ],
  'Missing landmark': [
    'Our rider could use a landmark. What should they look for nearby?',
    'Rider ke liye paas ka landmark bata sakte hain?',
    'कृपया पास की कोई पहचान बताइए।',
    'அருகில் உள்ள ஓர் அடையாளத்தைச் சொல்ல முடியுமா?',
  ],
  'Not ordered': [
    'Our rider heard that you didn’t order this parcel. Do you recognise the order, or should we return it?',
    'Rider ko bataya gaya ki aapne order nahi kiya. Aap parcel lenge ya wapas bhejein?',
    'हमें बताया गया कि आपने ऑर्डर नहीं किया। क्या आप पार्सल लेंगे या इसे वापस भेजें?',
    'நீங்கள் ஆர்டர் செய்யவில்லை என்று தகவல் வந்தது. பார்சல் வேண்டுமா அல்லது திருப்பி அனுப்பலாமா?',
  ],
  Refused: [
    'This parcel was declined. Would you like another attempt or should we return it?',
    'Parcel refuse hua tha. Dobara delivery karein ya wapas bhejein?',
    'पार्सल लेने से मना किया गया था। दोबारा भेजें या वापस करें?',
    'பார்சல் மறுக்கப்பட்டது. மீண்டும் அனுப்பவா அல்லது திருப்பி அனுப்பவா?',
  ],
  'COD issue': [
    'Cash payment didn’t work out. Would you like to request prepaid delivery or choose another slot?',
    'Cash payment nahi ho payi. Prepaid chahiye ya naya delivery time?',
    'नकद भुगतान नहीं हो पाया। प्रीपेड चाहिए या नया समय चुनेंगे?',
    'பணமாகச் செலுத்த முடியவில்லை. முன்பணம் செலுத்த விரும்புகிறீர்களா அல்லது வேறு நேரம் வேண்டுமா?',
  ],
  slot: [
    'Choose morning (9–12), afternoon (12–5), or evening (5–8), IST.',
    'Subah (9–12), dopahar (12–5) ya shaam (5–8) IST?',
    'सुबह (9–12), दोपहर (12–5) या शाम (5–8) IST?',
    'காலை (9–12), மதியம் (12–5) அல்லது மாலை (5–8) IST?',
  ],
  day: [
    'Which day in the next seven days works for you?',
    'Agle 7 din mein kaunsa din theek rahega?',
    'अगले सात दिनों में कौन सा दिन ठीक रहेगा?',
    'அடுத்த ஏழு நாட்களில் எந்த நாள் வசதியாக இருக்கும்?',
  ],
  pin: [
    'Please send the six-digit PIN for this address.',
    'Is address ka 6 digit PIN bhej dijiye.',
    'इस पते का छह अंकों वाला पिन कोड भेजें।',
    'இந்த முகவரிக்கான ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்புங்கள்.',
  ],
  street: [
    'Please send the house number and street.',
    'House number aur street bhej dijiye.',
    'मकान नंबर और गली भेजें।',
    'வீட்டு எண் மற்றும் தெருவை அனுப்புங்கள்.',
  ],
  unsupported: [
    'I can’t verify this PIN for this city. Please check it or ask for an operator.',
    'Is city ka PIN verify nahi hua. PIN check karein ya operator se baat karein.',
    'इस शहर का पिन सत्यापित नहीं हुआ। पिन जाँचें या ऑपरेटर से बात करें।',
    'இந்த நகருக்கான அஞ்சல் குறியீட்டைச் சரிபார்க்க முடியவில்லை. மீண்டும் பார்க்கவும் அல்லது உதவி கேட்கவும்.',
  ],
  stop: [
    'You’re opted out. No more reminders will be sent.',
    'Aapko ab koi reminder nahi aayega.',
    'अब आपको कोई रिमाइंडर नहीं भेजा जाएगा।',
    'இனி நினைவூட்டல் அனுப்பப்படாது.',
  ],
  close: [
    'I’ll close this chat now. No delivery change was made.',
    'Chat band kar raha hoon. Delivery mein koi change nahi hua.',
    'बातचीत यहीं समाप्त करते हैं। डिलीवरी में कोई बदलाव नहीं हुआ।',
    'இந்த உரையாடலை முடிக்கிறேன். டெலிவரியில் மாற்றம் இல்லை.',
  ],
  handoff: [
    'An operator will need to check this. I’ve paused automatic changes.',
    'Operator check karenge. Automatic changes ruk gaye hain.',
    'ऑपरेटर इसकी जाँच करेंगे। अपने आप बदलाव नहीं होगा।',
    'உதவியாளர் இதைச் சரிபார்ப்பார். தானியங்கி மாற்றங்கள் நிறுத்தப்பட்டன.',
  ],
  safe: [
    'I can help with delivery only. I can’t offer refunds or discounts. Never share payment details here.',
    'Main sirf delivery mein madad kar sakta hoon. Refund ya discount nahi de sakta. Payment details mat bhejiye.',
    'मैं केवल डिलीवरी में मदद कर सकता हूँ। रिफ़ंड या छूट नहीं दे सकता। भुगतान की जानकारी न भेजें।',
    'டெலிவரிக்கு மட்டுமே உதவ முடியும். பணம் திரும்பவோ தள்ளுபடியோ வழங்க முடியாது. பண விவரங்களை அனுப்பாதீர்கள்.',
  ],
  no: [
    'I’ve discarded that change. What would you prefer?',
    'Pichla change hata diya. Ab kya karna chahenge?',
    'वह बदलाव हटा दिया है। आप क्या चाहेंगे?',
    'அந்த மாற்றத்தை நீக்கிவிட்டேன். என்ன செய்ய விரும்புகிறீர்கள்?',
  ],
  clarify: [
    'Could you say that another way? I can help with delivery or connect you to an operator.',
    'Thoda aur batayenge? Main delivery mein help kar sakta hoon ya operator se jod sakta hoon.',
    'कृपया फिर से बताइए। मैं डिलीवरी में मदद कर सकता हूँ या ऑपरेटर से जोड़ सकता हूँ।',
    'வேறுவிதமாகச் சொல்ல முடியுமா? டெலிவரிக்கு உதவலாம் அல்லது உதவியாளருடன் இணைக்கலாம்.',
  ],
  reminder: [
    'One quick reminder. Do you still need help with this delivery?',
    'Ek reminder. Kya aapko abhi bhi delivery mein help chahiye?',
    'एक बार याद दिला रहे हैं। क्या आपको अभी भी डिलीवरी में मदद चाहिए?',
    'ஒரு நினைவூட்டல். டெலிவரிக்கு இன்னும் உதவி வேண்டுமா?',
  ],
  done: [
    'Confirmed. Your delivery request has been recorded.',
    'Ho gaya. Aapki delivery request darj ho gayi hai.',
    'आपका अनुरोध दर्ज हो गया है।',
    'உங்கள் டெலிவரி கோரிக்கை பதிவு செய்யப்பட்டது.',
  ],
  returned: [
    'Understood. The return is confirmed. Thank you.',
    'Theek hai, return confirm ho gaya. Shukriya.',
    'ठीक है, वापसी की पुष्टि हो गई है। धन्यवाद।',
    'திருப்பி அனுப்புவது உறுதியானது. நன்றி.',
  ],
  pending: [
    'I’m checking the carrier record. Please don’t submit again.',
    'Carrier record check ho raha hai. Dobara mat bhejiye.',
    'रिकॉर्ड की जाँच हो रही है। दोबारा अनुरोध न भेजें।',
    'பதிவைச் சரிபார்க்கிறேன். மீண்டும் அனுப்ப வேண்டாம்.',
  ],
};
export function greeting(s: Shipment, rule: Policy) {
  const hello =
    rule.tone === 'Friendly' ? pick(s.lang, 'Hi!', 'Namaste!', 'नमस्ते!', 'வணக்கம்!') + ' ' : '';
  return hello + s.brand + ' · ' + response(s, s.reason);
}
export function confirmText(s: Shipment, c: Choice) {
  const word = (...args: [string, string, string, string]) => pick(s.lang, ...args);
  let summary = c.detail;
  if (c.kind === 'Reschedule') {
    const period = c.slot!.startsWith('Morning')
      ? word('Morning', 'Subah', 'सुबह', 'காலை')
      : c.slot!.startsWith('Evening')
        ? word('Evening', 'Shaam', 'शाम', 'மாலை')
        : word('Afternoon', 'Dopahar', 'दोपहर', 'மதியம்');
    summary = c.day + ' · ' + period + ' ' + c.slot!.slice(c.slot!.indexOf('(')) + ' IST';
  }
  if (c.kind === 'Return')
    summary = word(
      'Return this parcel to the sender',
      'Parcel wapas bhejna',
      'पार्सल वापस भेजना',
      'பார்சலைத் திருப்பி அனுப்புவது',
    );
  if (c.kind === 'Prepaid')
    summary = word(
      'Request prepaid delivery. No payment is taken here',
      'Prepaid ki request. Yahan payment nahi li jaati',
      'प्रीपेड का अनुरोध। यहाँ भुगतान नहीं लिया जाता',
      'முன்பணம் கோரிக்கை. இங்கே பணம் பெறப்படாது',
    );
  if (c.kind === 'Address')
    summary = word('New address', 'Naya address', 'नया पता', 'புதிய முகவரி') + ' · ' + c.detail;
  if (c.kind === 'Landmark')
    summary = word('Landmark', 'Landmark', 'पहचान', 'அடையாளம்') + ' · ' + c.detail;
  return (
    summary +
    '. ' +
    word(
      'Is that correct? Reply Yes or send a correction.',
      'Sahi hai? Haan likhein ya change batayein.',
      'सही है? हाँ लिखें या बदलाव बताएँ।',
      'சரியா? ஆம் என பதிலளிக்கவும் அல்லது மாற்றத்தைச் சொல்லவும்.',
    )
  );
}
