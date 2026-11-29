import type { AppLanguage, Order, OrderStepStatus, ShopSplitOrder } from '../types';

export interface DukandarNotificationContent {
  storeName: string;
  stageTag: string;
  message: string;
  chatMessage: string;
  tone: 'emerald' | 'amber' | 'slate';
}

export function formatShortItemsPhrase(
  items: Array<{ name: string; quantity: number }>,
  language: AppLanguage,
): string {
  if (!items || items.length === 0) {
    switch (language) {
      case 'en-IN':
        return 'groceries';
      case 'hi-IN':
        return 'राशन';
      case 'mr-IN':
        return 'किराणा';
      case 'bn-IN':
        return 'বাজার';
      case 'hi-Latn':
      default:
        return 'saman';
    }
  }

  const first = items[0];
  const firstLabel = first.quantity > 1 ? `${first.quantity} ${first.name}` : first.name;

  if (items.length === 1) {
    return firstLabel;
  }

  const second = items[1];
  const secondLabel = second.quantity > 1 ? `${second.quantity} ${second.name}` : second.name;
  const extraCount = items.length - 2;

  const joiner =
    language === 'en-IN'
      ? ' & '
      : language === 'hi-IN'
        ? ' और '
        : language === 'mr-IN'
          ? ' आणि '
          : language === 'bn-IN'
            ? ' আর '
            : ' aur ';

  if (extraCount <= 0) {
    return `${firstLabel}${joiner}${secondLabel}`;
  }

  switch (language) {
    case 'en-IN':
      return `${firstLabel}, ${secondLabel} + ${extraCount} more`;
    case 'hi-IN':
      return `${firstLabel}, ${secondLabel} और ${extraCount} अन्य सामान`;
    case 'mr-IN':
      return `${firstLabel}, ${secondLabel} आणि अजून ${extraCount} वस्तू`;
    case 'bn-IN':
      return `${firstLabel}, ${secondLabel} ও আরও ${extraCount}টি জিনিস`;
    case 'hi-Latn':
    default:
      return `${firstLabel}, ${secondLabel} aur ${extraCount} aur items`;
  }
}

export function buildDukandarNotification(params: {
  stage: OrderStepStatus;
  storeName: string;
  partnerName?: string;
  items: Array<{ name: string; quantity: number }>;
  language: AppLanguage;
  etaMinutes?: number;
}): DukandarNotificationContent {
  const { stage, storeName, items, language } = params;
  const rawPartner = (params.partnerName || 'Raju').trim();
  const partnerFirst = rawPartner.split(/\s+/)[0] || 'Raju';
  const itemsText = formatShortItemsPhrase(items, language);
  const etaLow = Math.max(4, Math.min(8, (params.etaMinutes ?? 7) - 1));
  const etaHigh = etaLow + 2;

  const stageTags: Record<AppLanguage, Record<OrderStepStatus, string>> = {
    'en-IN': {
      placed: 'Order Received',
      accepted: 'Freshly Packed',
      walking: 'On the Way',
      delivered: 'At Your Gate',
    },
    'hi-Latn': {
      placed: 'Order Mil Gaya',
      accepted: 'Pack Ho Gaya',
      walking: 'Nikal Chuke Hain',
      delivered: 'Gate Par Pahunch Gaya',
    },
    'hi-IN': {
      placed: 'ऑर्डर मिल गया',
      accepted: 'पैक हो गया',
      walking: 'रास्ते में हैं',
      delivered: 'गेट पर पहुँच गया',
    },
    'mr-IN': {
      placed: 'ऑर्डर मिळाली',
      accepted: 'पॅक झाले',
      walking: 'वाटेत आहेत',
      delivered: 'गेटवर पोहोचले',
    },
    'bn-IN': {
      placed: 'অর্ডার পেয়েছি',
      accepted: 'প্যাক হয়ে গেছে',
      walking: 'রাস্তায় আছেন',
      delivered: 'গেটে পৌঁছে গেছে',
    },
  };

  const tag = stageTags[language]?.[stage] ?? stageTags['hi-Latn'][stage];

  if (stage === 'placed') {
    const byLang: Record<AppLanguage, string> = {
      'en-IN': `Namaste from ${storeName}! Got your order for ${itemsText} — picking the freshest items right now.`,
      'hi-Latn': `${storeName} se namaste! Aapka ${itemsText} ka order mil gaya hai, abhi fresh nikal raha hoon.`,
      'hi-IN': `${storeName} से नमस्ते! आपका ${itemsText} का ऑर्डर मिल गया है, अभी ताज़ा सामान निकाल रहा हूँ।`,
      'mr-IN': `${storeName} कडून नमस्कार! तुमची ${itemsText} ची ऑर्डर मिळाली आहे, आत्ताच ताजे सामान काढतोय.`,
      'bn-IN': `${storeName} থেকে নমস্কার! আপনার ${itemsText}-এর অর্ডার পেয়েছি, এখনই টাটকা জিনিস বের করছি।`,
    };
    const msg = byLang[language] ?? byLang['hi-Latn'];
    return {
      storeName,
      stageTag: tag,
      message: msg,
      chatMessage: msg,
      tone: 'emerald',
    };
  }

  if (stage === 'accepted') {
    const byLang: Record<AppLanguage, string> = {
      'en-IN': `Checked and packed all your ${itemsText} fresh — ${partnerFirst} is heading out in just 2 minutes!`,
      'hi-Latn': `Sab saman check karke pack kar diya hai — bas 2 minute mein ${partnerFirst} bhaiya nikal rahe hain!`,
      'hi-IN': `सब सामान चेक करके पैक कर दिया है — बस 2 मिनट में ${partnerFirst} भैया निकल रहे हैं!`,
      'mr-IN': `सगळे सामान तपासून पॅक केले आहे — फक्त २ मिनिटांत ${partnerFirst} भाऊ निघत आहेत!`,
      'bn-IN': `সব জিনিস ভালো করে দেখে প্যাক করে দিয়েছি — মাত্র ২ মিনিটেই ${partnerFirst} দাদা বেরোচ্ছেন!`,
    };
    const msg = byLang[language] ?? byLang['hi-Latn'];
    return {
      storeName,
      stageTag: tag,
      message: msg,
      chatMessage: msg,
      tone: 'amber',
    };
  }

  if (stage === 'walking') {
    const byLang: Record<AppLanguage, string> = {
      'en-IN': `${partnerFirst} has left ${storeName} with your ${itemsText} and will reach your gate in ${etaLow}-${etaHigh} minutes.`,
      'hi-Latn': `${partnerFirst} bhaiya aapka saman lekar nikal chuke hain, ${etaLow}-${etaHigh} minute mein gate par pahunch jayenge.`,
      'hi-IN': `${partnerFirst} भैया आपका सामान लेकर निकल चुके हैं, ${etaLow}-${etaHigh} मिनट में गेट पर पहुँच जाएंगे।`,
      'mr-IN': `${partnerFirst} भाऊ तुमचे सामान घेऊन निघाले आहेत, ${etaLow}-${etaHigh} मिनिटांत गेटवर पोहोचतील.`,
      'bn-IN': `${partnerFirst} দাদা আপনার জিনিসপত্র নিয়ে বেরিয়ে পড়েছেন, ${etaLow}-${etaHigh} মিনিটেই গেটে পৌঁছে যাবেন।`,
    };
    const msg = byLang[language] ?? byLang['hi-Latn'];
    return {
      storeName,
      stageTag: tag,
      message: msg,
      chatMessage: msg,
      tone: 'emerald',
    };
  }

  // stage === 'delivered'
  const byLang: Record<AppLanguage, string> = {
    'en-IN': `Your order from ${storeName} has arrived at the gate! Just let us know anytime if you need anything else.`,
    'hi-Latn': `Order gate par pahunch gaya hai! Kuch aur chahiye ho toh bas bol dena.`,
    'hi-IN': `ऑर्डर गेट पर पहुँच गया है! कुछ और चाहिए हो तो बस बोल देना।`,
    'mr-IN': `ऑर्डर गेटवर पोहोचली आहे! अजून काही लागले तर फक्त सांगा.`,
    'bn-IN': `অর্ডার গেটে পৌঁছে গেছে! আর কিছু লাগলে শুধু একবার বলে দেবেন।`,
  };
  const msg = byLang[language] ?? byLang['hi-Latn'];
  return {
    storeName,
    stageTag: tag,
    message: msg,
    chatMessage: msg,
    tone: 'emerald',
  };
}

export function buildOrderDukandarNotification(
  order: Order,
  stage: OrderStepStatus,
  language: AppLanguage,
  splitOverride?: ShopSplitOrder,
): DukandarNotificationContent {
  const split = splitOverride ?? order.splits[0];
  const storeName = split?.storeName ?? 'Sharma Kirana Store';
  const partnerName = split?.helperName ?? 'Raju';
  const items = splitOverride
    ? splitOverride.items
    : order.splits.flatMap((s) => s.items);

  return buildDukandarNotification({
    stage,
    storeName,
    partnerName,
    items,
    language,
  });
}
