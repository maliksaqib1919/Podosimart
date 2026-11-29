import { PRODUCTS } from '../data/seed';

const HINDI_NUMBER_WORDS: Record<string, number> = {
  ek: 1,
  aik: 1,
  one: 1,
  a: 1,
  'एक': 1,
  'এক': 1,
  'একটা': 1,
  do: 2,
  two: 2,
  double: 2,
  'दो': 2,
  'दोन': 2,
  'দুই': 2,
  'দুটো': 2,
  teen: 3,
  tin: 3,
  three: 3,
  'तीन': 3,
  'তিন': 3,
  'তিনটে': 3,
  char: 4,
  chaar: 4,
  four: 4,
  'चार': 4,
  'চার': 4,
  'চারটে': 4,
  paanch: 5,
  panch: 5,
  five: 5,
  'पांच': 5,
  'पाँच': 5,
  'पाच': 5,
  'পাঁচ': 5,
  chhe: 6,
  cheh: 6,
  six: 6,
  'छह': 6,
  'सहा': 6,
  'ছয়': 6,
  saat: 7,
  seven: 7,
  'सात': 7,
  'সাত': 7,
  aath: 8,
  eight: 8,
  'आठ': 8,
  'আট': 8,
  nau: 9,
  nine: 9,
  'नौ': 9,
  'নয়': 9,
  das: 10,
  ten: 10,
  'दस': 10,
  'दहा': 10,
  'দশ': 10,
};

const OUT_OF_STOCK_PATTERNS = [
  'khatam',
  'khtm',
  'khatm',
  'nahi hai',
  'nahin hai',
  'nhi hai',
  'out of stock',
  'out',
  'over',
  'empty',
  'band',
  'finished',
  'finish',
  'unavailable',
  'stock out',
  'nai hai',
  'खत्म',
  'खतम',
  'नहीं',
  'संपले',
  'संपला',
  'नाही',
  'শেষ',
  'নেই',
];

const IN_STOCK_PATTERNS = [
  'aa gaya',
  'aagaya',
  'aa gya',
  'stock mein',
  'stock me',
  'in stock',
  'available',
  'restock',
  'restocked',
  'back',
  'chalu',
  'mil raha',
  'aa gayi',
  'aayi hai',
  'आ गया',
  'आ गई',
  'स्टॉक में',
  'आला',
  'आले',
  'उपलब्ध',
  'এসেছে',
  'স্টকে',
];

const ORDER_CONFIRMATION_PATTERNS = [
  'order place kar do',
  'place kar do',
  'place kardo',
  'order kar do',
  'order kardo',
  'confirm kar do',
  'confirm kardo',
  'haan kar do',
  'han kar do',
  'haan kardo',
  'haan place',
  'haan confirm',
  'theek hai',
  'thik hai',
  'done kar do',
  'place order',
  'place my order',
  'confirm order',
  'confirm my order',
  'yes please',
  'yes confirm',
  'yes place',
  'okay place',
  'ok place',
  'go ahead',
  'checkout',
  'bhej do',
  'bhejo',
  'ऑर्डर प्लेस',
  'ऑर्डर कर दो',
  'ऑर्डर कन्फर्म',
  'प्लेस कर दो',
  'कन्फर्म कर दो',
  'हाँ कर दो',
  'हां कर दो',
  'ठीक है',
  'भेज दो',
  'অর্ডার প্লেস',
  'অর্ডার কনফার্ম',
  'অর্ডার করে দিন',
  'কনফার্ম করুন',
  'হ্যাঁ করে দিন',
  'ঠিক আছে',
  'পাঠিয়ে দিন',
  'ऑर्डर प्लेस करा',
  'ऑर्डर कन्फर्म करा',
  'ऑर्डर करा',
  'कन्फर्म करा',
  'हो करा',
  'होय करा',
  'ठीक आहे',
  'पाठवा',
];

const SHORT_CONFIRMATION_WORDS = new Set([
  'ok',
  'okay',
  'yes',
  'yep',
  'yeah',
  'confirm',
  'confirmed',
  'done',
  'haan',
  'han',
  'ha',
  'ji',
  'haanji',
  'bilkul',
  'हाँ',
  'हां',
  'जी',
  'कन्फर्म',
  'ডান',
  'হ্যাঁ',
  'কনফার্ম',
  'हो',
  'होय',
]);

const ORDER_NEGATION_WORDS = [
  'nahi',
  'nahin',
  'mat ',
  'cancel',
  'stop',
  "don't",
  'dont',
  'not yet',
  'wait',
  'ruko',
  'नहीं',
  'मत ',
  'रुक',
  'না',
  'বাতিল',
  'नाही',
  'नको',
  'थांबा',
];

export function isOrderConfirmationPhrase(transcript: string): boolean {
  const cleaned = transcript
    .toLowerCase()
    .replace(/[।.,!?'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;

  if (ORDER_NEGATION_WORDS.some((neg) => cleaned.includes(neg))) {
    return false;
  }

  if (ORDER_CONFIRMATION_PATTERNS.some((p) => cleaned.includes(p))) {
    return true;
  }

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length <= 4 && words.some((w) => SHORT_CONFIRMATION_WORDS.has(w))) {
    return true;
  }

  return false;
}

/**
 * STRICT checkout intent detector for State 1 (TAKING_ORDER -> AWAITING_VERIFICATION).
 * Casual words like "okay", "haan", "theek hai", "yes", "ji", or background noise
 * MUST NEVER trigger checkout verification.
 */
const STRICT_CHECKOUT_INTENT_PATTERNS = [
  'place order',
  'place my order',
  'place the order',
  'place this order',
  'place it',
  'order place',
  'place kar do',
  'place kardo',
  'place karo',
  'place kar dijiye',
  'place kardijiye',
  'order kar do',
  'order kardo',
  'order karo',
  'order kar dijiye',
  'order kardijiye',
  'order bhej do',
  'order bhej dijiye',
  'order bhejo',
  'order laga do',
  'order lagao',
  'book order',
  'book kar do',
  'book karo',
  'send order',
  'submit order',
  'checkout',
  'check out',
  'bas itna hi',
  'bas itna',
  'itna hi',
  'that is all',
  "that's all",
  'thats all',
  'ready to order',
  'ready to checkout',
  'finish order',
  'complete order',
  'confirm order',
  'confirm my order',
  'confirm the order',
  'confirm kar do',
  'confirm kardo',
  'confirm karo',
  'confirm kar dijiye',
  'order confirm',
  'order pakka',
  'bill bana do',
  'bill kar do',
  'ऑर्डर प्लेस',
  'ऑर्डर कर दो',
  'ऑर्डर करो',
  'ऑर्डर कर दीजिए',
  'ऑर्डर भेज दो',
  'ऑर्डर भेजो',
  'प्लेस कर दो',
  'प्लेस करो',
  'प्लेस कर दीजिए',
  'कन्फर्म कर दो',
  'कन्फर्म करो',
  'कन्फर्म कर दीजिए',
  'बस इतना ही',
  'बस इतना',
  'ऑर्डर कन्फर्म',
  'ऑर्डर पक्का',
  'चेकआउट',
  'অর্ডার প্লেস',
  'অর্ডার করে দিন',
  'অর্ডার করুন',
  'ব্যাস এটুকুই',
  'এটুকুই',
  'অর্ডার কনফার্ম',
  'চেকআউট',
  'ऑर्डर करा',
  'ऑर्डर प्लेस करा',
  'बस एवढेच',
  'एवढेच',
  'ऑर्डर कन्फर्म करा',
];

const STRICT_CANCEL_INTENT_PATTERNS = [
  'cancel',
  'nahi',
  'nahin',
  'nhi',
  'mat karo',
  'mat kar',
  'mat bhejo',
  'ruko',
  'ruk jao',
  'stop',
  'edit',
  'change',
  'badlo',
  'galat',
  'wrong',
  'not now',
  "don't place",
  'dont place',
  'नहीं',
  'मत करो',
  'रुक',
  'रद्द',
  'बदलो',
  'गलत',
  'বাতিল',
  'না',
  'দাঁড়ান',
  'পাল্টান',
  'नाही',
  'नको',
  'थांबा',
  'रद्द करा',
  'बदला',
];

const REMOVE_ITEM_PATTERNS = [
  'remove',
  'delete',
  'hata do',
  'hatao',
  'nikal do',
  'kam kar do',
  'minus',
  'हटा दो',
  'हटाओ',
  'निकाल दो',
  'বাদ দিন',
  'সরিয়ে দিন',
  'काढून टाका',
  'कमी करा',
];

export function isCheckoutIntentPhrase(transcript: string): boolean {
  const cleaned = toAsciiDigits(transcript)
    .toLowerCase()
    .replace(/[।.,!?'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;

  if (STRICT_CANCEL_INTENT_PATTERNS.some((neg) => cleaned.includes(neg))) {
    return false;
  }

  return STRICT_CHECKOUT_INTENT_PATTERNS.some((p) => cleaned.includes(p));
}

export function isCancelIntentPhrase(transcript: string): boolean {
  const cleaned = transcript
    .toLowerCase()
    .replace(/[।.,!?'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;

  const words = cleaned.split(' ').filter(Boolean);
  if (words.includes('no') || words.includes('nope') || words.includes('cancel')) {
    return true;
  }
  return STRICT_CANCEL_INTENT_PATTERNS.some((p) => cleaned.includes(p));
}

export function isRemoveItemIntentPhrase(transcript: string): boolean {
  const cleaned = transcript.toLowerCase().trim();
  return REMOVE_ITEM_PATTERNS.some((p) => cleaned.includes(p));
}

const SIMPLE_AFFIRMATIVE_PATTERNS = new Set([
  'haan',
  'han',
  'ha',
  'haan ji',
  'hanji',
  'han ji',
  'ji haan',
  'ji han',
  'yes',
  'yes please',
  'yeah',
  'yep',
  'yup',
  'ok',
  'okay',
  'sure',
  'bilkul',
  'done',
  'confirm',
  'pakka',
  'theek hai',
  'thik hai',
  'kar do',
  'kardo',
  'place karo',
  'हाँ',
  'हां',
  'जी हाँ',
  'बिल्कुल',
  'হ্যাঁ',
  'হ্যাঁ করুন',
  'हो',
  'होय',
  'नक्की',
  'aama',
  'sari',
]);

export function isSimpleAffirmativePhrase(transcript: string): boolean {
  const cleaned = toAsciiDigits(transcript)
    .toLowerCase()
    .replace(/[।.,!?'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return false;
  if (isCancelIntentPhrase(cleaned)) return false;
  if (SIMPLE_AFFIRMATIVE_PATTERNS.has(cleaned)) return true;
  return /^(?:haan|han|yes|yeah|ok|okay|ji|bilkul)\s+(?:kar\s*do|kardo|place|confirm|pakka|order|bhej\s*do|please|ji)$/i.test(
    cleaned,
  );
}

const SINGLE_DIGIT_WORDS: Record<string, string> = {
  zero: '0',
  oh: '0',
  shunya: '0',
  poojyam: '0',
  'शून्य': '0',
  'शुन्य': '0',
  'শূন্য': '0',
  one: '1',
  won: '1',
  ek: '1',
  aik: '1',
  onnu: '1',
  onru: '1',
  'एक': '1',
  'এক': '1',
  two: '2',
  to: '2',
  too: '2',
  tu: '2',
  do: '2',
  don: '2',
  dui: '2',
  rendu: '2',
  irandu: '2',
  'दो': '2',
  'दोन': '2',
  'দুই': '2',
  three: '3',
  tree: '3',
  free: '3',
  teen: '3',
  tin: '3',
  moonu: '3',
  moondru: '3',
  'तीन': '3',
  'তিন': '3',
  four: '4',
  for: '4',
  fore: '4',
  char: '4',
  chaar: '4',
  naalu: '4',
  naangu: '4',
  'चार': '4',
  'চার': '4',
  five: '5',
  paanch: '5',
  panch: '5',
  paach: '5',
  anju: '5',
  ainthu: '5',
  'पांच': '5',
  'पाँच': '5',
  'पाच': '5',
  'পাঁচ': '5',
  six: '6',
  chhe: '6',
  cheh: '6',
  choy: '6',
  saha: '6',
  aaru: '6',
  'छह': '6',
  'छे': '6',
  'सहा': '6',
  'ছয়': '6',
  seven: '7',
  saat: '7',
  sat: '7',
  ezhu: '7',
  'सात': '7',
  'সাত': '7',
  eight: '8',
  ate: '8',
  aath: '8',
  ath: '8',
  ettu: '8',
  'आठ': '8',
  'আট': '8',
  nine: '9',
  nau: '9',
  nav: '9',
  noy: '9',
  ombathu: '9',
  'नौ': '9',
  'नऊ': '9',
  'নয়': '9',
};

const ENGLISH_TEENS: Record<string, number> = {
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const ENGLISH_TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const ENGLISH_ONES: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
};

const INDIC_TWO_DIGIT_WORDS: Record<string, string> = {
  das: '10', 'दस': '10', 'दहा': '10', 'দশ': '10',
  gyarah: '11', gyara: '11', 'ग्यारह': '11', 'अकरा': '11', 'এগারো': '11',
  barah: '12', bara: '12', baarah: '12', 'बारह': '12', 'बारा': '12', 'বারো': '12',
  terah: '13', tera: '13', 'तेरह': '13', 'तेरा': '13', 'তেরো': '13',
  chaudah: '14', chauda: '14', choda: '14', 'चौदह': '14', 'चौदा': '14', 'চোদ্দ': '14',
  pandrah: '15', pandra: '15', 'पंद्रह': '15', 'पंधरा': '15', 'পনেরো': '15',
  solah: '16', sola: '16', 'सोलह': '16', 'सोळा': '16', 'ষোলো': '16',
  satrah: '17', satra: '17', 'सत्रह': '17', 'सतरा': '17', 'সতেরো': '17',
  atharah: '18', athara: '18', 'अठारह': '18', 'अठरा': '18', 'আঠারো': '18',
  unnis: '19', unnees: '19', 'उन्नीस': '19', 'उन्निस': '19', 'एकोणीस': '19', 'উনিশ': '19',
  bees: '20', bis: '20', 'बीस': '20', 'बिस': '20', 'वीस': '20', 'কুড়ি': '20', 'বিশ': '20',
  ikkis: '21', ikkees: '21', ekkis: '21', 'इक्कीस': '21', 'इक्किस': '21', 'एकवीस': '21', 'একুশ': '21',
  bais: '22', baais: '22', bayis: '22', 'बाईस': '22', 'बाइस': '22', 'बावीस': '22', 'বাইশ': '22',
  teis: '23', teyis: '23', taees: '23', 'तेईस': '23', 'तेइस': '23', 'तेवीस': '23', 'তেইশ': '23',
  chaubis: '24', chaubees: '24', chobis: '24', 'चौबीस': '24', 'चौबिस': '24', 'चोवीस': '24', 'চব্বিশ': '24',
  pachis: '25', pachchis: '25', pachees: '25', 'पच्चीस': '25', 'पचिस': '25', 'पच्चिस': '25', 'पंचवीस': '25', 'পঁচিশ': '25',
  chhabbis: '26', chhabis: '26', chhabbees: '26', 'छब्बीस': '26', 'छब्बिस': '26', 'सव्वीस': '26', 'ছাব্বিশ': '26',
  sattais: '27', satais: '27', sattaees: '27', 'सत्ताईस': '27', 'सत्ताइस': '27', 'सत्तावीस': '27', 'সাতাশ': '27',
  atthais: '28', athais: '28', atthaees: '28', 'अट्ठाईस': '28', 'अट्ठाइस': '28', 'अठ्ठावीस': '28', 'আঠাশ': '28',
  untis: '29', untees: '29', 'उनतीस': '29', 'उनतिस': '29', 'एकोणतीस': '29', 'উনত্রিশ': '29',
  tees: '30', tis: '30', 'तीस': '30', 'तिस': '30', 'ত্রিশ': '30',
  ikatis: '31', iktees: '31', iktis: '31', ektis: '31', 'इकतीस': '31', 'इकतिस': '31', 'एकतीस': '31', 'একত্রিশ': '31',
  battis: '32', batees: '32', battees: '32', 'बत्तीस': '32', 'बत्तिस': '32', 'বত্রিশ': '32',
  taintis: '33', taintees: '33', tentis: '33', 'तैंतीस': '33', 'तैंतिस': '33', 'तेहतीस': '33', 'তেত্রিশ': '33',
  chauntis: '34', chauntees: '34', chautis: '34', 'चौंतीस': '34', 'चौतीस': '34', 'চৌত্রিশ': '34',
  paintis: '35', paintees: '35', pentis: '35', 'पैंतीस': '35', 'पैंतिस': '35', 'पस्तीस': '35', 'পঁয়ত্রিশ': '35',
  chhatis: '36', chhattees: '36', chhattis: '36', 'छत्तीस': '36', 'छत्तिस': '36', 'ছত্রিশ': '36',
  saintis: '37', saintees: '37', sentis: '37', 'सैंतीस': '37', 'सैंतिस': '37', 'सदतीस': '37', 'সাঁইত্রিশ': '37',
  adtis: '38', adtees: '38', artis: '38', 'अड़तीस': '38', 'अडतीस': '38', 'আটত্রিশ': '38',
  untalis: '39', untalees: '39', 'उनतालीस': '39', 'उनतालिस': '39', 'एकोणचाळीस': '39', 'উনচল্লিশ': '39',
  chalis: '40', chaalis: '40', chalees: '40', 'चालीस': '40', 'चालिस': '40', 'चाळीस': '40', 'চল্লিশ': '40',
  iktalis: '41', iktalees: '41', ektalis: '41', 'इकतालीस': '41', 'इकतालिस': '41', 'एकेचाळीस': '41', 'একচল্লিশ': '41',
  bayalis: '42', bayaalis: '42', bayalees: '42', 'बयालीस': '42', 'बयालिस': '42', 'बेचाळीस': '42', 'বিয়াল্লিশ': '42',
  taintalis: '43', taintalees: '43', 'तैंतालीस': '43', 'त्रेचाळीस': '43', 'তেতাল্লিশ': '43',
  chauwalis: '44', chawalis: '44', chawaalis: '44', 'चवालीस': '44', 'चवालिस': '44', 'चव्वेचाळीस': '44', 'চুয়াল্লিশ': '44',
  paintalis: '45', paintalees: '45', 'पैंतालीस': '45', 'पैंतालिस': '45', 'पंचेचाळीस': '45', 'পঁয়তাল্লিশ': '45',
  chhiyalis: '46', chhiyalees: '46', chiyalis: '46', 'छियालीस': '46', 'छियालिस': '46', 'शेहेचाळीस': '46', 'ছেচল্লিশ': '46',
  saintalis: '47', saintalees: '47', 'सैंतालीस': '47', 'सैंतालिस': '47', 'सत्तेचाळीस': '47', 'সাতচল্লিশ': '47',
  adtalis: '48', adtalees: '48', artalis: '48', 'अड़तालीस': '48', 'अड़तालिस': '48', 'अठ्ठेचाळीस': '48', 'আটচল্লিশ': '48',
  unchas: '49', unchaas: '49', 'उनचास': '49', 'एकोणपन्नास': '49', 'উনপঞ্চাশ': '49',
  pachas: '50', pachaas: '50', 'पचास': '50', 'पन्नास': '50', 'পঞ্চাশ': '50',
  ikyawan: '51', ikyavan: '51', ekyawan: '51', 'इक्यावन': '51', 'एक्कावन्न': '51', 'একান্ন': '51',
  bawan: '52', baawan: '52', bavan: '52', 'बावन': '52', 'बावन्न': '52', 'বাহান্ন': '52',
  tirpan: '53', 'तिरपन': '53', 'त्रेपन्न': '53', 'তিপ্পান্ন': '53',
  chauwan: '54', chauvan: '54', chowan: '54', 'चौवन': '54', 'चोपन्न': '54', 'চুয়ান্ন': '54',
  pachpan: '55', 'पचपन': '55', 'पंचावन्न': '55', 'পঞ্চান্ন': '55',
  chhappan: '56', chapan: '56', 'छप्पन': '56', 'छपन्न': '56', 'ছাপ্পান্ন': '56',
  sattawan: '57', satavan: '57', sattavan: '57', 'सत्तावन': '57', 'सत्तावन्न': '57', 'সাতান্ন': '57',
  atthawan: '58', athavan: '58', atthavan: '58', 'अट्ठावन': '58', 'अठ्ठावन्न': '58', 'আটান্ন': '58',
  unsath: '59', 'उनसठ': '59', 'एकोणसाठ': '59', 'উনষাট': '59',
  saath: '60', sath: '60', 'साठ': '60', 'ষাট': '60',
  iksath: '61', eksath: '61', 'इकसठ': '61', 'एकसष्ठ': '61', 'একষট্টি': '61',
  basath: '62', baasath: '62', 'बासठ': '62', 'बासष्ठ': '62', 'বাষট্টি': '62',
  tirsath: '63', 'तिरसठ': '63', 'त्रेसष्ठ': '63', 'তেষট্টি': '63',
  chaunsath: '64', chausath: '64', 'चौंसठ': '64', 'चौसष्ठ': '64', 'চৌষট্টি': '64',
  painsath: '65', pensath: '65', 'पैंसठ': '65', 'पासष्ठ': '65', 'পঁয়ষট্টি': '65',
  chhiyasath: '66', chiyasath: '66', 'छियासठ': '66', 'सहासष्ठ': '66', 'ছেষট্টি': '66',
  sadsath: '67', sarsath: '67', 'सड़सठ': '67', 'सदुसष्ठ': '67', 'সাতষট্টি': '67',
  adsath: '68', arsath: '68', 'अड़सठ': '68', 'अडुसष्ठ': '68', 'আটষট্টি': '68',
  unhattar: '69', 'उनहत्तर': '69', 'एकोणसत्तर': '69', 'উনসত্তর': '69',
  sattar: '70', 'सत्तर': '70', 'সত্তর': '70',
  ikhattar: '71', ekhattar: '71', 'इकहत्तर': '71', 'एकाहत्तर': '71', 'একাত্তর': '71',
  bahattar: '72', 'बहत्तर': '72', 'बाहत्तर': '72', 'বাহাত্তর': '72',
  tihattar: '73', 'तिहत्तर': '73', 'त्र्याहत्तर': '73', 'তিয়াত্তর': '73',
  chauhattar: '74', chohattar: '74', 'चौहत्तर': '74', 'चौऱ्याहत्तर': '74', 'চুয়াত্তর': '74',
  pachhattar: '75', pachattar: '75', 'पचहत्तर': '75', 'पचहतर': '75', 'पंच्याहत्तर': '75', 'পঁচাত্তর': '75',
  chhihattar: '76', chihattar: '76', 'छिहत्तर': '76', 'शहात्तर': '76', 'ছিয়াত্তর': '76',
  sathattar: '77', satattar: '77', 'सतहत्तर': '77', 'सत्त्याहत्तर': '77', 'সাতাত্তর': '77',
  athhattar: '78', athattar: '78', 'अठहत्तर': '78', 'अठ्ठ्याहत्तर': '78', 'আটাত্তর': '78',
  unyasi: '79', unasi: '79', 'उनासी': '79', 'एकोणऐंशी': '79', 'উনআশি': '79',
  assi: '80', assee: '80', 'अस्सी': '80', 'अस्सि': '80', 'ऐंशी': '80', 'আশি': '80',
  ikyasi: '81', ikyaasi: '81', ekyasi: '81', 'इक्यासी': '81', 'एक्क्याऐंशी': '81', 'একাশি': '81',
  bayasi: '82', bayaasi: '82', 'बयासी': '82', 'ब्याऐंशी': '82', 'বিরাশি': '82',
  tirasi: '83', tiraasi: '83', 'तिरासी': '83', 'त्र्याऐंशी': '83', 'তিরাশি': '83',
  chaurasi: '84', chauraasi: '84', 'चौरासी': '84', 'चौऱ्याऐंशी': '84', 'চুরাশি': '84',
  pachasi: '85', pachaasi: '85', 'पचासी': '85', 'पचासि': '85', 'पंच्याऐंशी': '85', 'পঁচাশি': '85',
  chhiyasi: '86', chiyasi: '86', 'छियासी': '86', 'शहाऐंशी': '86', 'ছিয়াশি': '86',
  sattasi: '87', sattaasi: '87', 'सत्तासी': '87', 'सत्त्याऐंशी': '87', 'সাতাশি': '87',
  athasi: '88', athaasi: '88', atthasi: '88', 'अठासी': '88', 'अट्ठासी': '88', 'अठ्ठ्याऐंशी': '88', 'আটাশি': '88',
  nawasi: '89', navasi: '89', 'नवासी': '89', 'एकोणनव्वद': '89', 'উননব্বই': '89',
  nabbe: '90', 'नब्बे': '90', 'नव्वद': '90', 'নব্বই': '90',
  ikyanwe: '91', ikyanve: '91', 'इक्यानवे': '91', 'एक्क्याण्णव': '91', 'একানব্বই': '91',
  banwe: '92', banve: '92', baanwe: '92', 'बानवे': '92', 'ब्याण्णव': '92', 'বিরানব্বই': '92',
  tiranwe: '93', tiranve: '93', 'तिरानवे': '93', 'त्र्याण्णव': '93', 'তিরানব্বই': '93',
  chauranwe: '94', chauranve: '94', 'चौरानवे': '94', 'चौऱ्याण्णव': '94', 'চুরানব্বই': '94',
  pachanwe: '95', pachanve: '95', 'पचानवे': '95', 'पंच्याण्णव': '95', 'পঁচানব্বই': '95',
  chhiyanwe: '96', chhiyanve: '96', 'छियानवे': '96', 'शहाण्णव': '96', 'ছিয়ানব্বই': '96',
  sattanwe: '97', sattanve: '97', 'सत्तानवे': '97', 'सत्त्याण्णव': '97', 'সাতানব্বই': '97',
  athanwe: '98', athanve: '98', 'अट्ठानवे': '98', 'अठ्ठ्याण्णव': '98', 'আটানব্বই': '98',
  ninyanwe: '99', ninyanve: '99', 'निन्यानवे': '99', 'नव्याण्णव': '99', 'নিরানব্বই': '99',
};

/**
 * Matches a spoken/typed 4-digit (e.g. "1234") or 2-digit Voice Confirmation PIN across
 * English, Hinglish, Hindi (Devanagari), Bengali, Marathi, and Tamil — supporting exact digits
 * ("1234", "pin 1234"), spaced digits ("1 2 3 4", "12 34"), spoken single digits
 * ("one two three four", "ek do teen char", "एक दो तीन चार", "onnu rendu moonu naalu"),
 * and spoken 2-digit pairs ("twelve thirty four", "barah chauntis").
 */
export function doesTranscriptMatchPin(transcript: string, pin: string): boolean {
  const expectedPin = toAsciiDigits(pin).trim();
  if (!expectedPin || (expectedPin.length !== 2 && expectedPin.length !== 4)) return false;
  if (isCancelIntentPhrase(transcript)) return false;

  const normalized = toAsciiDigits(transcript)
    .toLowerCase()
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[-.,!?'"()।:/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return false;

  // 1. Direct exact match (e.g. "1234", "confirm 1234", "pin 1234")
  const exactRegex = new RegExp(`(?:^|\\D)${expectedPin}(?:$|\\D)`);
  if (exactRegex.test(normalized)) return true;

  // 2. Spaced digits match (e.g. "1 2 3 4", "12 34", "2 2")
  const compactDigitsOnly = normalized.replace(/[^0-9]/g, '');
  if (compactDigitsOnly.includes(expectedPin)) return true;

  const tokens = normalized.split(' ').filter(Boolean);

  // 3. Build unified digit stream across digits, single-digit words, English teens/tens+ones, and Indic 2-digit words
  const streamParts: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t0 = tokens[i];
    const t1 = tokens[i + 1];

    if (/^\d+$/.test(t0)) {
      streamParts.push(t0);
      continue;
    }

    if ((t0 === 'double' || t0 === 'डबल') && t1) {
      const digit = /^\d$/.test(t1) ? t1 : SINGLE_DIGIT_WORDS[t1];
      if (digit) {
        streamParts.push(`${digit}${digit}`);
        i += 1;
        continue;
      }
    }

    if (t0 in ENGLISH_TENS) {
      const tens = ENGLISH_TENS[t0];
      const ones: number | undefined = t1
        ? (ENGLISH_ONES[t1] ??
          (/^[1-9]$/.test(t1)
            ? parseInt(t1, 10)
            : t1 in SINGLE_DIGIT_WORDS && SINGLE_DIGIT_WORDS[t1] !== '0'
              ? parseInt(SINGLE_DIGIT_WORDS[t1], 10)
              : undefined))
        : undefined;
      if (ones !== undefined) {
        streamParts.push(String(tens + ones));
        i += 1;
        continue;
      }
      streamParts.push(String(tens));
      continue;
    }

    if (t0 in ENGLISH_TEENS) {
      streamParts.push(String(ENGLISH_TEENS[t0]));
      continue;
    }

    if (t0 in INDIC_TWO_DIGIT_WORDS) {
      streamParts.push(INDIC_TWO_DIGIT_WORDS[t0]);
      continue;
    }

    if (t0 in SINGLE_DIGIT_WORDS) {
      streamParts.push(SINGLE_DIGIT_WORDS[t0]);
    }
  }

  const unifiedDigits = streamParts.join('');
  if (unifiedDigits.includes(expectedPin)) {
    return true;
  }

  return false;
}

export const matchesVoicePin = doesTranscriptMatchPin;

export interface ParsedCartResult {
  items: Array<{ productId: string; quantity: number }>;
  summaryHinglish: string;
  engine: 'gemini' | 'local';
}

export interface ParsedStockResult {
  updates: Array<{ productId: string; inStock: boolean }>;
  confirmationText: string;
  engine: 'gemini' | 'local';
}

function toAsciiDigits(input: string): string {
  const devanagari = '०१२३४५६७८९';
  const bengali = '০১২৩৪৫৬৭৮৯';
  return input
    .replace(/[०-९]/g, (ch) => String(devanagari.indexOf(ch)))
    .replace(/[০-৯]/g, (ch) => String(bengali.indexOf(ch)));
}

function normalizeText(input: string): string {
  return toAsciiDigits(input)
    .toLowerCase()
    .replace(/[,;+&|।]+/g, ' , ')
    .replace(/(?:^|\s)(aur|and|or|plus|with|bhi|और|आणि|व|आर|আর|ও)(?=$|\s)/g, ' , ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractQuantityFromSegment(segment: string, matchedAlias: string): number {
  const withoutAlias = segment.replace(matchedAlias, ' ').trim();
  const tokens = withoutAlias.split(/\s+/);

  // Check digit numbers first (avoid treating "500ml", "5kg", "1kg", "4-pack", "6pc" as qty if attached to unit)
  const digitMatches = withoutAlias.match(/\b(\d+)\b(?!\s*(?:ml|g|gm|kg|l|ltr|pc|pcs))/g);
  if (digitMatches && digitMatches.length > 0) {
    const val = parseInt(digitMatches[0], 10);
    if (Number.isFinite(val) && val > 0 && val <= 20) {
      return val;
    }
  }

  for (const token of tokens) {
    const clean = token.replace(/[^a-z\u0900-\u097F\u0980-\u09FF]/g, '');
    if (clean in HINDI_NUMBER_WORDS) {
      return HINDI_NUMBER_WORDS[clean];
    }
  }

  return 1;
}

export function parseHinglishCartLocal(transcript: string): ParsedCartResult {
  const normalized = normalizeText(transcript);
  if (!normalized) {
    return { items: [], summaryHinglish: '', engine: 'local' };
  }

  const segments = normalized
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // Build sorted alias lookup (longest aliases first for exact matching like "amul butter" before "amul")
  const aliasPairs: Array<{ alias: string; productId: string }> = [];
  for (const product of PRODUCTS) {
    aliasPairs.push({ alias: product.name.toLowerCase(), productId: product.id });
    for (const alias of product.aliases) {
      aliasPairs.push({ alias: alias.toLowerCase(), productId: product.id });
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

  const qtyByProduct = new Map<string, number>();

  for (const segment of segments) {
    let remaining = segment;
    let guard = 0;

    while (remaining.length > 0 && guard < 8) {
      guard += 1;
      let found: { alias: string; productId: string; index: number } | null = null;

      for (const pair of aliasPairs) {
        const escaped = pair.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
        const match = regex.exec(remaining);
        if (match) {
          found = { alias: pair.alias, productId: pair.productId, index: match.index };
          break;
        }
      }

      if (!found) {
        break;
      }

      const qty = extractQuantityFromSegment(remaining, found.alias);
      qtyByProduct.set(found.productId, (qtyByProduct.get(found.productId) ?? 0) + qty);

      // Remove matched alias and nearby consumed quantity word to check if another product is in the same segment
      const escaped = found.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      remaining = remaining.replace(new RegExp(`(?:\\b\\d+\\s*(?:packet|pack|packs|pkt|kg|bottle|piece|pcs)?\\s*)?${escaped}(?:\\s*\\d+\\s*(?:packet|pack|packs|pkt)?)?`), ' ').replace(/\s+/g, ' ').trim();
    }
  }

  const items = Array.from(qtyByProduct.entries()).map(([productId, quantity]) => ({
    productId,
    quantity: Math.min(20, Math.max(1, quantity)),
  }));

  const names = items
    .map((item) => {
      const p = PRODUCTS.find((prod) => prod.id === item.productId);
      return p ? `${item.quantity}× ${p.name}` : '';
    })
    .filter(Boolean);

  return {
    items,
    summaryHinglish:
      items.length > 0
        ? `Added to basket: ${names.join(', ')}`
        : 'Could not detect catalog items. Try "2 Amul milk, 1 bread aur 1 aata".',
    engine: 'local',
  };
}

export function parseHinglishStockLocal(transcript: string): ParsedStockResult {
  const lower = transcript.toLowerCase().trim();
  if (!lower) {
    return { updates: [], confirmationText: '', engine: 'local' };
  }

  const isOut = OUT_OF_STOCK_PATTERNS.some((p) => lower.includes(p));
  const isIn = IN_STOCK_PATTERNS.some((p) => lower.includes(p));
  const targetInStock = isIn && !isOut ? true : isOut ? false : true;

  const aliasPairs: Array<{ alias: string; productId: string }> = [];
  for (const product of PRODUCTS) {
    aliasPairs.push({ alias: product.name.toLowerCase(), productId: product.id });
    for (const alias of product.aliases) {
      aliasPairs.push({ alias: alias.toLowerCase(), productId: product.id });
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

  const matchedIds = new Set<string>();
  let scanText = lower;

  for (const pair of aliasPairs) {
    const escaped = pair.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
    if (regex.test(scanText)) {
      matchedIds.add(pair.productId);
      scanText = scanText.replace(new RegExp(escaped, 'g'), ' ');
    }
  }

  const updates = Array.from(matchedIds).map((productId) => ({
    productId,
    inStock: targetInStock,
  }));

  const labelNames = updates
    .map((u) => PRODUCTS.find((p) => p.id === u.productId)?.name)
    .filter(Boolean);

  return {
    updates,
    confirmationText:
      updates.length > 0
        ? `${labelNames.join(', ')} marked ${targetInStock ? 'IN STOCK' : 'OUT OF STOCK'} — Customer App auto-routing updated!`
        : 'Item not recognized. Try "Amul milk khatam ho gaya" or "Bread stock mein aa gaya".',
    engine: 'local',
  };
}

export function buildPoliteKhataReminderLocal(
  customerName: string,
  amount: number,
  storeName: string,
): string {
  return `Namaste ${customerName} ji 🙏 ${storeName} par aapka verified Smart Khata balance ₹${amount} pending hai. Jab bhi suvidha ho, UPI ya dukaan par cash se settle kar dijiyega. Dhanyawad — ${storeName} (via PadosiMart)`;
}

export interface SubstituteSuggestion {
  unavailableItemId: string;
  suggestedItemId: string;
  reason: string;
}

export interface SplitRouterAdvice {
  routingExplanation: string;
  substitutes: SubstituteSuggestion[];
  engine: 'gemini' | 'local';
}

const LOCAL_SUBSTITUTE_PREFERENCES: Record<string, { candidateIds: string[]; reason: string }> = {
  'amul-milk': {
    candidateIds: ['amul-butter', 'tata-tea', 'parle-g'],
    reason: 'Popular breakfast dairy/tea alternative available nearby',
  },
  'harvest-bread': {
    candidateIds: ['parle-g', 'amul-butter', 'maggi-4pack'],
    reason: 'Quick chai-time breakfast staple stocked within 500m',
  },
  'aashirvaad-atta': {
    candidateIds: ['basmati-rice', 'toor-dal'],
    reason: 'Essential daily meal staple available at your nearest Kirana',
  },
  'farm-eggs': {
    candidateIds: ['toor-dal', 'amul-butter', 'maggi-4pack'],
    reason: 'High-protein / quick meal alternative in stock nearby',
  },
  'maggi-4pack': {
    candidateIds: ['kurkure-masala', 'parle-g'],
    reason: 'Instant evening snack in stock at your nearby shop',
  },
  'basmati-rice': {
    candidateIds: ['aashirvaad-atta', 'toor-dal'],
    reason: 'Core kitchen staple ready for 500m walk delivery',
  },
  'amul-butter': {
    candidateIds: ['amul-milk', 'harvest-bread'],
    reason: 'Fresh dairy & breakfast pairing in stock nearby',
  },
  'toor-dal': {
    candidateIds: ['basmati-rice', 'aashirvaad-atta'],
    reason: 'Everyday pantry staple currently stocked nearby',
  },
  'tata-salt': {
    candidateIds: ['toor-dal', 'aashirvaad-atta', 'fortune-oil'],
    reason: 'Essential cooking staple currently stocked nearby',
  },
  'fortune-oil': {
    candidateIds: ['amul-butter', 'aashirvaad-atta', 'toor-dal'],
    reason: 'Popular kitchen cooking alternative in stock nearby',
  },
  'tata-tea': {
    candidateIds: ['amul-milk', 'parle-g'],
    reason: 'Morning chai-time essential available nearby',
  },
  'parle-g': {
    candidateIds: ['kurkure-masala', 'harvest-bread', 'maggi-4pack'],
    reason: 'Popular snack & chai-time alternative stocked nearby',
  },
  'surf-excel': {
    candidateIds: ['tata-salt', 'fortune-oil'],
    reason: 'Everyday household essential stocked nearby',
  },
  'kurkure-masala': {
    candidateIds: ['parle-g', 'maggi-4pack'],
    reason: 'Crunchy tea-time snack available in stock nearby',
  },
};

export function buildLocalSplitAdvice(
  rerouted: Array<{
    productName: string;
    primaryStore: string;
    assignedStore: string;
    distanceMeters: number;
  }>,
  unavailable: Array<{ id: string; name: string; category: string }>,
  availableCatalog: Array<{
    id: string;
    name: string;
    category: string;
    price: number;
    nearestStore: string;
  }>,
): SplitRouterAdvice {
  const availableIds = new Set(availableCatalog.map((c) => c.id));
  const substitutes: SubstituteSuggestion[] = [];

  for (const unavail of unavailable) {
    const pref = LOCAL_SUBSTITUTE_PREFERENCES[unavail.id];
    let pickedId = pref?.candidateIds.find((id) => availableIds.has(id));
    let reason = pref?.reason ?? 'Closest in-stock neighborhood alternative';

    if (!pickedId) {
      const sameCategory = availableCatalog.find(
        (c) => c.category === unavail.category && c.id !== unavail.id,
      );
      const anyAvailable = sameCategory ?? availableCatalog[0];
      if (anyAvailable) {
        pickedId = anyAvailable.id;
        reason = `In stock in ${anyAvailable.category} at ${anyAvailable.nearestStore}`;
      }
    }

    if (pickedId) {
      substitutes.push({
        unavailableItemId: unavail.id,
        suggestedItemId: pickedId,
        reason,
      });
    }
  }

  let routingExplanation = '';
  if (rerouted.length > 0 && unavailable.length === 0) {
    const first = rerouted[0];
    routingExplanation = `${first.productName} is out of stock at ${first.primaryStore}, so PadosiMart auto-routed it to ${first.assignedStore} (${first.distanceMeters}m away) — 100% basket fulfilled with ₹0 extra delivery fee.`;
  } else if (rerouted.length > 0 && unavailable.length > 0) {
    routingExplanation = `Fulfilling available items via nearby stocked Kiranas with ₹0 delivery fee, and suggesting smart local substitutes for out-of-stock items below.`;
  } else if (unavailable.length > 0) {
    routingExplanation = `Currently out of stock across all 3 shops within 500m — pick a smart local substitute below for instant walk delivery.`;
  }

  return {
    routingExplanation,
    substitutes,
    engine: 'local',
  };
}

export interface ScannedParchiResult {
  items: Array<{ productId: string; quantity: number; rawLine?: string }>;
  detectedNote: string;
  engine: 'gemini' | 'local';
  model?: string;
}

export interface BudgetBundleItem {
  productId: string;
  quantity: number;
  reason: string;
}

export interface BudgetBundleResult {
  bundleTitle: string;
  hinglishPitch: string;
  items: BudgetBundleItem[];
  totalPrice: number;
  budget: number;
  engine: 'gemini' | 'local';
  model?: string;
}

export interface MerchantPromoResult {
  headline: string;
  message: string;
  engine: 'gemini' | 'local';
  model?: string;
}

export interface RestockInsightResult {
  recommendation: string;
  urgency: string;
  engine: 'gemini' | 'local';
  model?: string;
}

export function extractBudgetFromPrompt(prompt: string): number {
  const rupeeMatch = prompt.match(/(?:₹|rs\.?|inr)\s*(\d{2,4})/i);
  if (rupeeMatch) return Math.min(5000, Math.max(60, parseInt(rupeeMatch[1], 10)));
  const numMatch = prompt.match(/\b(\d{2,4})\b/);
  if (numMatch) return Math.min(5000, Math.max(60, parseInt(numMatch[1], 10)));
  return 300;
}

export function buildLocalBudgetBundle(
  prompt: string,
  availableCatalog: Array<{
    id: string;
    name: string;
    packSize: string;
    price: number;
    category: string;
    nearestStore: string;
  }>,
): BudgetBundleResult {
  const budget = extractBudgetFromPrompt(prompt);
  const lower = prompt.toLowerCase();

  const byId = new Map(availableCatalog.map((item) => [item.id, item]));

  let bundleTitle = `₹${budget} Smart Kirana Value Combo`;
  let hinglishPitch = `Aapke ₹${budget} budget ke andar 100% in-stock padosi Kirana essentials — ₹0 delivery fee ke saath!`;
  let preferredOrder: Array<{ id: string; qty?: number; reason: string }> = [];

  if (lower.includes('chai') || lower.includes('snack') || lower.includes('shaam')) {
    bundleTitle = `₹${budget} Shaam ki Chai & Snacks Combo`;
    hinglishPitch =
      'Garma-garam shaam ki chai, Parle-G, Maggi aur Kurkure — bina kisi delivery charge ke 500m se seedha ghar!';
    preferredOrder = [
      { id: 'amul-milk', qty: 1, reason: 'Fresh doodh for garma-garam chai' },
      { id: 'maggi-4pack', qty: 1, reason: 'Quick 2-min evening snack' },
      { id: 'parle-g', qty: 1, reason: 'Classic chai-time family biscuit' },
      { id: 'kurkure-masala', qty: 1, reason: 'Crunchy masala munch with tea' },
      { id: 'tata-tea', qty: 1, reason: 'Rich Assam chai patti' },
      { id: 'harvest-bread', qty: 1, reason: 'Quick toast pairing' },
    ];
  } else if (lower.includes('breakfast') || lower.includes('morning') || lower.includes('nashta')) {
    bundleTitle = `₹${budget} Morning Breakfast Combo`;
    hinglishPitch =
      'Subah ka taaza nashta — Amul doodh, bread, makkhan aur eggs bilkul MRP par seedha aapke darwaze par!';
    preferredOrder = [
      { id: 'amul-milk', qty: 2, reason: 'Fresh morning dairy & tea' },
      { id: 'harvest-bread', qty: 1, reason: 'Soft breakfast toast & sandwiches' },
      { id: 'amul-butter', qty: 1, reason: 'Classic butter toast spread' },
      { id: 'farm-eggs', qty: 1, reason: 'Protein-rich morning omelette' },
      { id: 'parle-g', qty: 1, reason: 'Light tea-time biscuit' },
      { id: 'tata-tea', qty: 1, reason: 'Morning kadak chai' },
    ];
  } else if (lower.includes('dinner') || lower.includes('lunch') || lower.includes('khana')) {
    bundleTitle = `₹${budget} Ghar ka Dinner Essentials Combo`;
    hinglishPitch =
      'Swadisht ghar ka khana — Toor Dal, Basmati Chawal aur Tata Namak sabse kareebi Kirana se!';
    preferredOrder = [
      { id: 'toor-dal', qty: 1, reason: 'Wholesome dal tadka base' },
      { id: 'basmati-rice', qty: 1, reason: 'Aromatic jeera/steamed rice' },
      { id: 'tata-salt', qty: 1, reason: 'Everyday cooking essential' },
      { id: 'fortune-oil', qty: 1, reason: 'Pure mustard oil for tadka' },
      { id: 'aashirvaad-atta', qty: 1, reason: 'Soft rotis for dinner' },
      { id: 'maggi-4pack', qty: 1, reason: 'Backup quick meal' },
    ];
  } else {
    bundleTitle = `₹${budget} Weekly Kitchen Essentials`;
    hinglishPitch =
      'Hafte bhar ke zaroori rashan — Aashirvaad Atta, Mustard Oil, Dal aur Namak 0% extra fee par!';
    preferredOrder = [
      { id: 'aashirvaad-atta', qty: 1, reason: 'Core 5kg weekly roti staple' },
      { id: 'fortune-oil', qty: 1, reason: 'Pure 1L daily cooking oil' },
      { id: 'tata-salt', qty: 1, reason: 'Essential 1kg kitchen salt' },
      { id: 'amul-milk', qty: 2, reason: 'Fresh daily milk packs' },
      { id: 'parle-g', qty: 1, reason: 'Family tea-time pack' },
      { id: 'toor-dal', qty: 1, reason: 'Protein-rich daily dal' },
      { id: 'basmati-rice', qty: 1, reason: '1kg premium rice' },
      { id: 'surf-excel', qty: 1, reason: 'Weekly laundry care' },
    ];
  }

  let totalPrice = 0;
  const picked: BudgetBundleItem[] = [];
  const usedIds = new Set<string>();

  for (const pref of preferredOrder) {
    const item = byId.get(pref.id);
    if (!item || usedIds.has(item.id)) continue;
    let qty = pref.qty ?? 1;
    while (qty > 0 && totalPrice + item.price * qty > budget) {
      qty -= 1;
    }
    if (qty > 0) {
      picked.push({ productId: item.id, quantity: qty, reason: pref.reason });
      totalPrice += item.price * qty;
      usedIds.add(item.id);
    }
  }

  // Fill remaining headroom with affordable in-stock essentials if bundle is very small
  if (picked.length < 2) {
    const sortedCheap = [...availableCatalog].sort((a, b) => a.price - b.price);
    for (const item of sortedCheap) {
      if (usedIds.has(item.id)) continue;
      if (totalPrice + item.price <= budget) {
        picked.push({
          productId: item.id,
          quantity: 1,
          reason: `In-stock ${item.category.toLowerCase()} value pick`,
        });
        totalPrice += item.price;
        usedIds.add(item.id);
      }
      if (picked.length >= 4) break;
    }
  }

  return {
    bundleTitle,
    hinglishPitch,
    items: picked,
    totalPrice,
    budget,
    engine: 'local',
  };
}

export function buildLocalMerchantPromo(
  storeName: string,
  trigger: string,
): MerchantPromoResult {
  const lower = trigger.toLowerCase();
  if (lower.includes('rain') || lower.includes('chai') || lower.includes('maggi')) {
    return {
      headline: 'Rainy Day Chai-Maggi Neighborhood Deal',
      message: `Namaste padosiyon! 🌧️☕ Baarish ke mausam mein garma-garam Tata Tea Gold + Maggi 4-Pack + Parle-G mangwaiye seedha ${storeName} se! Brand-funded local combo par ₹15 tak ki bachat + ₹0 delivery charge aur 500m free walk delivery. PadosiMart par abhi order karein! — ${storeName}`,
      engine: 'local',
    };
  }
  if (lower.includes('milk') || lower.includes('morning') || lower.includes('doodh')) {
    return {
      headline: 'Subah Taaza Doodh & Bread Alert',
      message: `Suprabhat ji! 🥛🍞 ${storeName} par taaza Amul Taaza Milk, Harvest Gold Bread aur Amul Butter ka fresh morning stock aa gaya hai! Koi handling ya surge charge nahi — sirf MRP par 5 min mein free walk delivery. PadosiMart par turant order karein! — ${storeName}`,
      engine: 'local',
    };
  }
  if (lower.includes('atta') || lower.includes('oil') || lower.includes('weekend')) {
    return {
      headline: 'Weekend Atta & Mustard Oil Bachat Offer',
      message: `Namaste padosiyon! 🌾✨ Weekend kitchen refill ke liye ${storeName} par Aashirvaad Atta 5kg + Fortune Mustard Oil 1L ke saath ₹20 brand-sponsored local bachat! ₹0 delivery fee, verified Smart Khata suvidha aur 500m free doorstep delivery. PadosiMart par order karein! — ${storeName}`,
      engine: 'local',
    };
  }
  return {
    headline: trigger,
    message: `Namaste padosiyon! 🛍️ ${storeName} par khaas local offer: ${trigger}. MRP par fresh stock, ₹0 handling fee, ₹0 delivery fee aur 500m free walk delivery seedha aapke ghar tak! Aaj hi PadosiMart se order karein. Dhanyawad — ${storeName}`,
    engine: 'local',
  };
}

export function buildLocalRestockAdvice(
  storeName: string,
  outOfStockItems: Array<{ name: string; price: number }>,
): RestockInsightResult {
  if (outOfStockItems.length === 0) {
    return {
      recommendation: `All 14 neighborhood essentials are stocked at ${storeName} — zero missed orders from AI Split-Router right now.`,
      urgency: 'healthy',
      engine: 'local',
    };
  }

  const names = outOfStockItems
    .slice(0, 3)
    .map((i) => i.name)
    .join(', ');
  const extraCount = outOfStockItems.length > 3 ? ` +${outOfStockItems.length - 3} more` : '';

  return {
    recommendation: `High neighborhood demand detected for ${names}${extraCount} — restock 20% extra from distributor tomorrow morning to capture 100% of local 500m baskets.`,
    urgency: 'high',
    engine: 'local',
  };
}

interface NonCatalogAlternativeEntry {
  label: string;
  keywords: string[];
  candidateIds: string[];
}

const NON_CATALOG_ALTERNATIVES: NonCatalogAlternativeEntry[] = [
  {
    label: 'Paneer',
    keywords: ['paneer', 'panir', 'cottage cheese', 'पनीर', 'পনির'],
    candidateIds: ['amul-butter', 'amul-milk', 'farm-eggs'],
  },
  {
    label: 'Dahi (Curd)',
    keywords: ['dahi', 'curd', 'yogurt', 'yoghurt', 'lassi', 'chaas', 'buttermilk', 'दही', 'দই'],
    candidateIds: ['amul-milk', 'amul-butter'],
  },
  {
    label: 'Ghee',
    keywords: ['ghee', 'desi ghee', 'घी', 'तूप', 'ঘি'],
    candidateIds: ['amul-butter', 'fortune-oil'],
  },
  {
    label: 'Cheese',
    keywords: ['cheese', 'cheeze', 'cheese slice', 'mozzarella', 'चीज', 'चीज़'],
    candidateIds: ['amul-butter', 'harvest-bread', 'amul-milk'],
  },
  {
    label: 'Sugar (Chini)',
    keywords: ['sugar', 'chini', 'cheeni', 'shakkar', 'shakar', 'jaggery', 'gud', 'चीनी', 'शक्कर', 'साखर', 'চিনি'],
    candidateIds: ['tata-tea', 'parle-g', 'amul-milk'],
  },
  {
    label: 'Coffee',
    keywords: ['coffee', 'nescafe', 'bru', 'cappuccino', 'कॉफी', 'कफी', 'কফি'],
    candidateIds: ['tata-tea', 'amul-milk'],
  },
  {
    label: 'Cold Drink',
    keywords: ['coke', 'coca cola', 'pepsi', 'sprite', 'thums up', 'thumbs up', 'fanta', 'limca', 'cold drink', 'soft drink', 'soda', 'juice', 'real juice', 'tropicana', 'maaza', 'frooti', 'कोल्ड ड्रिंक'],
    candidateIds: ['amul-milk', 'kurkure-masala', 'parle-g'],
  },
  {
    label: 'Chocolate',
    keywords: ['chocolate', 'chocolates', 'cadbury', 'kitkat', 'five star', '5 star', 'munch', 'perk', 'चॉकलेट'],
    candidateIds: ['parle-g', 'kurkure-masala'],
  },
  {
    label: 'Ice Cream',
    keywords: ['ice cream', 'icecream', 'kulfi', 'आइसक्रीम'],
    candidateIds: ['amul-milk', 'amul-butter', 'parle-g'],
  },
  {
    label: 'Pasta / Chowmein',
    keywords: ['pasta', 'macaroni', 'chowmein', 'hakka noodles', 'yippee', 'top ramen', 'wai wai', 'vermicelli', 'sewai', 'पास्ता'],
    candidateIds: ['maggi-4pack', 'kurkure-masala'],
  },
  {
    label: 'Lays / Namkeen',
    keywords: ['lays', 'layz', 'bingo', 'doritos', 'pringles', 'bhujia', 'haldiram', 'haldirams', 'mixture', 'bhujiya', 'samosa', 'popcorn', 'भुजिया', 'लेज़'],
    candidateIds: ['kurkure-masala', 'parle-g', 'maggi-4pack'],
  },
  {
    label: 'Cream Biscuits',
    keywords: ['oreo', 'good day', 'goodday', 'marie', 'hide and seek', 'bourbon', 'britannia', 'jim jam', 'monaco', 'krackjack', 'rusk', 'toast', 'cookie', 'cookies', 'ओरियो'],
    candidateIds: ['parle-g', 'harvest-bread', 'kurkure-masala'],
  },
  {
    label: 'Brown Bread / Bun',
    keywords: ['brown bread', 'multigrain bread', 'bun', 'burger bun', 'pav bun', 'pizza base', 'kulcha'],
    candidateIds: ['harvest-bread', 'amul-butter'],
  },
  {
    label: 'Oats / Cornflakes',
    keywords: ['oats', 'cornflakes', 'muesli', 'chocos', 'poha', 'daliya', 'upma', 'suji', 'sooji', 'rava', 'ओट्स', 'पोहा', 'सूजी'],
    candidateIds: ['harvest-bread', 'amul-milk', 'aashirvaad-atta'],
  },
  {
    label: 'Maida / Besan',
    keywords: ['maida', 'besan', 'gram flour', 'cornflour', 'sattu', 'मैदा', 'बेसन'],
    candidateIds: ['aashirvaad-atta', 'toor-dal', 'basmati-rice'],
  },
  {
    label: 'Moong / Chana Dal / Rajma',
    keywords: ['moong dal', 'mung dal', 'masoor dal', 'chana dal', 'urad dal', 'rajma', 'chole', 'chana', 'kabuli chana', 'मूंग दाल', 'राजमा', 'छोले'],
    candidateIds: ['toor-dal', 'basmati-rice'],
  },
  {
    label: 'Refined / Sunflower Oil',
    keywords: ['refined oil', 'sunflower oil', 'olive oil', 'groundnut oil', 'soyabean oil', 'saffola', 'cooking oil', 'रिफाइंड'],
    candidateIds: ['fortune-oil', 'amul-butter'],
  },
  {
    label: 'Sabzi / Vegetables',
    keywords: ['aloo', 'alu', 'potato', 'pyaz', 'pyaaz', 'onion', 'tamatar', 'tomato', 'bhindi', 'gobhi', 'palak', 'matar', 'mirch', 'adrak', 'lahsun', 'garlic', 'ginger', 'dhaniya', 'sabzi', 'sabji', 'vegetables', 'veggies', 'आलू', 'प्याज', 'टमाटर', 'सब्जी', 'कांदा', 'बटाटा'],
    candidateIds: ['toor-dal', 'basmati-rice', 'aashirvaad-atta'],
  },
  {
    label: 'Fruits',
    keywords: ['apple', 'banana', 'kela', 'seb', 'mango', 'aam', 'orange', 'grapes', 'papaya', 'fruit', 'fruits', 'phal', 'सेब', 'केला', 'फल'],
    candidateIds: ['amul-milk', 'parle-g', 'harvest-bread'],
  },
  {
    label: 'Spices (Masala)',
    keywords: ['haldi', 'turmeric', 'mirchi', 'chilli powder', 'jeera', 'cumin', 'garam masala', 'dhaniya powder', 'masala', 'spices', 'mdh', 'everest', 'हल्दी', 'मसाला'],
    candidateIds: ['tata-salt', 'fortune-oil', 'toor-dal'],
  },
  {
    label: 'Jam / Ketchup / Honey',
    keywords: ['jam', 'kissan', 'ketchup', 'sauce', 'tomato sauce', 'peanut butter', 'honey', 'shahad', 'mayonnaise', 'mayo', 'जैम', 'सॉस', 'शहद'],
    candidateIds: ['amul-butter', 'harvest-bread', 'maggi-4pack'],
  },
  {
    label: 'Soap / Shampoo / Toothpaste',
    keywords: ['soap', 'bath soap', 'lux', 'lifebuoy', 'dove', 'dettol', 'shampoo', 'conditioner', 'toothpaste', 'colgate', 'pepsodent', 'brush', 'toothbrush', 'handwash', 'harpic', 'vim', 'dishwash', 'lizol', 'phenyl', 'शैम्पू', 'टूथपेस्ट', 'साबुन'],
    candidateIds: ['surf-excel', 'tata-salt'],
  },
  {
    label: 'Chicken / Meat',
    keywords: ['chicken', 'mutton', 'fish', 'meat', 'sausage', 'salami', 'चिकन', 'मटन'],
    candidateIds: ['farm-eggs', 'toor-dal', 'basmati-rice'],
  },
  {
    label: 'Green Tea / Milk Powder',
    keywords: ['green tea', 'lipton', 'bournvita', 'horlicks', 'complan', 'milk powder', 'almond milk', 'soya milk'],
    candidateIds: ['tata-tea', 'amul-milk'],
  },
];

export interface AlternativeProductSuggestion {
  id: string;
  name: string;
  price: number;
}

export function findInStockAlternativesForProduct(
  productId: string,
  inStockIds: Set<string>,
  maxCount = 2,
): AlternativeProductSuggestion[] {
  const results: AlternativeProductSuggestion[] = [];
  const used = new Set<string>([productId]);

  const pref = LOCAL_SUBSTITUTE_PREFERENCES[productId];
  if (pref) {
    for (const candidateId of pref.candidateIds) {
      if (results.length >= maxCount) break;
      if (used.has(candidateId) || !inStockIds.has(candidateId)) continue;
      const prod = PRODUCTS.find((p) => p.id === candidateId);
      if (prod) {
        results.push({ id: prod.id, name: prod.name, price: prod.price });
        used.add(prod.id);
      }
    }
  }

  const targetProd = PRODUCTS.find((p) => p.id === productId);
  if (results.length < maxCount && targetProd) {
    for (const prod of PRODUCTS) {
      if (results.length >= maxCount) break;
      if (used.has(prod.id) || !inStockIds.has(prod.id)) continue;
      if (prod.category === targetProd.category) {
        results.push({ id: prod.id, name: prod.name, price: prod.price });
        used.add(prod.id);
      }
    }
  }

  if (results.length < maxCount) {
    for (const prod of PRODUCTS) {
      if (results.length >= maxCount) break;
      if (used.has(prod.id) || !inStockIds.has(prod.id)) continue;
      results.push({ id: prod.id, name: prod.name, price: prod.price });
      used.add(prod.id);
    }
  }

  return results;
}

export function detectUnavailableNonCatalogItem(
  transcript: string,
  inStockIds: Set<string>,
): { requestedLabel: string; alternatives: AlternativeProductSuggestion[] } | null {
  const cleaned = toAsciiDigits(transcript)
    .toLowerCase()
    .replace(/[।.,!?'"()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  for (const entry of NON_CATALOG_ALTERNATIVES) {
    const matched = entry.keywords.some((kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(cleaned);
    });
    if (!matched) continue;

    const alternatives: AlternativeProductSuggestion[] = [];
    for (const cid of entry.candidateIds) {
      if (alternatives.length >= 2) break;
      if (!inStockIds.has(cid)) continue;
      const prod = PRODUCTS.find((p) => p.id === cid);
      if (prod) {
        alternatives.push({ id: prod.id, name: prod.name, price: prod.price });
      }
    }
    if (alternatives.length === 0) {
      for (const prod of PRODUCTS) {
        if (inStockIds.has(prod.id)) {
          alternatives.push({ id: prod.id, name: prod.name, price: prod.price });
          if (alternatives.length >= 2) break;
        }
      }
    }

    return {
      requestedLabel: entry.label,
      alternatives,
    };
  }

  // Generic detection when user explicitly requests an unknown item (e.g. "avocado chahiye", "need quinoa", "matcha de do")
  const orderVerbMatch =
    cleaned.match(
      /(?:add|want|need|give me|get me|order|send|bring|chahiye|chahie|de do|dedo|dijiye|lao|la do|bhej do|mangwa|manga|hai kya|milega|available)\s+([a-z\u0900-\u097F\u0980-\u09FF]{3,24})/i,
    ) ||
    cleaned.match(
      /([a-z\u0900-\u097F\u0980-\u09FF]{3,24})\s+(?:chahiye|chahie|de do|dedo|dijiye|lao|la do|add kar|add karo|hai kya|milega|hoga kya|available hai)/i,
    );

  if (orderVerbMatch?.[1]) {
    const candidateWord = orderVerbMatch[1].trim();
    const stopWords = new Set([
      'order', 'cart', 'bill', 'total', 'item', 'items', 'kuch', 'aur', 'please', 'bhai',
      'didi', 'confirm', 'place', 'cancel', 'remove', 'delete', 'delivery', 'price', 'rupees',
      'time', 'shop', 'store', 'kirana', 'voice', 'pin', 'hello', 'namaste', 'haan', 'nahi',
      'mera', 'meri', 'aapka', 'this', 'that', 'some', 'more', 'anything', 'something',
    ]);
    if (!stopWords.has(candidateWord)) {
      const displayLabel = candidateWord.charAt(0).toUpperCase() + candidateWord.slice(1);
      const fallbackAlts = PRODUCTS.filter((p) => inStockIds.has(p.id))
        .slice(0, 2)
        .map((p) => ({ id: p.id, name: p.name, price: p.price }));
      return {
        requestedLabel: displayLabel,
        alternatives: fallbackAlts,
      };
    }
  }

  return null;
}

export function isAssistantAlternativeOfferMessage(text: string): boolean {
  return /(?:available nahi|not available|out of stock|stock mein nahi|stock me nahi|nahi hai|उपलब्ध नहीं|नहीं है|নেই|नाही|iske badle|instead|alternative|substitute|बदले|বদলে|ऐवजी)/i.test(
    text,
  );
}

export function extractSuggestedProductFromAssistantText(
  assistantText: string,
  inStockIds: Set<string>,
): { productId: string; quantity: number } | null {
  if (!assistantText || !isAssistantAlternativeOfferMessage(assistantText)) return null;
  const lower = assistantText.toLowerCase();

  // Prefer product mentioned AFTER "badle / instead / try / alternative"
  const splitIdx = lower.search(/(?:badle|instead|try|alternative|substitute|बदले|বদলে|ऐवजी|available hai|is available|उपलब्ध)/);
  const searchRegion = splitIdx >= 0 ? lower.slice(splitIdx) : lower;

  let bestMatch: { productId: string; index: number } | null = null;
  for (const prod of PRODUCTS) {
    if (!inStockIds.has(prod.id)) continue;
    const namesToCheck = [prod.name.toLowerCase(), ...prod.aliases.map((a) => a.toLowerCase())];
    for (const candidate of namesToCheck) {
      if (candidate.length < 3) continue;
      const idx = searchRegion.indexOf(candidate);
      if (idx >= 0 && (!bestMatch || idx < bestMatch.index)) {
        bestMatch = { productId: prod.id, index: idx };
      }
    }
  }

  return bestMatch ? { productId: bestMatch.productId, quantity: 1 } : null;
}



