import type { AppLanguage, ProductCategory, SpeechLang } from '../types';

export interface LanguageOption {
  code: AppLanguage;
  nativeLabel: string;
  englishName: string;
  shortCode: string;
  speechLang: SpeechLang;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'en-IN',
    nativeLabel: 'English',
    englishName: 'English',
    shortCode: 'EN',
    speechLang: 'en-IN',
  },
  {
    code: 'hi-Latn',
    nativeLabel: 'Hinglish',
    englishName: 'Hinglish',
    shortCode: 'HI-EN',
    speechLang: 'hi-IN',
  },
  {
    code: 'hi-IN',
    nativeLabel: 'हिन्दी',
    englishName: 'Hindi',
    shortCode: 'हिं',
    speechLang: 'hi-IN',
  },
  {
    code: 'bn-IN',
    nativeLabel: 'বাংলা',
    englishName: 'Bengali',
    shortCode: 'বাং',
    speechLang: 'bn-IN',
  },
  {
    code: 'mr-IN',
    nativeLabel: 'मराठी',
    englishName: 'Marathi',
    shortCode: 'मरा',
    speechLang: 'mr-IN',
  },
];

export interface AppTranslations {
  nav: {
    brandSubtitle: string;
    customerTab: string;
    customerShort: string;
    merchantTab: string;
    merchantShort: string;
    economicsTab: string;
    economicsShort: string;
    aboutUs: string;
    help: string;
    settings: string;
    liveVoice: string;
    aiPowered: string;
    aiLocal: string;
    languageLabel: string;
  };
  customer: {
    heroKickerStores: string;
    heroKickerFees: string;
    heroTitle: string;
    scanParchiFull: string;
    scanParchiShort: string;
    voicePlaceholder: string;
    listeningLabel: string;
    addViaAI: string;
    parsingLabel: string;
    tryDemoLabel: string;
    voiceDemoChips: [string, string, string];
    orderConfirmedTitle: string;
    openMerchantView: string;
    trackWhatsApp: string;
    dismiss: string;
    stepPlaced: string;
    stepPlacedSub: string;
    stepAccepted: string;
    stepAcceptedSub: string;
    stepWalking: string;
    stepWalkingSub: string;
    stepDelivered: string;
    stepDeliveredSub: string;
    currentStageSynced: string;
    catalogTitle: string;
    catalogSubtitle: string;
    searchPlaceholder: string;
    categories: Record<'All' | ProductCategory, string>;
    addBtn: string;
    outOfStockNearby: string;
    availablePrefix: string;
    routedPrefix: string;
    smartCartTitle: string;
    smartCartEmptySub: string;
    clearCart: string;
    basketEmptyTitle: string;
    basketEmptyDesc: string;
    splitRouterActive: string;
    savingsHeader: string;
    youSaveBanner: string;
    itemsMrp: string;
    handlingFee: string;
    deliveryFee: string;
    surgeFee: string;
    totalLabel: string;
    profileTitle: string;
    paymentModeTitle: string;
    codTitle: string;
    codSub: string;
    khataTitle: string;
    khataSubVerified: string;
    khataSubLocked: string;
    placeOrderCta: string;
    viewSmartCart: string;
    rateDeliveryTitle: string;
    submitRating: string;
  };
  parchi: {
    title: string;
    subtitleGemini: string;
    subtitleLocal: string;
    uploadTitle: string;
    uploadSub: string;
    demoTitle: string;
    demoSub: string;
    demoPreviewHeader: string;
    uploadPreviewHeader: string;
    scanningText: string;
    extractedHeader: string;
    emptyTitle: string;
    emptyDesc: string;
    totalLabel: string;
    savesVsDark: string;
    addAllCta: string;
  };
  budget: {
    title: string;
    tagline: string;
    subtitle: string;
    expand: string;
    collapse: string;
    placeholder: string;
    buildCta: string;
    buildingCta: string;
    quickCombosLabel: string;
    quickChips: [string, string, string];
    savesVsDark: string;
    footerNote: string;
    addBundleCta: string;
  };
  merchant: {
    consoleSubtitle: string;
    pingChime: string;
    testPing: string;
    voiceAlerts: string;
    liveOpsTab: string;
    orderHistoryTab: string;
    kpiOrders: string;
    kpiMargin: string;
    kpiMarginSub: string;
    kpiPlan: string;
    kpiPlanSub: string;
    kpiKhata: string;
    kpiRating: string;
    incomingQueueTitle: string;
    incomingQueueSub: string;
    noOrdersYet: string;
    goToCustomerApp: string;
    acceptAutoBill: string;
    dispatchHelper: string;
    markDelivered: string;
    orderCompleted: string;
    replayVoiceAlert: string;
    restockAlertsTitle: string;
    restockAlertsSub: string;
    restockAll: string;
    orderDistributorWa: string;
    voiceStockTitle: string;
    voiceStockPlaceholder: string;
    updateStockCta: string;
    quickVoiceCommands: string;
    merchantStockChips: [string, string, string];
    inStock: string;
    outOfStock: string;
    khataLedgerTitle: string;
    khataLedgerSub: string;
    totalPending: string;
    sendPoliteReminder: string;
    markPaid: string;
    paidCheck: string;
    highRiskBadge: string;
    unverifiedTitle: string;
    unverifiedDesc: string;
    ratingsTitle: string;
    growthTitle: string;
    growthSub: string;
    promoTitle: string;
    promoSub: string;
    promoTriggers: [string, string, string];
    promoCustomPlaceholder: string;
    promoGenerate: string;
    promoShareWa: string;
    smartRestockTitle: string;
    smartRestockSub: string;
    markAllRestocked: string;
    allStocked: string;
  };
  assistant: {
    modalTitleSuffix: string;
    subtitleCustomer: string;
    subtitleMerchant: string;
    chooseVoice: string;
    hearVoice: string;
    playingSample: string;
    idleHint: string;
    connectingHint: string;
    speakingHint: string;
    mutedHint: string;
    listeningHint: string;
    voiceOnlyListeningHint: string;
    placingOrderHint: string;
    errorHint: string;
    startLiveCall: string;
    voiceOrderMic: string;
    stopListening: string;
    muteMic: string;
    unmuteMic: string;
    confirmPlaceOrder: string;
    endCall: string;
    tryTalkingLabel: string;
    customerQuickChips: [string, string, string];
    merchantQuickChips: [string, string, string];
    youLabel: string;
    inputPlaceholder: string;
    sendBtn: string;
    cartReadyPrefix: string;
    orderPlacedToastTitle: string;
    orderPlacedToastSub: string;
    emptyCartConfirmPrompt: string;
    floatingCta: string;
  };
  footer: {
    tagline: string;
    helpSupport: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, AppTranslations> = {
  'en-IN': {
    nav: {
      brandSubtitle: 'Zero-Inventory Quick Commerce · 500m Walk Delivery',
      customerTab: 'Customer App',
      customerShort: 'Shopper',
      merchantTab: 'Merchant App (Dukaandar)',
      merchantShort: 'Dukaandar',
      economicsTab: 'Unit Economics & Impact',
      economicsShort: 'Impact',
      aboutUs: 'About Us',
      help: 'Help',
      settings: 'Settings',
      liveVoice: 'Live Voice',
      aiPowered: 'Powered by Gemini AI',
      aiLocal: 'AI Engine · Local',
      languageLabel: 'Language',
    },
    customer: {
      heroKickerStores: '3 Local Kiranas within 500m',
      heroKickerFees: '₹0 Delivery & Handling Fees',
      heroTitle: 'Order groceries from your neighborhood Kirana by voice',
      scanParchiFull: 'Scan Grocery Parchi',
      scanParchiShort: 'Scan Parchi',
      voicePlaceholder: "Speak or type items (e.g., '2 Amul milk, 1 bread and 1 atta')",
      listeningLabel: 'Listening',
      addViaAI: 'Add via AI',
      parsingLabel: 'Parsing...',
      tryDemoLabel: 'Try 1-tap demo:',
      voiceDemoChips: [
        '2 Amul milk, 1 bread and 1 atta please',
        'Tata tea, 2 Parle-G and 1 Amul butter',
        '2 Maggi packs, eggs and mustard oil',
      ],
      orderConfirmedTitle: 'Order Confirmed',
      openMerchantView: 'Open Merchant View',
      trackWhatsApp: 'Track / Reorder on WhatsApp',
      dismiss: 'Dismiss',
      stepPlaced: 'Order Placed',
      stepPlacedSub: 'Sent instantly',
      stepAccepted: 'Shop Alerted',
      stepAcceptedSub: 'Auto-billed',
      stepWalking: 'Helper Walking 500m',
      stepWalkingSub: 'On foot',
      stepDelivered: 'Delivered',
      stepDeliveredSub: 'At doorstep',
      currentStageSynced: 'Current stage · Synced live',
      catalogTitle: 'Neighborhood Kirana Catalog',
      catalogSubtitle: 'Live inventory pooled from Sharma Kirana (180m), Gupta General (310m) & Patel Daily (440m)',
      searchPlaceholder: 'Search milk, atta, tea...',
      categories: {
        All: 'All',
        'Dairy & Bread': 'Dairy & Bread',
        Staples: 'Staples',
        'Snacks & Tea': 'Snacks & Tea',
        'Daily Needs': 'Daily Needs',
      },
      addBtn: '+ Add',
      outOfStockNearby: 'Out of stock nearby',
      availablePrefix: 'Available',
      routedPrefix: 'Routed',
      smartCartTitle: 'Smart Cart & AI Router',
      smartCartEmptySub: 'Auto-routes to closest stocked Kirana',
      clearCart: 'Clear',
      basketEmptyTitle: 'Your basket is empty',
      basketEmptyDesc: 'Tap a quick voice chip above or add items from the catalog. Try Amul Milk + Atta to see AI Split-Routing in action.',
      splitRouterActive: 'AI Smart Split-Router Active',
      savingsHeader: 'PadosiMart vs Dark-Store Apps',
      youSaveBanner: 'You Save ₹60 on this order!',
      itemsMrp: 'Items MRP',
      handlingFee: 'Handling',
      deliveryFee: 'Delivery Fee',
      surgeFee: 'Surge / Rain',
      totalLabel: 'Total',
      profileTitle: 'Customer Verification Profile',
      paymentModeTitle: 'Payment Mode',
      codTitle: 'Cash on Delivery',
      codSub: 'Cash / UPI at door',
      khataTitle: 'Smart Khata (Credit)',
      khataSubVerified: 'Monthly neighbor ledger',
      khataSubLocked: 'Khata only for verified neighbors',
      placeOrderCta: 'Place Order (Free 500m Walk Delivery)',
      viewSmartCart: 'View Smart Cart',
      rateDeliveryTitle: 'Rate your 500m Walk Delivery',
      submitRating: 'Submit Rating',
    },
    parchi: {
      title: 'AI "Parchi" Scanner (Photo-to-Cart)',
      subtitleGemini: 'Powered by Gemini Vision · Reads handwritten lists in Indian languages',
      subtitleLocal: 'Smart Parchi OCR Engine · Instant multi-shop auto-routing',
      uploadTitle: 'Upload / Take Photo',
      uploadSub: 'Snap any handwritten grocery slip',
      demoTitle: 'Try Demo Handwritten Parchi',
      demoSub: 'Instant 2-second test for judges',
      demoPreviewHeader: 'Handwritten Paper Slip Preview',
      uploadPreviewHeader: 'Uploaded Parchi Photo',
      scanningText: 'Reading handwritten grocery list...',
      extractedHeader: 'Extracted Items & Auto-Routed Stores',
      emptyTitle: 'Turn any paper shopping list into an auto-routed Kirana cart',
      emptyDesc: 'Upload a photo of a handwritten grocery slip or tap Try Demo Handwritten Parchi above to watch Gemini Vision extract and auto-route items.',
      totalLabel: 'Scanned Basket Total',
      savesVsDark: 'Saves ₹60 vs Dark-Store Apps',
      addAllCta: 'Add All Scanned Items to Cart',
    },
    budget: {
      title: 'AI Budget Basket & Combo Maker',
      tagline: 'What to cook today?',
      subtitle: 'Share your ₹ budget & meal mood — AI picks strictly from in-stock Kirana items nearby',
      expand: 'Expand',
      collapse: 'Collapse',
      placeholder: 'e.g., ₹250 dinner or evening tea-snacks combo',
      buildCta: 'Make Budget Combo',
      buildingCta: 'Building Combo...',
      quickCombosLabel: 'Quick combos:',
      quickChips: [
        '₹150 Evening Tea & Snacks',
        '₹300 Morning Breakfast Combo',
        '₹500 Weekly Kitchen Essentials',
      ],
      savesVsDark: 'Saves ₹60 vs Dark-Store Apps',
      footerNote: '100% in-stock across nearby Kiranas · ₹0 Handling · ₹0 Delivery · ₹0 Surge',
      addBundleCta: 'Add Entire Bundle to Cart',
    },
    merchant: {
      consoleSubtitle: 'Dukaandar Operating Console · Owner:',
      pingChime: 'Ping Chime',
      testPing: 'Test Ping',
      voiceAlerts: 'Voice Alerts',
      liveOpsTab: 'Live Operations',
      orderHistoryTab: 'Order History',
      kpiOrders: "Today's Orders",
      kpiMargin: '100% Margin Kept',
      kpiMarginSub: '0% Commission · Direct Kirana payout',
      kpiPlan: 'SaaS Plan',
      kpiPlanSub: 'Flat subscription · Unlimited walk orders',
      kpiKhata: 'Pending Verified Khata',
      kpiRating: 'Customer Rating',
      incomingQueueTitle: 'Live Incoming Orders & Auto-Billing Queue',
      incomingQueueSub: 'Synced instantaneously from Customer App · Auto-calculated itemized bills',
      noOrdersYet: 'No orders routed to this store yet',
      goToCustomerApp: 'Go to Customer App',
      acceptAutoBill: 'Accept & Auto-Bill',
      dispatchHelper: 'Dispatch on Foot (500m)',
      markDelivered: 'Mark Delivered',
      orderCompleted: 'Order Completed · Customer Tracker Updated',
      replayVoiceAlert: 'Replay Voice Alert',
      restockAlertsTitle: 'High-Demand Restock Alerts',
      restockAlertsSub: 'Auto-flagged items that consistently sell out within 24 hours',
      restockAll: 'Restock All',
      orderDistributorWa: 'Order via Distributor WhatsApp',
      voiceStockTitle: 'AI Voice Stock Sync & 1-Tap Inventory',
      voiceStockPlaceholder: 'Voice Stock Update: e.g., "Amul milk out of stock" or "Bread back in stock"',
      updateStockCta: 'Update Stock',
      quickVoiceCommands: 'Quick voice commands:',
      merchantStockChips: [
        'Amul milk out of stock',
        'Bread back in stock',
        'Amul milk back in stock',
      ],
      inStock: 'In Stock',
      outOfStock: 'Out of Stock',
      khataLedgerTitle: 'Smart Khata Ledger (Verified Neighbors Only)',
      khataLedgerSub: 'Zero default risk: only verified neighborhood residents unlock Smart Khata',
      totalPending: 'Total Pending:',
      sendPoliteReminder: 'Send Polite AI WhatsApp Reminder',
      markPaid: 'Mark Paid',
      paidCheck: 'Paid ✓',
      highRiskBadge: 'High Risk / Unverified → COD Only',
      unverifiedTitle: 'Guest / New Unverified Accounts',
      unverifiedDesc: 'AI Khata Fraud Protection automatically blocks credit checkout for unverified shoppers.',
      ratingsTitle: 'Customer Ratings & Feedback',
      growthTitle: 'AI Growth & Insights',
      growthSub: 'Practical AI seller tools · WhatsApp deals, dynamic stock-out recovery & Khata protection',
      promoTitle: 'AI Local WhatsApp Promo Generator',
      promoSub: 'Craft polite local offers for neighbors within 500m',
      promoTriggers: [
        'Rainy Day Chai-Maggi Deal',
        'Morning Fresh Milk Alert',
        'Weekend Atta & Oil Offer',
      ],
      promoCustomPlaceholder: 'Or type a custom deal (e.g., ₹15 off on Atta + Mustard Oil)',
      promoGenerate: 'Generate',
      promoShareWa: 'Share Offer on WhatsApp',
      smartRestockTitle: 'AI Smart Restock Alert',
      smartRestockSub: 'Live scan of out-of-stock SKUs',
      markAllRestocked: 'Mark All Restocked',
      allStocked: 'All Items Stocked ✓',
    },
    assistant: {
      modalTitleSuffix: 'Natural Human Voice AI',
      subtitleCustomer: 'Real-human Shopping Assistant · Say "confirm" to place order',
      subtitleMerchant: 'Real-human Dukaandar Assistant · Talk naturally',
      chooseVoice: 'Choose AI Voice Assistant',
      hearVoice: 'Hear Voice',
      playingSample: 'Playing sample...',
      idleHint: 'Start a Live Call or tap a quick phrase to order hands-free in English',
      connectingHint: 'Connecting voice call...',
      speakingHint: 'Speaking (interrupt or end anytime)...',
      mutedHint: 'Microphone muted · Tap Unmute to speak',
      listeningHint: 'Listening live · Say items or "confirm order" to place automatically',
      voiceOnlyListeningHint: 'Browser voice mic listening · Speak your grocery items or say "confirm"',
      placingOrderHint: 'Confirming & placing your order now...',
      errorHint: 'Live stream unavailable — you can still use Voice Mic or Quick Phrases below',
      startLiveCall: 'Start Live Call',
      voiceOrderMic: 'Speak Order',
      stopListening: 'Stop Mic',
      muteMic: 'Mute',
      unmuteMic: 'Unmute',
      confirmPlaceOrder: 'Confirm & Place Order',
      endCall: 'End Call',
      tryTalkingLabel: '1-tap multilingual test phrases:',
      customerQuickChips: [
        'Add 2 Amul milk and 1 bread',
        'Add 1 Tata salt and 2 Maggi packs',
        'Yes, confirm and place my order',
      ],
      merchantQuickChips: [
        'Which items should I restock tomorrow morning?',
        'How to send a polite Khata reminder?',
        'Summarize today’s neighborhood demand',
      ],
      youLabel: 'You',
      inputPlaceholder: 'Speak or type here (say "confirm" to auto-place order)...',
      sendBtn: 'Send',
      cartReadyPrefix: 'Cart ready:',
      orderPlacedToastTitle: 'Order Placed via AI Assistant!',
      orderPlacedToastSub: 'Live Delivery Tracker is now open with your order.',
      emptyCartConfirmPrompt: 'Please add at least one item first—tap a quick phrase like milk & bread, then say confirm!',
      floatingCta: 'Voice AI',
    },
    footer: {
      tagline: 'Zero-Inventory Quick Commerce · 500m Neighborhood Walk Delivery',
      helpSupport: 'Help & Support',
    },
  },

  'hi-Latn': {
    nav: {
      brandSubtitle: 'Zero-Inventory Quick Commerce · 500m Walk Delivery',
      customerTab: 'Customer App',
      customerShort: 'Shopper',
      merchantTab: 'Merchant App (Dukaandar)',
      merchantShort: 'Dukaandar',
      economicsTab: 'Unit Economics & Impact',
      economicsShort: 'Impact',
      aboutUs: 'About Us',
      help: 'Help',
      settings: 'Settings',
      liveVoice: 'Live Voice',
      aiPowered: 'Powered by Gemini AI',
      aiLocal: 'AI Engine · Local',
      languageLabel: 'Bhasha',
    },
    customer: {
      heroKickerStores: '500m ke andar 3 Padosi Kirana',
      heroKickerFees: '₹0 Delivery & Handling Fees',
      heroTitle: 'Apne padosi Kirana se Hinglish mein bolkar rashan mangwayein',
      scanParchiFull: 'Scan Grocery Parchi',
      scanParchiShort: 'Scan Parchi',
      voicePlaceholder: "Hinglish mein bolein ya likhein (jaise, '2 packet Amul doodh, 1 bread aur 1 aata bhej do')",
      listeningLabel: 'Sun rahe hain',
      addViaAI: 'AI se Add Karein',
      parsingLabel: 'Samajh rahe hain...',
      tryDemoLabel: '1-tap demo try karein:',
      voiceDemoChips: [
        '2 Amul milk, 1 bread aur 1 aata bhej do',
        'Chai patti, 2 Parle-G aur 1 Amul butter',
        'Maggi 2 pack, eggs aur mustard oil',
      ],
      orderConfirmedTitle: 'Order Confirm Ho Gaya',
      openMerchantView: 'Dukaandar View Kholen',
      trackWhatsApp: 'WhatsApp par Track / Reorder Karein',
      dismiss: 'Band Karein',
      stepPlaced: 'Order Place Hua',
      stepPlacedSub: 'Turant bheja gaya',
      stepAccepted: 'Dukan Ko Alert Mila',
      stepAcceptedSub: 'Auto-bill bana',
      stepWalking: 'Helper 500m Chal Raha Hai',
      stepWalkingSub: 'Paidal delivery',
      stepDelivered: 'Deliver Ho Gaya',
      stepDeliveredSub: 'Ghar ke darwaze par',
      currentStageSynced: 'Abhi ka status · Live synced',
      catalogTitle: 'Padosi Kirana Catalog',
      catalogSubtitle: 'Sharma Kirana (180m), Gupta General (310m) aur Patel Daily (440m) ka live stock',
      searchPlaceholder: 'Doodh, aata, chai khojein...',
      categories: {
        All: 'Sabhi',
        'Dairy & Bread': 'Dairy & Bread',
        Staples: 'Rashan & Atta',
        'Snacks & Tea': 'Chai & Snacks',
        'Daily Needs': 'Rozana Samaan',
      },
      addBtn: '+ Jodein',
      outOfStockNearby: 'Aas-paas stock khatam',
      availablePrefix: 'Uplabdh',
      routedPrefix: 'Auto-Routed',
      smartCartTitle: 'Smart Cart & AI Router',
      smartCartEmptySub: 'Sabse paas wali dukan se auto-route hota hai',
      clearCart: 'Saaf Karein',
      basketEmptyTitle: 'Aapki tokri khaali hai',
      basketEmptyDesc: 'Upar Hinglish voice chip dabayein ya catalog se samaan chunein. AI Split-Routing dekhne ke liye Amul Milk + Atta add karein.',
      splitRouterActive: 'AI Smart Split-Router Chalu Hai',
      savingsHeader: 'PadosiMart vs Dark-Store Apps',
      youSaveBanner: 'Is order par ₹60 ki seedhi bachat!',
      itemsMrp: 'Samaan ka MRP',
      handlingFee: 'Handling Fee',
      deliveryFee: 'Delivery Fee',
      surgeFee: 'Surge / Baarish',
      totalLabel: 'Kul Bill',
      profileTitle: 'Customer Verification Profile',
      paymentModeTitle: 'Payment Ka Tarika',
      codTitle: 'Cash on Delivery',
      codSub: 'Darwaze par Cash / UPI',
      khataTitle: 'Smart Khata (Udhaar)',
      khataSubVerified: 'Mahine ka padosi hisaab',
      khataSubLocked: 'Khata sirf verified padosiyon ke liye',
      placeOrderCta: 'Order Place Karein (Free 500m Walk Delivery)',
      viewSmartCart: 'Smart Cart Dekhein',
      rateDeliveryTitle: 'Apni 500m Walk Delivery ko Rate Karein',
      submitRating: 'Rating Bhejein',
    },
    parchi: {
      title: 'AI "Parchi" Scanner (Photo-to-Cart)',
      subtitleGemini: 'Powered by Gemini Vision · Haath se likhi Hinglish/Hindi parchi padhta hai',
      subtitleLocal: 'Smart Parchi OCR Engine · Turant multi-shop auto-routing',
      uploadTitle: 'Photo Upload / Click Karein',
      uploadSub: 'Kisi bhi haath se likhi parchi ki photo lein',
      demoTitle: 'Demo Handwritten Parchi Try Karein',
      demoSub: 'Judges ke liye 2-second instant test',
      demoPreviewHeader: 'Handwritten Parchi Preview',
      uploadPreviewHeader: 'Upload Ki Gayi Parchi',
      scanningText: 'Handwritten Hinglish parchi padh rahe hain...',
      extractedHeader: 'Nikaale Gaye Items & Auto-Routed Dukaanein',
      emptyTitle: 'Kisi bhi paper list ko turant Kirana cart mein badlein',
      emptyDesc: 'Haath se likhi parchi ki photo upload karein ya upar Demo Handwritten Parchi dabayein.',
      totalLabel: 'Scan Kiye Cart Ka Total',
      savesVsDark: 'Dark-Store Apps se ₹60 bachat',
      addAllCta: 'Sabhi Scanned Items Cart Mein Jodein',
    },
    budget: {
      title: 'AI Budget Basket & Combo Maker',
      tagline: 'Aaj Kya Banaye?',
      subtitle: 'Apna ₹ budget aur mood batayein — AI sirf in-stock Kirana samaan se combo banayega',
      expand: 'Kholen',
      collapse: 'Chhupayein',
      placeholder: 'Jaise, ₹250 mein dinner ya shaam ki chai-snacks combo',
      buildCta: 'Budget Combo Banayein',
      buildingCta: 'Combo Ban Raha Hai...',
      quickCombosLabel: 'Quick combos:',
      quickChips: [
        '₹150 Shaam ki Chai & Snacks',
        '₹300 Morning Breakfast Combo',
        '₹500 Weekly Kitchen Essentials',
      ],
      savesVsDark: 'Dark-Store Apps se ₹60 ki bachat',
      footerNote: '100% in-stock padosi dukaanon se · ₹0 Handling · ₹0 Delivery · ₹0 Surge',
      addBundleCta: 'Poora Combo Cart Mein Jodein',
    },
    merchant: {
      consoleSubtitle: 'Dukaandar Console · Maalik:',
      pingChime: 'Ping Ghanti',
      testPing: 'Test Ping',
      voiceAlerts: 'Voice Alerts',
      liveOpsTab: 'Live Operations',
      orderHistoryTab: 'Order History',
      kpiOrders: 'Aaj Ke Orders',
      kpiMargin: '100% Munafa Aapka',
      kpiMarginSub: '0% Commission · Seedha Kirana payout',
      kpiPlan: 'SaaS Plan',
      kpiPlanSub: 'Flat plan · Unlimited walk orders',
      kpiKhata: 'Baaki Verified Khata',
      kpiRating: 'Customer Rating',
      incomingQueueTitle: 'Live Incoming Orders & Auto-Billing Queue',
      incomingQueueSub: 'Customer App se turant sync · Bina galti ka auto digital bill',
      noOrdersYet: 'Abhi is dukan par koi order nahi aaya',
      goToCustomerApp: 'Customer App Par Jayein',
      acceptAutoBill: 'Accept & Auto-Bill Karein',
      dispatchHelper: 'Helper Ko Paidal Bhejein (500m)',
      markDelivered: 'Delivered Mark Karein',
      orderCompleted: 'Order Poora Hua · Customer Tracker Update Ho Gaya',
      replayVoiceAlert: 'Voice Alert Dobara Sunein',
      restockAlertsTitle: 'High-Demand Restock Alerts',
      restockAlertsSub: '24 ghante mein khatam hone wale samaan ki AI list',
      restockAll: 'Sabhi Restock Karein',
      orderDistributorWa: 'Distributor Ko WhatsApp Order',
      voiceStockTitle: 'AI Voice Stock Sync & 1-Tap Inventory',
      voiceStockPlaceholder: 'Bolkar stock badlein: jaise, "Amul milk khatam ho gaya" ya "Bread aa gaya"',
      updateStockCta: 'Stock Update Karein',
      quickVoiceCommands: 'Quick voice commands:',
      merchantStockChips: [
        'Amul milk khatam ho gaya',
        'Bread stock mein aa gaya',
        'Amul milk stock mein aa gaya',
      ],
      inStock: 'Stock Mein Hai',
      outOfStock: 'Khatam Hai',
      khataLedgerTitle: 'Smart Khata Ledger (Sirf Verified Padosi)',
      khataLedgerSub: 'Zero risk: sirf verified padosiyon ko hi Smart Khata milta hai',
      totalPending: 'Kul Baaki:',
      sendPoliteReminder: 'Polite AI WhatsApp Reminder Bhejein',
      markPaid: 'Paid Mark Karein',
      paidCheck: 'Chukta ✓',
      highRiskBadge: 'High Risk / Unverified → Sirf COD',
      unverifiedTitle: 'Guest / Naye Unverified Accounts',
      unverifiedDesc: 'AI Fraud Protection bina verification wale customers ka Khata block rakhta hai.',
      ratingsTitle: 'Customer Ratings & Feedback',
      growthTitle: 'AI Growth & Insights',
      growthSub: 'Dukaandar AI tools · Local WhatsApp offers, smart restock aur Khata suraksha',
      promoTitle: 'AI Local WhatsApp Promo Generator',
      promoSub: '500m ke padosiyon ke liye polite Hinglish offer banayein',
      promoTriggers: [
        'Rainy Day Chai-Maggi Deal',
        'Morning Fresh Milk Alert',
        'Weekend Atta & Oil Offer',
      ],
      promoCustomPlaceholder: 'Ya apna offer likhein (jaise, Atta + Oil par ₹15 chhoot)',
      promoGenerate: 'Offer Banayein',
      promoShareWa: 'WhatsApp Par Share Karein',
      smartRestockTitle: 'AI Smart Restock Alert',
      smartRestockSub: 'Out-of-stock samaan ka live AI scan',
      markAllRestocked: 'Sabhi Restocked Mark Karein',
      allStocked: 'Poora Stock Ready ✓',
    },
    assistant: {
      modalTitleSuffix: 'Real-Human Voice AI',
      subtitleCustomer: 'Aapka Hinglish Padosi Sahayak · "Confirm" bolein aur order place ho jayega',
      subtitleMerchant: 'Aapka Hinglish Dukaandar Sahayak · Aaram se baat karein',
      chooseVoice: 'AI Voice Assistant Chunein',
      hearVoice: 'Awaaz Sunein',
      playingSample: 'Awaaz chal rahi hai...',
      idleHint: 'Live Call shuru karein ya niche quick chip dabayein — Hinglish mein order karein',
      connectingHint: 'Call connect ho rahi hai...',
      speakingHint: 'Bol rahe hain (kabhi bhi rok sakte hain)...',
      mutedHint: 'Mic mute hai · Bolne ke liye Unmute dabayein',
      listeningHint: 'Sun rahe hain · Samaan bolein ya "order place kar do" bolein',
      voiceOnlyListeningHint: 'Voice mic sun raha hai · Samaan bolein ya "confirm" bolein',
      placingOrderHint: 'Aapka order confirm aur place ho raha hai...',
      errorHint: 'Live call band hua — aap niche Speak Order ya Quick Chips use kar sakte hain',
      startLiveCall: 'Live Call Shuru Karein',
      voiceOrderMic: 'Bolkar Order Karein',
      stopListening: 'Mic Roken',
      muteMic: 'Mute',
      unmuteMic: 'Unmute',
      confirmPlaceOrder: 'Order Confirm & Place Karein',
      endCall: 'Call Band Karein',
      tryTalkingLabel: '1-tap Hinglish demo bolein:',
      customerQuickChips: [
        '2 packet Amul doodh aur 1 bread add kar do',
        '1 Tata namak aur 2 Maggi add kar do',
        'Haan theek hai, order place kar do',
      ],
      merchantQuickChips: [
        'Kal subah kaunse items restock karne chahiye?',
        'Ramesh ji ko polite Khata reminder kaise bheju?',
        'Aaj ke pados ke orders ka haal batao',
      ],
      youLabel: 'Aap',
      inputPlaceholder: 'Yahan likhein ya bolein ("order place kar do" bolkar confirm karein)...',
      sendBtn: 'Bhejein',
      cartReadyPrefix: 'Cart taiyaar:',
      orderPlacedToastTitle: 'AI Assistant se Order Place Ho Gaya!',
      orderPlacedToastSub: 'Live Delivery Tracker par aapka order dikh raha hai.',
      emptyCartConfirmPrompt: 'Pehle kam se kam ek item cart mein jodein — niche quick chip dabayein aur phir confirm bolein!',
      floatingCta: 'Voice AI',
    },
    footer: {
      tagline: 'Zero-Inventory Quick Commerce · 500m Padosi Walk Delivery',
      helpSupport: 'Help & Support',
    },
  },

  'hi-IN': {
    nav: {
      brandSubtitle: 'जीरो-इन्वेंट्री क्विक कॉमर्स · 500 मीटर पैदल डिलीवरी',
      customerTab: 'ग्राहक ऐप',
      customerShort: 'ग्राहक',
      merchantTab: 'दुकानदार ऐप',
      merchantShort: 'दुकानदार',
      economicsTab: 'यूनिट इकोनॉमिक्स',
      economicsShort: 'इम्पैक्ट',
      aboutUs: 'हमारे बारे में',
      help: 'सहायता',
      settings: 'सेटिंग्स',
      liveVoice: 'लाइव वॉइस',
      aiPowered: 'Gemini AI द्वारा संचालित',
      aiLocal: 'लोकल AI इंजन',
      languageLabel: 'भाषा',
    },
    customer: {
      heroKickerStores: '500 मीटर के अंदर 3 पड़ोसी किराना',
      heroKickerFees: '₹0 डिलीवरी और हैंडलिंग शुल्क',
      heroTitle: 'अपने पड़ोसी किराना से हिंदी में बोलकर राशन मँगवाएँ',
      scanParchiFull: 'राशन पर्ची स्कैन करें',
      scanParchiShort: 'पर्ची स्कैन',
      voicePlaceholder: "बोलें या लिखें (जैसे, '2 अमूल दूध, 1 ब्रेड और 1 आटा भेज दो')",
      listeningLabel: 'सुन रहे हैं',
      addViaAI: 'AI से जोड़ें',
      parsingLabel: 'समझ रहे हैं...',
      tryDemoLabel: '1-टैप डेमो आज़माएँ:',
      voiceDemoChips: [
        '2 अमूल दूध, 1 ब्रेड और 1 आटा भेज दो',
        'चाय पत्ती, 2 पार्ले-जी और 1 अमूल मक्खन',
        '2 मैगी पैक, अंडे और सरसों का तेल',
      ],
      orderConfirmedTitle: 'ऑर्डर कन्फर्म हो गया',
      openMerchantView: 'दुकानदार डैशबोर्ड खोलें',
      trackWhatsApp: 'WhatsApp पर ट्रैक / रीऑर्डर करें',
      dismiss: 'बंद करें',
      stepPlaced: 'ऑर्डर प्लेस हुआ',
      stepPlacedSub: 'तुरंत भेजा गया',
      stepAccepted: 'दुकान को सूचना मिली',
      stepAcceptedSub: 'ऑटो-बिल तैयार',
      stepWalking: 'हेल्पर 500मी चल रहा है',
      stepWalkingSub: 'पैदल डिलीवरी',
      stepDelivered: 'डिलीवर हो गया',
      stepDeliveredSub: 'आपके दरवाज़े पर',
      currentStageSynced: 'वर्तमान स्थिति · लाइव सिंक',
      catalogTitle: 'पड़ोसी किराना कैटलॉग',
      catalogSubtitle: 'शर्मा किराना (180मी), गुप्ता जनरल (310मी) और पटेल डेली (440मी) का लाइव स्टॉक',
      searchPlaceholder: 'दूध, आटा, चाय खोजें...',
      categories: {
        All: 'सभी',
        'Dairy & Bread': 'डेयरी और ब्रेड',
        Staples: 'राशन व आटा',
        'Snacks & Tea': 'चाय और स्नैक्स',
        'Daily Needs': 'दैनिक ज़रूरतें',
      },
      addBtn: '+ जोड़ें',
      outOfStockNearby: 'आस-पास स्टॉक नहीं है',
      availablePrefix: 'उपलब्ध',
      routedPrefix: 'ऑटो-राउटेड',
      smartCartTitle: 'स्मार्ट कार्ट व AI राउटर',
      smartCartEmptySub: 'सबसे नज़दीकी दुकान से ऑटो-राउट होता है',
      clearCart: 'साफ़ करें',
      basketEmptyTitle: 'आपकी टोकरी खाली है',
      basketEmptyDesc: 'ऊपर वॉइस चिप दबाएँ या कैटलॉग से सामान चुनें। AI स्प्लिट-राउटिंग देखने के लिए अमूल दूध + आटा जोड़ें।',
      splitRouterActive: 'AI स्मार्ट स्प्लिट-राउटर सक्रिय',
      savingsHeader: 'पड़ोसीमार्ट बनाम डार्क-स्टोर ऐप्स',
      youSaveBanner: 'इस ऑर्डर पर ₹60 की सीधी बचत!',
      itemsMrp: 'सामान का MRP',
      handlingFee: 'हैंडलिंग शुल्क',
      deliveryFee: 'डिलीवरी शुल्क',
      surgeFee: 'सर्ज / बारिश शुल्क',
      totalLabel: 'कुल बिल',
      profileTitle: 'ग्राहक सत्यापन प्रोफ़ाइल',
      paymentModeTitle: 'भुगतान का तरीका',
      codTitle: 'कैश ऑन डिलीवरी',
      codSub: 'दरवाज़े पर नकद / UPI',
      khataTitle: 'स्मार्ट खाता (उधार)',
      khataSubVerified: 'मासिक पड़ोसी खाता',
      khataSubLocked: 'खाता केवल सत्यापित पड़ोसियों के लिए',
      placeOrderCta: 'ऑर्डर प्लेस करें (मुफ़्त 500मी पैदल डिलीवरी)',
      viewSmartCart: 'स्मार्ट कार्ट देखें',
      rateDeliveryTitle: 'अपनी 500मी पैदल डिलीवरी को रेटिंग दें',
      submitRating: 'रेटिंग भेजें',
    },
    parchi: {
      title: 'AI "पर्ची" स्कैनर (फ़ोटो से कार्ट)',
      subtitleGemini: 'Gemini Vision · हाथ से लिखी हिंदी और हिंग्लिश पर्ची पढ़ता है',
      subtitleLocal: 'स्मार्ट पर्ची OCR · तुरंत मल्टी-शॉप ऑटो-राउटिंग',
      uploadTitle: 'फ़ोटो अपलोड / खींचें',
      uploadSub: 'हाथ से लिखी राशन पर्ची की फ़ोटो लें',
      demoTitle: 'डेमो हस्तलिखित पर्ची आज़माएँ',
      demoSub: '2 सेकंड में तुरंत परीक्षण करें',
      demoPreviewHeader: 'हस्तलिखित पर्ची प्रीव्यू',
      uploadPreviewHeader: 'अपलोड की गई पर्ची',
      scanningText: 'हस्तलिखित राशन सूची पढ़ रहे हैं...',
      extractedHeader: 'पहचाने गए आइटम व ऑटो-राउटेड दुकानें',
      emptyTitle: 'किसी भी कागज़ की सूची को तुरंत किराना कार्ट में बदलें',
      emptyDesc: 'हाथ से लिखी पर्ची की फ़ोटो अपलोड करें या ऊपर डेमो पर्ची बटन दबाएँ।',
      totalLabel: 'स्कैन किए कार्ट का कुल',
      savesVsDark: 'डार्क-स्टोर ऐप्स से ₹60 की बचत',
      addAllCta: 'सभी स्कैन किए आइटम कार्ट में जोड़ें',
    },
    budget: {
      title: 'AI बजट बास्केट और कॉम्बो मेकर',
      tagline: 'आज क्या बनाएँ?',
      subtitle: 'अपना ₹ बजट और पसंद बताएँ — AI केवल उपलब्ध किराना सामान से कॉम्बो बनाएगा',
      expand: 'खोलें',
      collapse: 'बंद करें',
      placeholder: 'जैसे, ₹250 में डिनर या शाम की चाय-नाश्ता कॉम्बो',
      buildCta: 'बजट कॉम्बो बनाएँ',
      buildingCta: 'कॉम्बो बन रहा है...',
      quickCombosLabel: 'तुरंत कॉम्बो:',
      quickChips: [
        '₹150 शाम की चाय और नाश्ता',
        '₹300 सुबह का नाश्ता कॉम्बो',
        '₹500 साप्ताहिक किचन सामान',
      ],
      savesVsDark: 'डार्क-स्टोर ऐप्स से ₹60 की बचत',
      footerNote: 'पड़ोसी दुकानों में 100% उपलब्ध · ₹0 हैंडलिंग · ₹0 डिलीवरी · ₹0 सर्ज',
      addBundleCta: 'पूरा कॉम्बो कार्ट में जोड़ें',
    },
    merchant: {
      consoleSubtitle: 'दुकानदार संचालन कंसोल · मालिक:',
      pingChime: 'पिंग घंटी',
      testPing: 'टेस्ट पिंग',
      voiceAlerts: 'वॉइस अलर्ट',
      liveOpsTab: 'लाइव संचालन',
      orderHistoryTab: 'ऑर्डर इतिहास',
      kpiOrders: 'आज के ऑर्डर',
      kpiMargin: '100% मुनाफ़ा आपका',
      kpiMarginSub: '0% कमीशन · सीधा दुकानदार भुगतान',
      kpiPlan: 'SaaS प्लान',
      kpiPlanSub: 'फ़्लैट सब्सक्रिप्शन · असीमित ऑर्डर',
      kpiKhata: 'बकाया सत्यापित खाता',
      kpiRating: 'ग्राहक रेटिंग',
      incomingQueueTitle: 'लाइव ऑर्डर और ऑटो-बिलिंग कतार',
      incomingQueueSub: 'ग्राहक ऐप से तुरंत सिंक · बिना त्रुटि डिजिटल बिल',
      noOrdersYet: 'अभी इस दुकान पर कोई ऑर्डर नहीं आया है',
      goToCustomerApp: 'ग्राहक ऐप पर जाएँ',
      acceptAutoBill: 'स्वीकार करें और बिल बनाएँ',
      dispatchHelper: 'हेल्पर को पैदल भेजें (500मी)',
      markDelivered: 'डिलीवर चिह्नित करें',
      orderCompleted: 'ऑर्डर पूरा हुआ · ग्राहक ट्रैकर अपडेट हो गया',
      replayVoiceAlert: 'वॉइस अलर्ट दोबारा सुनें',
      restockAlertsTitle: 'उच्च-मांग रीस्टॉक अलर्ट',
      restockAlertsSub: '24 घंटे में खत्म होने वाले सामान की स्वतः पहचान',
      restockAll: 'सभी रीस्टॉक करें',
      orderDistributorWa: 'डिस्ट्रीब्यूटर को WhatsApp ऑर्डर',
      voiceStockTitle: 'AI वॉइस स्टॉक सिंक और 1-टैप इन्वेंट्री',
      voiceStockPlaceholder: 'बोलकर स्टॉक बदलें: जैसे, "अमूल दूध खत्म हो गया" या "ब्रेड आ गया"',
      updateStockCta: 'स्टॉक अपडेट करें',
      quickVoiceCommands: 'त्वरित वॉइस कमांड:',
      merchantStockChips: [
        'अमूल दूध खत्म हो गया',
        'ब्रेड स्टॉक में आ गया',
        'अमूल दूध स्टॉक में आ गया',
      ],
      inStock: 'उपलब्ध',
      outOfStock: 'स्टॉक खत्म',
      khataLedgerTitle: 'स्मार्ट खाता बही (केवल सत्यापित पड़ोसी)',
      khataLedgerSub: 'शून्य जोखिम: केवल सत्यापित पड़ोसियों को ही स्मार्ट खाता मिलता है',
      totalPending: 'कुल बकाया:',
      sendPoliteReminder: 'विनम्र AI WhatsApp रिमाइंडर भेजें',
      markPaid: 'भुगतान चिह्नित करें',
      paidCheck: 'चुकता ✓',
      highRiskBadge: 'उच्च जोखिम / असत्यापित → केवल COD',
      unverifiedTitle: 'गेस्ट / नए असत्यापित खाते',
      unverifiedDesc: 'AI धोखाधड़ी सुरक्षा असत्यापित ग्राहकों के लिए उधार खाता स्वतः रोकती है।',
      ratingsTitle: 'ग्राहक रेटिंग और प्रतिक्रिया',
      growthTitle: 'AI ग्रोथ और इनसाइट्स',
      growthSub: 'दुकानदार AI टूल्स · स्थानीय WhatsApp ऑफ़र, स्मार्ट रीस्टॉक और खाता सुरक्षा',
      promoTitle: 'AI लोकल WhatsApp ऑफ़र जनरेटर',
      promoSub: '500 मीटर के पड़ोसियों के लिए विनम्र ऑफ़र संदेश बनाएँ',
      promoTriggers: [
        'बारिश स्पेशल चाय-मैगी डील',
        'सुबह ताज़ा दूध अलर्ट',
        'वीकेंड आटा और तेल ऑफ़र',
      ],
      promoCustomPlaceholder: 'या अपना ऑफ़र लिखें (जैसे, आटा + तेल पर ₹15 छूट)',
      promoGenerate: 'ऑफ़र बनाएँ',
      promoShareWa: 'WhatsApp पर शेयर करें',
      smartRestockTitle: 'AI स्मार्ट रीस्टॉक अलर्ट',
      smartRestockSub: 'खत्म हुए सामान का लाइव AI विश्लेषण',
      markAllRestocked: 'सभी रीस्टॉक चिह्नित करें',
      allStocked: 'पूरा स्टॉक उपलब्ध ✓',
    },
    assistant: {
      modalTitleSuffix: 'नेचुरल ह्यूमन वॉइस AI',
      subtitleCustomer: 'आपका हिंदी शॉपिंग सहायक · ऑर्डर पक्का करने के लिए "हाँ कन्फर्म" बोलें',
      subtitleMerchant: 'आपका हिंदी दुकानदार सहायक · सहजता से बात करें',
      chooseVoice: 'AI वॉइस असिस्टेंट चुनें',
      hearVoice: 'आवाज़ सुनें',
      playingSample: 'आवाज़ चल रही है...',
      idleHint: 'लाइव कॉल शुरू करें या नीचे त्वरित वाक्य चुनें — हिंदी में ऑर्डर करें',
      connectingHint: 'कॉल कनेक्ट हो रही है...',
      speakingHint: 'बोल रहे हैं (कभी भी रोक सकते हैं)...',
      mutedHint: 'माइक म्यूट है · बोलने के लिए अनम्यूट करें',
      listeningHint: 'लाइव सुन रहे हैं · सामान बोलें या "ऑर्डर प्लेस कर दो" कहें',
      voiceOnlyListeningHint: 'वॉइस माइक सुन रहा है · सामान बोलें या "कन्फर्म" कहें',
      placingOrderHint: 'आपका ऑर्डर कन्फर्म और प्लेस हो रहा है...',
      errorHint: 'लाइव स्ट्रीम उपलब्ध नहीं — आप नीचे वॉइस माइक या त्वरित बटन उपयोग कर सकते हैं',
      startLiveCall: 'लाइव कॉल शुरू करें',
      voiceOrderMic: 'बोलकर ऑर्डर करें',
      stopListening: 'माइक रोकें',
      muteMic: 'म्यूट',
      unmuteMic: 'अनम्यूट',
      confirmPlaceOrder: 'ऑर्डर कन्फर्म और प्लेस करें',
      endCall: 'कॉल समाप्त करें',
      tryTalkingLabel: '1-टैप हिंदी परीक्षण वाक्य:',
      customerQuickChips: [
        '2 पैकेट अमूल दूध और 1 ब्रेड जोड़ दो',
        '1 टाटा नमक और 2 मैगी पैक जोड़ दो',
        'हाँ ठीक है, ऑर्डर प्लेस कर दो',
      ],
      merchantQuickChips: [
        'कल सुबह कौन-सा सामान रीस्टॉक करना चाहिए?',
        'रमेश जी को विनम्र खाता रिमाइंडर कैसे भेजें?',
        'आज पड़ोस की मांग का सारांश बताओ',
      ],
      youLabel: 'आप',
      inputPlaceholder: 'यहाँ लिखें या बोलें ("ऑर्डर प्लेस कर दो" कहकर कन्फर्म करें)...',
      sendBtn: 'भेजें',
      cartReadyPrefix: 'कार्ट तैयार:',
      orderPlacedToastTitle: 'AI असिस्टेंट द्वारा ऑर्डर प्लेस हो गया!',
      orderPlacedToastSub: 'लाइव डिलीवरी ट्रैकर पर आपका ऑर्डर खुल गया है।',
      emptyCartConfirmPrompt: 'कृपया पहले कम से कम एक आइटम जोड़ें — नीचे त्वरित बटन दबाएँ और फिर कन्फर्म कहें!',
      floatingCta: 'वॉइस AI',
    },
    footer: {
      tagline: 'जीरो-इन्वेंट्री क्विक कॉमर्स · 500 मीटर पैदल डिलीवरी',
      helpSupport: 'सहायता और सपोर्ट',
    },
  },

  'bn-IN': {
    nav: {
      brandSubtitle: 'জিরো-ইনভেন্টরি কুইক কমার্স · ৫০০ মিটার হাঁটা ডেলিভারি',
      customerTab: 'গ্রাহক অ্যাপ',
      customerShort: 'গ্রাহক',
      merchantTab: 'দোকানদার অ্যাপ',
      merchantShort: 'দোকানদার',
      economicsTab: 'ইউনিট ইকোনমিক্স',
      economicsShort: 'ইমপ্যাক্ট',
      aboutUs: 'আমাদের সম্পর্কে',
      help: 'সাহায্য',
      settings: 'সেটিংস',
      liveVoice: 'লাইভ ভয়েস',
      aiPowered: 'Gemini AI চালিত',
      aiLocal: 'লোকাল AI ইঞ্জিন',
      languageLabel: 'ভাষা',
    },
    customer: {
      heroKickerStores: '৫০০ মিটারের মধ্যে ৩টি পাড়ার মুদি দোকান',
      heroKickerFees: '₹0 ডেলিভারি ও হ্যান্ডলিং চার্জ',
      heroTitle: 'আপনার পাড়ার মুদি দোকান থেকে বাংলায় বলে বাজার অর্ডার করুন',
      scanParchiFull: 'বাজারের ফর্দ স্ক্যান করুন',
      scanParchiShort: 'ফর্দ স্ক্যান',
      voicePlaceholder: "বাংলায় বলুন বা লিখুন (যেমন, '২ আমুল দুধ, ১ পাউরুটি আর ১ আটা পাঠান')",
      listeningLabel: 'শুনছি',
      addViaAI: 'AI দিয়ে যোগ করুন',
      parsingLabel: 'বুঝছি...',
      tryDemoLabel: '১-ট্যাপ ডেমো চেষ্টা করুন:',
      voiceDemoChips: [
        '২ প্যাকেট আমুল দুধ, ১ পাউরুটি আর ১ আটা পাঠান',
        'চা পাতা, ২ পার্লে-জি আর ১ আমুল মাখন',
        '২ ম্যাগি প্যাক, ডিম আর সরষের তেল',
      ],
      orderConfirmedTitle: 'অর্ডার কনফার্ম হয়েছে',
      openMerchantView: 'দোকানদার ড্যাশবোর্ড খুলুন',
      trackWhatsApp: 'WhatsApp-এ ট্র্যাক / রিঅর্ডার করুন',
      dismiss: 'বন্ধ করুন',
      stepPlaced: 'অর্ডার প্লেস হয়েছে',
      stepPlacedSub: 'সাথে সাথে পাঠানো হয়েছে',
      stepAccepted: 'দোকান অ্যালার্ট পেয়েছে',
      stepAcceptedSub: 'অটো-বিল তৈরি',
      stepWalking: 'হেল্পার ৫০০ মি. হাঁটছে',
      stepWalkingSub: 'হেঁটে ডেলিভারি',
      stepDelivered: 'ডেলিভারি সম্পূর্ণ',
      stepDeliveredSub: 'আপনার দরজায়',
      currentStageSynced: 'বর্তমান ধাপ · লাইভ সিঙ্ক',
      catalogTitle: 'পাড়ার মুদি দোকানের ক্যাটালগ',
      catalogSubtitle: 'শর্মা কিরানা (১৮০মি), গুপ্তা জেনারেল (৩১০মি) ও প্যাটেল ডেইলি (৪৪০মি)-র লাইভ স্টক',
      searchPlaceholder: 'দুধ, আটা, চা খুঁজুন...',
      categories: {
        All: 'সবকিছু',
        'Dairy & Bread': 'দুধ ও পাউরুটি',
        Staples: 'চাল, ডাল ও আটা',
        'Snacks & Tea': 'চা ও স্ন্যাকস',
        'Daily Needs': 'নিত্যপ্রয়োজনীয়',
      },
      addBtn: '+ যোগ করুন',
      outOfStockNearby: 'কাছে স্টক নেই',
      availablePrefix: 'পাওয়া যাচ্ছে',
      routedPrefix: 'অটো-রাউটেড',
      smartCartTitle: 'স্মার্ট কার্ট ও AI রাউটার',
      smartCartEmptySub: 'সবচেয়ে কাছের দোকানে অটো-রাউট হয়',
      clearCart: 'মুছুন',
      basketEmptyTitle: 'আপনার ঝুড়ি খালি',
      basketEmptyDesc: 'উপরের ভয়েস চিপ ট্যাপ করুন বা ক্যাটালগ থেকে জিনিস যোগ করুন।',
      splitRouterActive: 'AI স্মার্ট স্প্লিট-রাউটার সক্রিয়',
      savingsHeader: 'পড়োশিমার্ট বনাম ডার্ক-স্টোর অ্যাপ',
      youSaveBanner: 'এই অর্ডারে আপনার ₹60 সাশ্রয়!',
      itemsMrp: 'পণ্যের MRP',
      handlingFee: 'হ্যান্ডলিং চার্জ',
      deliveryFee: 'ডেলিভারি চার্জ',
      surgeFee: 'সার্জ / বৃষ্টি চার্জ',
      totalLabel: 'মোট বিল',
      profileTitle: 'গ্রাহক ভেরিফিকেশন প্রোফাইল',
      paymentModeTitle: 'পেমেন্ট মাধ্যম',
      codTitle: 'ক্যাশ অন ডেলিভারি',
      codSub: 'দরজায় ক্যাশ / UPI',
      khataTitle: 'স্মার্ট খাতা (বাকি)',
      khataSubVerified: 'মাসিক পাড়ার খাতা',
      khataSubLocked: 'শুধুমাত্র ভেরিফায়েড প্রতিবেশীদের জন্য',
      placeOrderCta: 'অর্ডার প্লেস করুন (ফ্রি ৫০০মি হাঁটা ডেলিভারি)',
      viewSmartCart: 'স্মার্ট কার্ট দেখুন',
      rateDeliveryTitle: 'আপনার ৫০০মি ডেলিভারি রেট করুন',
      submitRating: 'রেটিং জমা দিন',
    },
    parchi: {
      title: 'AI "ফর্দ" স্ক্যানার (ফটো থেকে কার্ট)',
      subtitleGemini: 'Gemini Vision · হাতে লেখা বাংলা, হিন্দি ও ইংরেজি ফর্দ পড়ে',
      subtitleLocal: 'স্মার্ট ফর্দ OCR · তাৎক্ষণিক মাল্টি-শপ রাউটিং',
      uploadTitle: 'ফটো আপলোড / তুলুন',
      uploadSub: 'হাতে লেখা বাজারের ফর্দের ছবি তুলুন',
      demoTitle: 'ডেমো হাতে লেখা ফর্দ দেখুন',
      demoSub: '২ সেকেন্ডে ঝটপট টেস্ট করুন',
      demoPreviewHeader: 'হাতে লেখা ফর্দের প্রিভিউ',
      uploadPreviewHeader: 'আপলোড করা ফর্দের ছবি',
      scanningText: 'হাতে লেখা তালিকা পড়া হচ্ছে...',
      extractedHeader: 'শনাক্তকৃত পণ্য ও অটো-রাউটেড দোকান',
      emptyTitle: 'যেকোনো কাগজের ফর্দকে নিমেষে কার্টে পরিণত করুন',
      emptyDesc: 'হাতে লেখা ফর্দের ছবি আপলোড করুন অথবা উপরের ডেমো বাটনে ট্যাপ করুন।',
      totalLabel: 'স্ক্যান করা ঝুড়ির মোট',
      savesVsDark: 'ডার্ক-স্টোর অ্যাপের চেয়ে ₹60 সাশ্রয়',
      addAllCta: 'সব স্ক্যান করা পণ্য কার্টে যোগ করুন',
    },
    budget: {
      title: 'AI বাজেট বাস্কেট ও কম্বো মেকার',
      tagline: 'আজ কী বানাবেন?',
      subtitle: 'আপনার ₹ বাজেট বলুন — AI কাছের দোকানের ইন-স্টক পণ্য দিয়ে কম্বো সাজিয়ে দেবে',
      expand: 'খুলুন',
      collapse: 'গুটিয়ে নিন',
      placeholder: 'যেমন, ₹250-এ ডিনার বা বিকেলের চা-নাস্তা কম্বো',
      buildCta: 'বাজেট কম্বো বানান',
      buildingCta: 'কম্বো তৈরি হচ্ছে...',
      quickCombosLabel: 'কুইক কম্বো:',
      quickChips: [
        '₹150 বিকেলের চা ও নাস্তা',
        '₹300 সকালের জলখাবার কম্বো',
        '₹500 সাপ্তাহিক রান্নাঘরের বাজার',
      ],
      savesVsDark: 'ডার্ক-স্টোর অ্যাপের চেয়ে ₹60 সাশ্রয়',
      footerNote: 'কাছের দোকানে ১০০% ইন-স্টক · ₹0 হ্যান্ডলিং · ₹0 ডেলিভারি · ₹0 সার্জ',
      addBundleCta: 'পুরো কম্বো কার্টে যোগ করুন',
    },
    merchant: {
      consoleSubtitle: 'দোকানদার কনসোল · মালিক:',
      pingChime: 'পিং ঘণ্টা',
      testPing: 'টেস্ট পিং',
      voiceAlerts: 'ভয়েস অ্যালার্ট',
      liveOpsTab: 'লাইভ অপারেশন',
      orderHistoryTab: 'অর্ডার হিস্ট্রি',
      kpiOrders: 'আজকের অর্ডার',
      kpiMargin: '১০০% লাভ আপনার',
      kpiMarginSub: '০% কমিশন · সরাসরি দোকানদারের আয়',
      kpiPlan: 'SaaS প্ল্যান',
      kpiPlanSub: 'ফ্ল্যাট সাবস্ক্রিপশন · আনলিমিটেড অর্ডার',
      kpiKhata: 'বকেয়া ভেরিফায়েড খাতা',
      kpiRating: 'গ্রাহক রেটিং',
      incomingQueueTitle: 'লাইভ অর্ডার ও অটো-বিলিং কিউ',
      incomingQueueSub: 'গ্রাহক অ্যাপ থেকে সাথে সাথে সিঙ্ক · নির্ভুল ডিজিটাল বিল',
      noOrdersYet: 'এখনও এই দোকানে কোনো অর্ডার আসেনি',
      goToCustomerApp: 'গ্রাহক অ্যাপে যান',
      acceptAutoBill: 'গ্রহণ করুন ও অটো-বিল',
      dispatchHelper: 'হেল্পারকে হেঁটে পাঠান (৫০০মি)',
      markDelivered: 'ডেলিভারি সম্পন্ন চিহ্নিত করুন',
      orderCompleted: 'অর্ডার সম্পূর্ণ · গ্রাহক ট্র্যাকার আপডেট হয়েছে',
      replayVoiceAlert: 'ভয়েস অ্যালার্ট আবার শুনুন',
      restockAlertsTitle: 'হাই-ডিমান্ড রিস্টক অ্যালার্ট',
      restockAlertsSub: '২৪ ঘণ্টার মধ্যে শেষ হয়ে যাওয়া পণ্যের তালিকা',
      restockAll: 'সব রিস্টক করুন',
      orderDistributorWa: 'ডিস্ট্রিবিউটরকে WhatsApp অর্ডার',
      voiceStockTitle: 'AI ভয়েস স্টক সিঙ্ক ও ১-ট্যাপ ইনভেন্টরি',
      voiceStockPlaceholder: 'বলে স্টক আপডেট করুন: যেমন, "আমুল দুধ শেষ হয়ে গেছে"',
      updateStockCta: 'স্টক আপডেট করুন',
      quickVoiceCommands: 'কুইক ভয়েস কমান্ড:',
      merchantStockChips: [
        'আমুল দুধ শেষ হয়ে গেছে',
        'পাউরুটি স্টকে এসেছে',
        'আমুল দুধ স্টকে এসেছে',
      ],
      inStock: 'স্টকে আছে',
      outOfStock: 'স্টক শেষ',
      khataLedgerTitle: 'স্মার্ট খাতা লেজার (শুধুমাত্র ভেরিফায়েড প্রতিবেশী)',
      khataLedgerSub: 'শূন্য ঝুঁকি: শুধুমাত্র ভেরিফায়েড প্রতিবেশীরাই স্মার্ট খাতা পান',
      totalPending: 'মোট বকেয়া:',
      sendPoliteReminder: 'ভদ্র AI WhatsApp রিমাইন্ডার পাঠান',
      markPaid: 'পরিশোধিত চিহ্নিত করুন',
      paidCheck: 'পরিশোধিত ✓',
      highRiskBadge: 'উচ্চ ঝুঁকি / আনভেরিফায়েড → শুধুমাত্র COD',
      unverifiedTitle: 'গেস্ট / নতুন আনভেরিফায়েড অ্যাকাউন্ট',
      unverifiedDesc: 'AI জালিয়াতি সুরক্ষা আনভেরিফায়েড ক্রেতাদের বাকি খাতা স্বয়ংক্রিয়ভাবে বন্ধ রাখে।',
      ratingsTitle: 'গ্রাহক রেটিং ও মতামত',
      growthTitle: 'AI গ্রোথ ও ইনসাইটস',
      growthSub: 'দোকানদারের AI টুলস · লোকাল WhatsApp অফার, স্মার্ট রিস্টক ও খাতা সুরক্ষা',
      promoTitle: 'AI লোকাল WhatsApp অফার জেনারেটর',
      promoSub: '৫০০ মিটারের প্রতিবেশীদের জন্য সুন্দর বাংলা অফার তৈরি করুন',
      promoTriggers: [
        'বৃষ্টির দিনের চা-ম্যাগি ডিল',
        'সকালের তাজা দুধ অ্যালার্ট',
        'উইকেন্ড আটা ও তেল অফার',
      ],
      promoCustomPlaceholder: 'অথবা নিজের অফার লিখুন (যেমন, আটা + তেলে ₹15 ছাড়)',
      promoGenerate: 'অফার বানান',
      promoShareWa: 'WhatsApp-এ শেয়ার করুন',
      smartRestockTitle: 'AI স্মার্ট রিস্টক অ্যালার্ট',
      smartRestockSub: 'স্টক শেষ হওয়া পণ্যের লাইভ AI বিশ্লেষণ',
      markAllRestocked: 'সব রিস্টকড চিহ্নিত করুন',
      allStocked: 'সব পণ্য স্টকে আছে ✓',
    },
    assistant: {
      modalTitleSuffix: 'ন্যাচারাল হিউম্যান ভয়েস AI',
      subtitleCustomer: 'আপনার বাংলা শপিং সহকারী · অর্ডার পাকা করতে "কনফার্ম" বলুন',
      subtitleMerchant: 'আপনার বাংলা দোকানদার সহকারী · স্বাভাবিকভাবে কথা বলুন',
      chooseVoice: 'AI ভয়েস অ্যাসিস্ট্যান্ট বেছে নিন',
      hearVoice: 'কণ্ঠ শুনুন',
      playingSample: 'নমুনা চলছে...',
      idleHint: 'লাইভ কল শুরু করুন বা নিচের কুইক বাটনে ট্যাপ করে বাংলায় অর্ডার করুন',
      connectingHint: 'কল সংযুক্ত হচ্ছে...',
      speakingHint: 'কথা বলছে (যেকোনো সময় থামাতে পারেন)...',
      mutedHint: 'মাইক মিউট আছে · কথা বলতে আনমিউট করুন',
      listeningHint: 'লাইভ শুনছি · পণ্যের নাম বলুন বা "অর্ডার কনফার্ম করুন" বলুন',
      voiceOnlyListeningHint: 'ভয়েস মাইক শুনছে · বাজারের জিনিস বলুন বা "কনফার্ম" বলুন',
      placingOrderHint: 'আপনার অর্ডার কনফার্ম ও প্লেস করা হচ্ছে...',
      errorHint: 'লাইভ স্ট্রিম বন্ধ — নিচের ভয়েস মাইক বা কুইক বাটন ব্যবহার করুন',
      startLiveCall: 'লাইভ কল শুরু করুন',
      voiceOrderMic: 'বলে অর্ডার করুন',
      stopListening: 'মাইক থামান',
      muteMic: 'মিউট',
      unmuteMic: 'আনমিউট',
      confirmPlaceOrder: 'অর্ডার কনফার্ম ও প্লেস করুন',
      endCall: 'কল শেষ করুন',
      tryTalkingLabel: '১-ট্যাপ বাংলা টেস্ট বাক্য:',
      customerQuickChips: [
        '২ প্যাকেট আমুল দুধ আর ১ পাউরুটি যোগ করুন',
        '১ টাটা নুন আর ২ ম্যাগি প্যাক যোগ করুন',
        'হ্যাঁ ঠিক আছে, অর্ডার প্লেস করুন',
      ],
      merchantQuickChips: [
        'আগামীকাল সকালে কোন জিনিসগুলো রিস্টক করব?',
        'রমেশ বাবুকে ভদ্র খাতা রিমাইন্ডার কীভাবে পাঠাব?',
        'আজকের পাড়ার চাহিদার সারসংক্ষেপ বলুন',
      ],
      youLabel: 'আপনি',
      inputPlaceholder: 'এখানে লিখুন বা বলুন ("অর্ডার প্লেস করুন" বলে কনফার্ম করুন)...',
      sendBtn: 'পাঠান',
      cartReadyPrefix: 'কার্ট প্রস্তুত:',
      orderPlacedToastTitle: 'AI অ্যাসিস্ট্যান্টের মাধ্যমে অর্ডার প্লেস হয়েছে!',
      orderPlacedToastSub: 'লাইভ ডেলিভারি ট্র্যাকারে আপনার অর্ডার খোলা হয়েছে।',
      emptyCartConfirmPrompt: 'অনুগ্রহ করে প্রথমে অন্তত একটি পণ্য যোগ করুন — নিচের কুইক বাটনে ট্যাপ করে তারপর কনফার্ম বলুন!',
      floatingCta: 'ভয়েস AI',
    },
    footer: {
      tagline: 'জিরো-ইনভেন্টরি কুইক কমার্স · ৫০০ মিটার পাড়ার হাঁটা ডেলিভারি',
      helpSupport: 'সাহায্য ও সাপোর্ট',
    },
  },

  'mr-IN': {
    nav: {
      brandSubtitle: 'झिरो-इन्व्हेंटरी क्विक कॉमर्स · ५०० मीटर पायी डिलिव्हरी',
      customerTab: 'ग्राहक अ‍ॅप',
      customerShort: 'ग्राहक',
      merchantTab: 'दुकानदार अ‍ॅप',
      merchantShort: 'दुकानदार',
      economicsTab: 'युनिट इकॉनॉमिक्स',
      economicsShort: 'इम्पॅक्ट',
      aboutUs: 'आमच्याबद्दल',
      help: 'मदत',
      settings: 'सेटिंग्ज',
      liveVoice: 'लाइव्ह व्हॉइस',
      aiPowered: 'Gemini AI संचालित',
      aiLocal: 'लोकल AI इंजिन',
      languageLabel: 'भाषा',
    },
    customer: {
      heroKickerStores: '५०० मीटरमध्ये ३ शेजारील किराणा दुकाने',
      heroKickerFees: '₹0 डिलिव्हरी व हँडलिंग शुल्क',
      heroTitle: 'तुमच्या शेजारच्या किराणा दुकानातून मराठीत बोलून किराणा मागवा',
      scanParchiFull: 'किराणा चिठ्ठी स्कॅन करा',
      scanParchiShort: 'चिठ्ठी स्कॅन',
      voicePlaceholder: "मराठीत बोला किंवा लिहा (उदा. '२ अमूल दूध, १ ब्रेड आणि १ आटा पाठवा')",
      listeningLabel: 'ऐकत आहोत',
      addViaAI: 'AI ने जोडा',
      parsingLabel: 'समजत आहोत...',
      tryDemoLabel: '१-टॅप डेमो करून पहा:',
      voiceDemoChips: [
        '२ पॅकेट अमूल दूध, १ ब्रेड आणि १ आटा पाठवा',
        'चहा पावडर, २ पार्ले-जी आणि १ अमूल लोणी',
        '२ मॅगी पॅक, अंडी आणि मोहरीचे तेल',
      ],
      orderConfirmedTitle: 'ऑर्डर कन्फर्म झाली',
      openMerchantView: 'दुकानदार डॅशबोर्ड उघडा',
      trackWhatsApp: 'WhatsApp वर ट्रॅक / रीऑर्डर करा',
      dismiss: 'बंद करा',
      stepPlaced: 'ऑर्डर प्लेस झाली',
      stepPlacedSub: 'त्वरित पाठवली',
      stepAccepted: 'दुकानाला सूचना मिळाली',
      stepAcceptedSub: 'ऑटो-बिल तयार',
      stepWalking: 'हेल्पर ५००मी पायी येत आहे',
      stepWalkingSub: 'पायी डिलिव्हरी',
      stepDelivered: 'डिलिव्हर झाले',
      stepDeliveredSub: 'तुमच्या दारात',
      currentStageSynced: 'सध्याची स्थिती · लाइव्ह सिंक',
      catalogTitle: 'शेजारील किराणा कॅटलॉग',
      catalogSubtitle: 'शर्मा किराणा (१८०मी), गुप्ता जनरल (३१०मी) आणि पटेल डेली (४४०मी) यांचा लाइव्ह स्टॉक',
      searchPlaceholder: 'दूध, पीठ, चहा शोधा...',
      categories: {
        All: 'सर्व',
        'Dairy & Bread': 'दूध व ब्रेड',
        Staples: 'धान्य व पीठ',
        'Snacks & Tea': 'चहा व स्नॅक्स',
        'Daily Needs': 'दैनंदिन गरजा',
      },
      addBtn: '+ जोडा',
      outOfStockNearby: 'जवळपास स्टॉक नाही',
      availablePrefix: 'उपलब्ध',
      routedPrefix: 'ऑटो-राउटेड',
      smartCartTitle: 'स्मार्ट कार्ट व AI राउटर',
      smartCartEmptySub: 'सर्वात जवळच्या दुकानातून ऑटो-राउट होते',
      clearCart: 'रिकामे करा',
      basketEmptyTitle: 'तुमची टोपली रिकामी आहे',
      basketEmptyDesc: 'वरील व्हॉइस चिप टॅप करा किंवा कॅटलॉगमधून वस्तू जोडा.',
      splitRouterActive: 'AI स्मार्ट स्प्लिट-राउटर सक्रिय',
      savingsHeader: 'पडोसीमार्ट विरुद्ध डार्क-स्टोअर अ‍ॅप्स',
      youSaveBanner: 'या ऑर्डरवर थेट ₹60 ची बचत!',
      itemsMrp: 'वस्तूंची MRP',
      handlingFee: 'हँडलिंग शुल्क',
      deliveryFee: 'डिलिव्हरी शुल्क',
      surgeFee: 'सर्ज / पाऊस शुल्क',
      totalLabel: 'एकूण बिल',
      profileTitle: 'ग्राहक पडताळणी प्रोफाइल',
      paymentModeTitle: 'पेमेंट पद्धत',
      codTitle: 'कॅश ऑन डिलिव्हरी',
      codSub: 'दारावर रोख / UPI',
      khataTitle: 'स्मार्ट खाते (उधार)',
      khataSubVerified: 'मासिक शेजारी खाते',
      khataSubLocked: 'खाते फक्त पडताळलेल्या शेजाऱ्यांसाठी',
      placeOrderCta: 'ऑर्डर प्लेस करा (मोफत ५००मी पायी डिलिव्हरी)',
      viewSmartCart: 'स्मार्ट कार्ट पहा',
      rateDeliveryTitle: 'तुमच्या ५००मी डिलिव्हरीला रेटिंग द्या',
      submitRating: 'रेटिंग पाठवा',
    },
    parchi: {
      title: 'AI "चिठ्ठी" स्कॅनर (फोटो ते कार्ट)',
      subtitleGemini: 'Gemini Vision · हाताने लिहिलेली मराठी, हिंदी व इंग्लिश चिठ्ठी वाचते',
      subtitleLocal: 'स्मार्ट चिठ्ठी OCR · त्वरित मल्टी-शॉप राउटिंग',
      uploadTitle: 'फोटो अपलोड / काढा',
      uploadSub: 'हाताने लिहिलेल्या किराणा चिठ्ठीचा फोटो काढा',
      demoTitle: 'डेमो हस्तलिखित चिठ्ठी पहा',
      demoSub: '२ सेकंदात त्वरित चाचणी करा',
      demoPreviewHeader: 'हस्तलिखित चिठ्ठी प्रीव्ह्यू',
      uploadPreviewHeader: 'अपलोड केलेली चिठ्ठी',
      scanningText: 'हस्तलिखित किराणा यादी वाचत आहोत...',
      extractedHeader: 'ओळखलेल्या वस्तू व ऑटो-राउटेड दुकाने',
      emptyTitle: 'कोणतीही कागदी यादी क्षणार्धात किराणा कार्टमध्ये रूपांतरित करा',
      emptyDesc: 'हाताने लिहिलेल्या चिठ्ठीचा फोटो अपलोड करा किंवा वरील डेमो बटण दाबा.',
      totalLabel: 'स्कॅन केलेल्या कार्टची एकूण रक्कम',
      savesVsDark: 'डार्क-स्टोअर अ‍ॅप्सपेक्षा ₹60 बचत',
      addAllCta: 'सर्व स्कॅन केलेल्या वस्तू कार्टमध्ये जोडा',
    },
    budget: {
      title: 'AI बजेट बास्केट व कॉम्बो मेकर',
      tagline: 'आज काय बनवायचे?',
      subtitle: 'तुमचे ₹ बजेट सांगा — AI जवळच्या दुकानातील उपलब्ध वस्तूंमधून कॉम्बो तयार करेल',
      expand: 'उघडा',
      collapse: 'बंद करा',
      placeholder: 'उदा. ₹250 मध्ये रात्रीचे जेवण किंवा संध्याकाळचा चहा-नाश्ता कॉम्बो',
      buildCta: 'बजेट कॉम्बो बनवा',
      buildingCta: 'कॉम्बो तयार होत आहे...',
      quickCombosLabel: 'झटपट कॉम्बो:',
      quickChips: [
        '₹150 संध्याकाळचा चहा व नाश्ता',
        '₹300 सकाळचा नाश्ता कॉम्बो',
        '₹500 साप्ताहिक स्वयंपाकघर सामान',
      ],
      savesVsDark: 'डार्क-स्टोअर अ‍ॅप्सपेक्षा ₹60 बचत',
      footerNote: 'जवळच्या दुकानात १००% उपलब्ध · ₹0 हँडलिंग · ₹0 डिलिव्हरी · ₹0 सर्ज',
      addBundleCta: 'संपूर्ण कॉम्बो कार्टमध्ये जोडा',
    },
    merchant: {
      consoleSubtitle: 'दुकानदार संचालन कन्सोल · मालक:',
      pingChime: 'पिंग घंटा',
      testPing: 'टेस्ट पिंग',
      voiceAlerts: 'व्हॉइस अलर्ट',
      liveOpsTab: 'लाइव्ह ऑपरेशन्स',
      orderHistoryTab: 'ऑर्डर इतिहास',
      kpiOrders: 'आजच्या ऑर्डर्स',
      kpiMargin: '१००% नफा तुमचा',
      kpiMarginSub: '०% कमिशन · थेट दुकानदार उत्पन्न',
      kpiPlan: 'SaaS प्लॅन',
      kpiPlanSub: 'फ्लॅट सबस्क्रिप्शन · अमर्याद ऑर्डर्स',
      kpiKhata: 'थकीत पडताळलेले खाते',
      kpiRating: 'ग्राहक रेटिंग',
      incomingQueueTitle: 'लाइव्ह ऑर्डर्स व ऑटो-बिलिंग रांग',
      incomingQueueSub: 'ग्राहक अ‍ॅपवरून त्वरित सिंक · अचूक डिजिटल बिल',
      noOrdersYet: 'अद्याप या दुकानात कोणतीही ऑर्डर आलेली नाही',
      goToCustomerApp: 'ग्राहक अ‍ॅपवर जा',
      acceptAutoBill: 'स्वीकारा व ऑटो-बिल करा',
      dispatchHelper: 'हेल्परला पायी पाठवा (५००मी)',
      markDelivered: 'डिलिव्हर झाल्याचे चिन्हांकित करा',
      orderCompleted: 'ऑर्डर पूर्ण · ग्राहक ट्रॅकर अपडेट झाला',
      replayVoiceAlert: 'व्हॉइस अलर्ट पुन्हा ऐका',
      restockAlertsTitle: 'हाय-डिमांड रीस्टॉक अलर्ट',
      restockAlertsSub: '२४ तासांत संपणाऱ्या वस्तूंची स्वयंचलित यादी',
      restockAll: 'सर्व रीस्टॉक करा',
      orderDistributorWa: 'डिस्ट्रिब्युटरला WhatsApp ऑर्डर',
      voiceStockTitle: 'AI व्हॉइस स्टॉक सिंक व १-टॅप इन्व्हेंटरी',
      voiceStockPlaceholder: 'बोलून स्टॉक अपडेट करा: उदा., "अमूल दूध संपले आहे"',
      updateStockCta: 'स्टॉक अपडेट करा',
      quickVoiceCommands: 'त्वरित व्हॉइस कमांड्स:',
      merchantStockChips: [
        'अमूल दूध संपले आहे',
        'ब्रेड स्टॉकमध्ये आला आहे',
        'अमूल दूध स्टॉकमध्ये आला आहे',
      ],
      inStock: 'उपलब्ध',
      outOfStock: 'स्टॉक संपला',
      khataLedgerTitle: 'स्मार्ट खाते वही (फक्त पडताळलेले शेजारी)',
      khataLedgerSub: 'शून्य जोखीम: फक्त पडताळलेल्या शेजाऱ्यांनाच स्मार्ट खाते मिळते',
      totalPending: 'एकूण थकबाकी:',
      sendPoliteReminder: 'नम्र AI WhatsApp रिमाइंडर पाठवा',
      markPaid: 'भरले म्हणून चिन्हांकित करा',
      paidCheck: 'पूर्ण ✓',
      highRiskBadge: 'उच्च जोखीम / अपडताळित → फक्त COD',
      unverifiedTitle: 'गेस्ट / नवीन अपडताळित खाती',
      unverifiedDesc: 'AI फसवणूक संरक्षण अपडताळित ग्राहकांसाठी उधार खाते आपोआप बंद ठेवते.',
      ratingsTitle: 'ग्राहक रेटिंग व अभिप्राय',
      growthTitle: 'AI ग्रोथ व इनसाइट्स',
      growthSub: 'दुकानदार AI साधने · स्थानिक WhatsApp ऑफर्स, स्मार्ट रीस्टॉक व खाते सुरक्षा',
      promoTitle: 'AI लोकल WhatsApp ऑफर जनरेटर',
      promoSub: '५०० मीटरमधील शेजाऱ्यांसाठी नम्र मराठी ऑफर तयार करा',
      promoTriggers: [
        'पावसाळा स्पेशल चहा-मॅगी डील',
        'सकाळचे ताजे दूध अलर्ट',
        'वीकेंड पीठ व तेल ऑफर',
      ],
      promoCustomPlaceholder: 'किंवा स्वतःची ऑफर लिहा (उदा. पीठ + तेलावर ₹15 सूट)',
      promoGenerate: 'ऑफर तयार करा',
      promoShareWa: 'WhatsApp वर शेअर करा',
      smartRestockTitle: 'AI स्मार्ट रीस्टॉक अलर्ट',
      smartRestockSub: 'संपलेल्या वस्तूंचे लाइव्ह AI विश्लेषण',
      markAllRestocked: 'सर्व रीस्टॉक चिन्हांकित करा',
      allStocked: 'सर्व वस्तू उपलब्ध ✓',
    },
    assistant: {
      modalTitleSuffix: 'नॅचरल ह्युमन व्हॉइस AI',
      subtitleCustomer: 'तुमचा मराठी शॉपिंग सहाय्यक · ऑर्डर पक्की करण्यासाठी "कन्फर्म" बोला',
      subtitleMerchant: 'तुमचा मराठी दुकानदार सहाय्यक · सहजतेने बोला',
      chooseVoice: 'AI व्हॉइस असिस्टंट निवडा',
      hearVoice: 'आवाज ऐका',
      playingSample: 'आवाज सुरू आहे...',
      idleHint: 'लाइव्ह कॉल सुरू करा किंवा खालील झटपट बटणावर टॅप करून मराठीत ऑर्डर करा',
      connectingHint: 'कॉल जोडला जात आहे...',
      speakingHint: 'बोलत आहे (कधीही थांबवू शकता)...',
      mutedHint: 'माइक म्यूट आहे · बोलण्यासाठी अनम्यूट करा',
      listeningHint: 'लाइव्ह ऐकत आहे · वस्तू सांगा किंवा "ऑर्डर प्लेस करा" म्हणा',
      voiceOnlyListeningHint: 'व्हॉइस माइक ऐकत आहे · वस्तू सांगा किंवा "कन्फर्म" म्हणा',
      placingOrderHint: 'तुमची ऑर्डर कन्फर्म व प्लेस होत आहे...',
      errorHint: 'लाइव्ह स्ट्रीम उपलब्ध नाही — खालील व्हॉइस माइक किंवा झटपट बटणे वापरा',
      startLiveCall: 'लाइव्ह कॉल सुरू करा',
      voiceOrderMic: 'बोलून ऑर्डर करा',
      stopListening: 'माइक थांबवा',
      muteMic: 'म्यूट',
      unmuteMic: 'अनम्यूट',
      confirmPlaceOrder: 'ऑर्डर कन्फर्म व प्लेस करा',
      endCall: 'कॉल बंद करा',
      tryTalkingLabel: '१-टॅप मराठी चाचणी वाक्ये:',
      customerQuickChips: [
        '२ पॅकेट अमूल दूध आणि १ ब्रेड जोडा',
        '१ टाटा मीठ आणि २ मॅगी पॅक जोडा',
        'हो ठीक आहे, ऑर्डर प्लेस करा',
      ],
      merchantQuickChips: [
        'उद्या सकाळी कोणत्या वस्तू रीस्टॉक कराव्या?',
        'रमेशजींना नम्र खाते रिमाइंडर कसा पाठवायचा?',
        'आजच्या शेजारील मागणीचा सारांश सांगा',
      ],
      youLabel: 'तुम्ही',
      inputPlaceholder: 'येथे लिहा किंवा बोला ("ऑर्डर प्लेस करा" म्हणून कन्फर्म करा)...',
      sendBtn: 'पाठवा',
      cartReadyPrefix: 'कार्ट तयार:',
      orderPlacedToastTitle: 'AI असिस्टंटद्वारे ऑर्डर प्लेस झाली!',
      orderPlacedToastSub: 'लाइव्ह डिलिव्हरी ट्रॅकरवर तुमची ऑर्डर उघडली आहे.',
      emptyCartConfirmPrompt: 'कृपया आधी किमान एक वस्तू जोडा — खालील झटपट बटण दाबा आणि नंतर कन्फर्म बोला!',
      floatingCta: 'व्हॉइस AI',
    },
    footer: {
      tagline: 'झिरो-इन्व्हेंटरी क्विक कॉमर्स · ५०० मीटर शेजारील पायी डिलिव्हरी',
      helpSupport: 'मदत व सपोर्ट',
    },
  },
};

export function getAssistantOrderConfirmationLine(
  language: AppLanguage,
  orderId: string,
): string {
  switch (language) {
    case 'en-IN':
      return `Done! Your order ${orderId} has been placed and will be delivered in 10 minutes.`;
    case 'hi-Latn':
      return `Done! Aapka order ${orderId} place ho gaya hai, 10 minute mein delivery mil jayegi.`;
    case 'hi-IN':
      return `हो गया! आपका ऑर्डर ${orderId} प्लेस हो गया है, 10 मिनट में डिलीवरी मिल जाएगी।`;
    case 'bn-IN':
      return `হয়ে গেছে! আপনার অর্ডার ${orderId} প্লেস হয়ে গেছে, ১০ মিনিটের মধ্যে ডেলিভারি পেয়ে যাবেন।`;
    case 'mr-IN':
      return `झाले! तुमची ऑर्डर ${orderId} प्लेस झाली आहे, १० मिनिटांत डिलिव्हरी मिळेल.`;
  }
}

export function getAssistantGreetingSample(
  language: AppLanguage,
  personaName: string,
): string {
  switch (language) {
    case 'en-IN':
      return `Hello! I am ${personaName} from PadosiMart. Tell me what groceries you need today and I will get them delivered in 10 minutes.`;
    case 'hi-Latn':
      return `Namaste ji! Main ${personaName} bol raha hoon PadosiMart se. Bataiye, aaj aapke ghar ke liye kya-kya mangwana hai?`;
    case 'hi-IN':
      return `नमस्ते जी! मैं ${personaName} बोल रहा हूँ पड़ोसीमार्ट से। बताइए, आज आपके घर के लिए क्या-क्या मँगवाना है?`;
    case 'bn-IN':
      return `নমস্কার! আমি পড়োশিমার্ট থেকে ${personaName} বলছি। বলুন, আজ আপনার বাড়ির জন্য কী কী বাজার লাগবে?`;
    case 'mr-IN':
      return `नमस्कार! मी पडोसीमार्टमधून ${personaName} बोलत आहे. सांगा, आज तुमच्या घरासाठी कोणता किराणा मागवायचा आहे?`;
  }
}

export function getSpeechLangForAppLanguage(language: AppLanguage): SpeechLang {
  const opt = LANGUAGE_OPTIONS.find((l) => l.code === language);
  return opt?.speechLang ?? 'en-IN';
}

export function getVoiceVerificationReadback(
  language: AppLanguage,
  itemCount: number,
  totalAmount: number,
  pin: string,
  itemizedBillSummary?: string,
): string {
  const billDetails = itemizedBillSummary?.trim();
  const pinLen = pin.length;
  switch (language) {
    case 'en-IN':
      return billDetails
        ? `Quick bill check: ${billDetails}, total ${totalAmount} rupees with zero delivery fee. Please speak your ${pinLen}-digit Voice PIN ${pin} or tap it on screen to confirm!`
        : `Your ${itemCount} item${itemCount > 1 ? 's' : ''} total ${totalAmount} rupees with zero delivery fee. Please speak your ${pinLen}-digit Voice PIN ${pin} or tap it on screen to confirm!`;
    case 'hi-Latn':
      return billDetails
        ? `Bilkul ji! Aapka bill hai: ${billDetails}, kul ${totalAmount} rupaye zero delivery fee ke saath. Order confirm karne ke liye apna ${pinLen}-digit Voice PIN ${pin} bolein ya screen par dabayein.`
        : `Bilkul ji! Aapke ${itemCount} items ka kul total ${totalAmount} rupaye hai. Order confirm karne ke liye apna ${pinLen}-digit Voice PIN ${pin} bolein ya screen par dabayein.`;
    case 'hi-IN':
      return billDetails
        ? `बिल्कुल जी! आपका बिल है: ${billDetails}, कुल ${totalAmount} रुपये ज़ीरो डिलीवरी फी के साथ। ऑर्डर पक्का करने के लिए अपना ${pinLen}-डिजिट वॉइस पिन ${pin} बोलिए या स्क्रीन पर दबाइए।`
        : `बिल्कुल जी! आपके ${itemCount} आइटम का कुल बिल ${totalAmount} रुपये है। ऑर्डर पक्का करने के लिए अपना ${pinLen}-डिजिट वॉइस पिन ${pin} बोलिए या स्क्रीन पर दबाइए।`;
    case 'bn-IN':
      return billDetails
        ? `নিশ্চয়ই! আপনার বিল হলো: ${billDetails}, মোট ${totalAmount} টাকা জিরো ডেলিভারি চার্জ। অর্ডার কনফার্ম করতে আপনার ${pinLen}-সংখ্যার ভয়েস পিন ${pin} বলুন অথবা স্ক্রিনে চাপুন।`
        : `নিশ্চয়ই! আপনার ${itemCount}টি আইটেমের মোট বিল ${totalAmount} টাকা। অর্ডার কনফার্ম করতে আপনার ${pinLen}-সংখ্যার ভয়েস পিন ${pin} বলুন অথবা স্ক্রিনে চাপুন।`;
    case 'mr-IN':
      return billDetails
        ? `नक्कीच! तुमचे बिल आहे: ${billDetails}, एकूण ${totalAmount} रुपये झिरो डिलिव्हरी चार्जसह. ऑर्डर कन्फर्म करण्यासाठी तुमचा ${pinLen}-अंकी व्हॉइस पिन ${pin} बोला किंवा स्क्रीनवर दाबा.`
        : `नक्कीच! तुमच्या ${itemCount} वस्तूंचे एकूण बिल ${totalAmount} रुपये आहे. ऑर्डर कन्फर्म करण्यासाठी तुमचा ${pinLen}-अंकी व्हॉइस पिन ${pin} बोला किंवा स्क्रीनवर दाबा.`;
  }
}

export function getVoiceVerifiedConfirmationLine(
  language: AppLanguage,
  _orderId: string,
): string {
  switch (language) {
    case 'en-IN':
      return `PIN verified! Your order has been placed and our delivery partner is heading out right now!`;
    case 'hi-Latn':
      return `PIN verify ho gaya! Aapka order place ho chuka hai, delivery partner nikal raha hai.`;
    case 'hi-IN':
      return `पिन वेरीफाई हो गया! आपका ऑर्डर प्लेस हो चुका है, डिलीवरी पार्टनर निकल रहा है।`;
    case 'bn-IN':
      return `পিন ভেরিফাই হয়ে গেছে! আপনার অর্ডার প্লেস হয়ে গেছে, ডেলিভারি পার্টনার বেরিয়ে পড়ছে।`;
    case 'mr-IN':
      return `पिन व्हेरिफाय झाला! तुमची ऑर्डर प्लेस झाली आहे, डिलिव्हरी पार्टनर निघत आहे.`;
  }
}

export function getVoiceWrongPinRetryLine(
  language: AppLanguage,
  pin: string,
  returningToOrder: boolean,
): string {
  if (returningToOrder) {
    switch (language) {
      case 'en-IN':
        return `PIN did not match twice — no order placed. You can edit your items anytime.`;
      case 'hi-Latn':
        return `PIN 2 baar match nahi hua — order place nahi kiya hai. Aap aaram se apne items edit kar sakte hain.`;
      case 'hi-IN':
        return `पिन 2 बार मैच नहीं हुआ — ऑर्डर प्लेस नहीं हुआ है। आप अपने आइटम बदल सकते हैं।`;
      case 'bn-IN':
        return `পিন ২ বার মেলেনি — অর্ডার প্লেস করা হয়নি। আপনি সহজেই আইটেম পরিবর্তন করতে পারেন।`;
      case 'mr-IN':
        return `पिन २ वेळा जुळला नाही — ऑर्डर प्लेस झालेली नाही. तुम्ही तुमच्या वस्तू बदलू शकता.`;
    }
  }
  switch (language) {
    case 'en-IN':
      return `That PIN didn't match. Please try speaking your ${pin.length}-digit Voice PIN ${pin} once more, or tap it on screen.`;
    case 'hi-Latn':
      return `PIN match nahi hua ji. Ek baar phir apna ${pin.length}-digit Voice PIN ${pin} saaf bolein ya keypad par dabayein.`;
    case 'hi-IN':
      return `पिन मैच नहीं हुआ जी। एक बार फिर अपना ${pin.length}-डिजिट वॉइस पिन ${pin} साफ़ बोलिए या कीपैड पर दबाइए।`;
    case 'bn-IN':
      return `পিন মেলেনি। আরেকবার আপনার ${pin.length}-সংখ্যার ভয়েস পিন ${pin} স্পষ্ট করে বলুন অথবা কিপ্যাডে চাপুন।`;
    case 'mr-IN':
      return `पिन जुळला नाही. आणखी एकदा तुमचा ${pin.length}-अंकी व्हॉइस पिन ${pin} स्पष्ट बोला किंवा कीपॅडवर दाबा.`;
  }
}

export function getVoiceCancelledBackToOrderLine(language: AppLanguage): string {
  switch (language) {
    case 'en-IN':
      return `No problem! Verification cancelled — you can add or remove items before checking out.`;
    case 'hi-Latn':
      return `Koi baat nahi ji! Verification cancel kar diya hai — aap abhi items add ya change kar sakte hain.`;
    case 'hi-IN':
      return `कोई बात नहीं जी! वेरिफिकेशन रद्द कर दिया है — आप अभी आइटम जोड़ या बदल सकते हैं।`;
    case 'bn-IN':
      return `কোনো সমস্যা নেই! ভেরিফিকেশন বাতিল করা হয়েছে — আপনি এখন আইটেম যোগ বা পরিবর্তন করতে পারেন।`;
    case 'mr-IN':
      return `काही हरकत नाही! व्हेरिफिकेशन रद्द केले आहे — तुम्ही आता वस्तू जोडू किंवा बदलू शकता.`;
  }
}

export interface AntiCancelStrings {
  voiceVerifiedBadge: string;
  undoWithinPrefix: string;
  orderLockedStatus: string;
  requestCancelBtn: string;
  cancelModalTitle: string;
  cancelWarningBody: string;
  selectReasonLabel: string;
  cancelReasons: [string, string, string, string];
  keepOrderBtn: string;
  confirmCancelPenaltyBtn: string;
  highCancelRiskBadge: string;
  voiceCheckoutBlockedMsg: string;
  khataRestrictedMsg: string;
  finalCardTitle: string;
  sayPinHintPrefix: string;
  verifyLockBtnPrefix: string;
  cancelEditBtn: string;
  proceedToVerifyBtn: string;
  stateTakingOrder: string;
  stateAwaitingVerification: string;
  stateConfirmedLocked: string;
}

export function getAntiCancelStrings(language: AppLanguage): AntiCancelStrings {
  switch (language) {
    case 'en-IN':
      return {
        voiceVerifiedBadge: 'Voice-Verified ✓',
        undoWithinPrefix: 'Mistake? Undo within',
        orderLockedStatus: 'Order Locked (Helper Preparing)',
        requestCancelBtn: 'Request Cancel',
        cancelModalTitle: 'Cancel Verified Order?',
        cancelWarningBody:
          'Cancelling a verified order causes real loss to your neighborhood Kirana — your AI Neighbor Trust Score will drop by 15 points.',
        selectReasonLabel: 'Select a valid reason (required):',
        cancelReasons: [
          'Ordered wrong item or quantity by mistake',
          'Need to leave home urgently',
          'Duplicate order placed',
          'Other valid neighborhood emergency',
        ],
        keepOrderBtn: 'Keep Order',
        confirmCancelPenaltyBtn: 'Confirm Cancel (-15 Trust Pts)',
        highCancelRiskBadge: 'High Cancel Risk — Advance/Verified COD Only',
        voiceCheckoutBlockedMsg:
          'Voice-Only Checkout & Smart Khata are temporarily disabled due to frequent cancellations (AI Trust < 70 or 2+ cancels). Please place a Verified COD order from the Smart Cart.',
        khataRestrictedMsg: 'Disabled · High Cancel Risk (COD Only)',
        finalCardTitle: 'Final Order Confirmation Card',
        sayPinHintPrefix: 'Say "Confirm',
        verifyLockBtnPrefix: 'Verify & Lock Order (PIN',
        cancelEditBtn: 'Edit Items',
        proceedToVerifyBtn: 'Review & Verify Order',
        stateTakingOrder: 'Step 1 · Taking Order',
        stateAwaitingVerification: 'Step 2 · Awaiting Voice PIN',
        stateConfirmedLocked: 'Step 3 · Verified & Locked',
      };
    case 'hi-IN':
      return {
        voiceVerifiedBadge: 'वॉइस-वेरिफाइड ✓',
        undoWithinPrefix: 'गलती हुई? वापस लें',
        orderLockedStatus: 'ऑर्डर लॉक है (हेल्पर पैक कर रहा है)',
        requestCancelBtn: 'कैंसिल अनुरोध',
        cancelModalTitle: 'वेरिफाइड ऑर्डर कैंसिल करें?',
        cancelWarningBody:
          'वेरिफाइड ऑर्डर कैंसिल करने से दुकानदार का नुकसान होता है — आपका AI नेबर ट्रस्ट स्कोर 15 अंक कम होगा।',
        selectReasonLabel: 'मान्य कारण चुनें (अनिवार्य):',
        cancelReasons: [
          'गलती से गलत आइटम या मात्रा जुड़ गई',
          'अचानक घर से बाहर जाना पड़ रहा है',
          'डुप्लीकेट ऑर्डर प्लेस हो गया',
          'अन्य आवश्यक कारण',
        ],
        keepOrderBtn: 'ऑर्डर जारी रखें',
        confirmCancelPenaltyBtn: 'कैंसिल पक्का करें (-15 अंक)',
        highCancelRiskBadge: 'उच्च कैंसिल जोखिम — केवल एडवांस/वेरिफाइड COD',
        voiceCheckoutBlockedMsg:
          'अधिक कैंसिलेशन के कारण वॉइस-ओनली चेकआउट और स्मार्ट खाता अस्थायी रूप से बंद है (AI ट्रस्ट < 70)। कृपया स्मार्ट कार्ट से वेरिफाइड COD ऑर्डर करें।',
        khataRestrictedMsg: 'बंद · उच्च कैंसिल जोखिम (केवल COD)',
        finalCardTitle: 'अंतिम ऑर्डर पुष्टि कार्ड',
        sayPinHintPrefix: 'बोलें "कन्फर्म',
        verifyLockBtnPrefix: 'वेरिफाई और लॉक करें (PIN',
        cancelEditBtn: 'आइटम बदलें',
        proceedToVerifyBtn: 'ऑर्डर जाँचें और वेरिफाई करें',
        stateTakingOrder: 'चरण 1 · ऑर्डर ले रहे हैं',
        stateAwaitingVerification: 'चरण 2 · वॉइस PIN प्रतीक्षित',
        stateConfirmedLocked: 'चरण 3 · वेरिफाइड और लॉक',
      };
    case 'bn-IN':
      return {
        voiceVerifiedBadge: 'ভয়েস-ভেরিফাইড ✓',
        undoWithinPrefix: 'ভুল হয়েছে? বাতিল করুন',
        orderLockedStatus: 'অর্ডার লক হয়েছে (দোকানদার প্যাক করছেন)',
        requestCancelBtn: 'বাতিলের অনুরোধ',
        cancelModalTitle: 'ভেরিফাইড অর্ডার বাতিল করবেন?',
        cancelWarningBody:
          'ভেরিফাইড অর্ডার বাতিল করলে দোকানদারের ক্ষতি হয় — আপনার AI নেইবার ট্রাস্ট স্কোর ১৫ পয়েন্ট কমে যাবে।',
        selectReasonLabel: 'সঠিক কারণ নির্বাচন করুন (বাধ্যতামূলক):',
        cancelReasons: [
          'ভুল আইটেম বা পরিমাণ যোগ হয়েছে',
          'জরুরি কাজে বাড়ি থেকে বেরোতে হচ্ছে',
          'ডুপ্লিকেট অর্ডার হয়ে গেছে',
          'অন্যান্য জরুরি কারণ',
        ],
        keepOrderBtn: 'অর্ডার রাখুন',
        confirmCancelPenaltyBtn: 'বাতিল নিশ্চিত করুন (-১৫ পয়েন্ট)',
        highCancelRiskBadge: 'উচ্চ বাতিল ঝুঁকি — শুধুমাত্র ভেরিফাইড COD',
        voiceCheckoutBlockedMsg:
          'একাধিক বাতিলের কারণে ভয়েস-অনলি চেকআউট ও স্মার্ট খাতা সাময়িকভাবে বন্ধ আছে (AI ট্রাস্ট < ৭০)। অনুগ্রহ করে কার্ট থেকে ভেরিফাইড COD অর্ডার করুন।',
        khataRestrictedMsg: 'বন্ধ · উচ্চ বাতিল ঝুঁকি (শুধু COD)',
        finalCardTitle: 'চূড়ান্ত অর্ডার নিশ্চিতকরণ কার্ড',
        sayPinHintPrefix: 'বলুন "কনফার্ম',
        verifyLockBtnPrefix: 'ভেরিফাই ও লক করুন (PIN',
        cancelEditBtn: 'আইটেম বদলান',
        proceedToVerifyBtn: 'অর্ডার যাচাই করুন',
        stateTakingOrder: 'ধাপ ১ · অর্ডার নেওয়া হচ্ছে',
        stateAwaitingVerification: 'ধাপ ২ · ভয়েস PIN অপেক্ষায়',
        stateConfirmedLocked: 'ধাপ ৩ · ভেরিফাইড ও লকড',
      };
    case 'mr-IN':
      return {
        voiceVerifiedBadge: 'व्हॉइस-व्हेरिफाइड ✓',
        undoWithinPrefix: 'चूक झाली? रद्द करा',
        orderLockedStatus: 'ऑर्डर लॉक आहे (हेल्पर तयारी करत आहे)',
        requestCancelBtn: 'रद्द करण्याची विनंती',
        cancelModalTitle: 'व्हेरिफाइड ऑर्डर रद्द करायची का?',
        cancelWarningBody:
          'व्हेरिफाइड ऑर्डर रद्द केल्यास दुकानदाराचे नुकसान होते — तुमचा AI नेबर ट्रस्ट स्कोर १५ गुणांनी कमी होईल.',
        selectReasonLabel: 'योग्य कारण निवडा (आवश्यक):',
        cancelReasons: [
          'चुकीने चुकीची वस्तू किंवा संख्या निवडली',
          'तातडीने घराबाहेर जावे लागत आहे',
          'डबल ऑर्डर प्लेस झाली आहे',
          'इतर आवश्यक कारण',
        ],
        keepOrderBtn: 'ऑर्डर सुरू ठेवा',
        confirmCancelPenaltyBtn: 'रद्द करा (-१५ ट्रस्ट गुण)',
        highCancelRiskBadge: 'उच्च रद्द धोका — फक्त व्हेरिफाइड COD',
        voiceCheckoutBlockedMsg:
          'वारंवार ऑर्डर रद्द केल्यामुळे व्हॉइस-ओनली चेकआउट आणि स्मार्ट खाते तात्पुरते बंद आहे (AI ट्रस्ट < ७०). कृपया कार्टमधून व्हेरिफाइड COD ऑर्डर करा.',
        khataRestrictedMsg: 'बंद · उच्च रद्द धोका (फक्त COD)',
        finalCardTitle: 'अंतिम ऑर्डर पुष्टीकरण कार्ड',
        sayPinHintPrefix: 'बोला "कन्फर्म',
        verifyLockBtnPrefix: 'व्हेरिफाय आणि लॉक करा (PIN',
        cancelEditBtn: 'वस्तू बदला',
        proceedToVerifyBtn: 'ऑर्डर तपासा आणि व्हेरिफाय करा',
        stateTakingOrder: 'टप्पा १ · ऑर्डर घेत आहोत',
        stateAwaitingVerification: 'टप्पा २ · व्हॉइस PIN प्रतीक्षेत',
        stateConfirmedLocked: 'टप्पा ३ · व्हेरिफाइड व लॉक',
      };
    case 'hi-Latn':
    default:
      return {
        voiceVerifiedBadge: 'Voice-Verified ✓',
        undoWithinPrefix: 'Mistake? Undo within',
        orderLockedStatus: 'Order Locked (Helper Preparing)',
        requestCancelBtn: 'Request Cancel',
        cancelModalTitle: 'Verified Order Cancel Karein?',
        cancelWarningBody:
          'Verified order cancel karne se dukaandar ka nuksaan hota hai — aapka AI Neighbor Trust Score 15 points kam hoga.',
        selectReasonLabel: 'Sahi kaaran chunein (zaroori):',
        cancelReasons: [
          'Galti se galat item ya quantity add ho gayi',
          'Achanak ghar se bahar jaana pad raha hai',
          'Duplicate order place ho gaya',
          'Koi aur zaroori local kaaran',
        ],
        keepOrderBtn: 'Order Jaari Rakhein',
        confirmCancelPenaltyBtn: 'Cancel Pakka Karein (-15 Trust Pts)',
        highCancelRiskBadge: 'High Cancel Risk — Advance/Verified COD Only',
        voiceCheckoutBlockedMsg:
          'Zyada cancellations ki wajah se Voice-Only Checkout aur Smart Khata disable kar diya gaya hai (AI Trust < 70 ya 2+ cancels). Kripya Smart Cart se Verified COD order karein.',
        khataRestrictedMsg: 'Disabled · High Cancel Risk (COD Only)',
        finalCardTitle: 'Final Order Confirmation Card',
        sayPinHintPrefix: 'Say "Confirm',
        verifyLockBtnPrefix: 'Verify & Lock Order (PIN',
        cancelEditBtn: 'Edit Items',
        proceedToVerifyBtn: 'Review & Verify Order',
        stateTakingOrder: 'Step 1 · Taking Order',
        stateAwaitingVerification: 'Step 2 · Awaiting Voice PIN',
        stateConfirmedLocked: 'Step 3 · Verified & Locked',
      };
  }
}

export interface MerchantHubStrings {
  tabOrders: string;
  tabStock: string;
  tabReviews: string;
  tabKhataGrowth: string;
  kpiActiveOrders: string;
  kpiTodayEarnings: string;
  kpiPendingKhata: string;
  kpiStoreRating: string;
  ordersHeaderHint: string;
  btnConfirmOrder: string;
  btnPackOrder: string;
  btnOutForWalk: string;
  btnDelivered: string;
  toggleMapRadar: string;
  toggleOrderHistory: string;
  stockSearchPlaceholder: string;
  stockQtyLabel: string;
  stockInLabel: string;
  stockOutLabel: string;
  reviewsTitle: string;
  reviewsSubtitle: string;
  reviewsAvgLabel: string;
  reviewsCountSuffix: string;
  verifiedNeighbor: string;
  sendThanksBtn: string;
  thankedLabel: string;
  resolveBtn: string;
  resolvedLabel: string;
  khataGrowthSubtitle: string;
  nearbyStoresTitle: string;
  nearbyStoresSubtitle: string;
  heroPillBanner: string;
}

export function getMerchantHubStrings(lang: AppLanguage): MerchantHubStrings {
  switch (lang) {
    case 'en-IN':
      return {
        tabOrders: 'Orders & Confirmations',
        tabStock: 'Update Stock',
        tabReviews: 'Reviews & Feedback',
        tabKhataGrowth: 'Khata & AI Growth',
        kpiActiveOrders: 'Active Orders',
        kpiTodayEarnings: "Today's Earnings",
        kpiPendingKhata: 'Pending Khata',
        kpiStoreRating: 'Store Rating',
        ordersHeaderHint: 'Live incoming orders · 0% commission · 1-tap fulfillment',
        btnConfirmOrder: 'Confirm Order & Pack',
        btnPackOrder: 'Pack & Ready',
        btnOutForWalk: 'Out for 500m Walk Delivery',
        btnDelivered: 'Mark Delivered',
        toggleMapRadar: '500m Map & Hotspot Radar',
        toggleOrderHistory: '7-Day History & Chart',
        stockSearchPlaceholder: 'Search milk, atta, salt, biscuits...',
        stockQtyLabel: 'Qty',
        stockInLabel: 'In Stock',
        stockOutLabel: 'Out of Stock',
        reviewsTitle: 'Customer Reviews & Neighborhood Ratings',
        reviewsSubtitle: 'Live ratings synced from post-delivery feedback + verified neighbors',
        reviewsAvgLabel: 'Average Store Rating',
        reviewsCountSuffix: 'verified reviews',
        verifiedNeighbor: 'Verified Neighbor',
        sendThanksBtn: 'Send Thanks',
        thankedLabel: 'Thanked ✓',
        resolveBtn: 'Resolve',
        resolvedLabel: 'Resolved ✓',
        khataGrowthSubtitle: 'Verified neighbor credit ledger, AI Trust Scores & WhatsApp promos',
        nearbyStoresTitle: 'Your 3 Trusted Neighborhood Kiranas (Within 500m)',
        nearbyStoresSubtitle: 'Zero dark-store middlemen · Live shelf stock · Walk delivery by store helpers',
        heroPillBanner: '500m Padosi Delivery • ₹0 Dark-Store Fees • 10 Min Walk',
      };
    case 'hi-IN':
      return {
        tabOrders: 'ऑर्डर और पुष्टि',
        tabStock: 'स्टॉक अपडेट करें',
        tabReviews: 'रिव्यू और फ़ीडबैक',
        tabKhataGrowth: 'खाता और AI ग्रोथ',
        kpiActiveOrders: 'सक्रिय ऑर्डर',
        kpiTodayEarnings: 'आज की कमाई',
        kpiPendingKhata: 'बकाया खाता',
        kpiStoreRating: 'दुकान रेटिंग',
        ordersHeaderHint: 'लाइव आने वाले ऑर्डर · 0% कमीशन · 1-टैप डिलीवरी',
        btnConfirmOrder: 'ऑर्डर कन्फर्म और पैक करें',
        btnPackOrder: 'पैक तैयार',
        btnOutForWalk: '500m पैदल डिलीवरी भेजें',
        btnDelivered: 'डिलीवर मार्क करें',
        toggleMapRadar: '500m मैप और हॉटस्पॉट',
        toggleOrderHistory: '7-दिन का इतिहास व चार्ट',
        stockSearchPlaceholder: 'दूध, आटा, नमक, बिस्कुट खोजें...',
        stockQtyLabel: 'मात्रा',
        stockInLabel: 'स्टॉक में',
        stockOutLabel: 'खत्म',
        reviewsTitle: 'ग्राहक रिव्यू और पड़ोसी रेटिंग',
        reviewsSubtitle: 'ग्राहक ऐप से लाइव सिंक रिव्यू और सत्यापित पड़ोसी फ़ीडबैक',
        reviewsAvgLabel: 'औसत दुकान रेटिंग',
        reviewsCountSuffix: 'सत्यापित रिव्यू',
        verifiedNeighbor: 'सत्यापित पड़ोसी',
        sendThanksBtn: 'धन्यवाद भेजें',
        thankedLabel: 'धन्यवाद भेजा ✓',
        resolveBtn: 'समाधान करें',
        resolvedLabel: 'सुलझाया गया ✓',
        khataGrowthSubtitle: 'सत्यापित स्मार्ट खाता लेजर, AI ट्रस्ट स्कोर और लोकल WhatsApp ऑफ़र',
        nearbyStoresTitle: 'आपके 3 भरोसेमंद पड़ोसी किराना (500m के अंदर)',
        nearbyStoresSubtitle: 'जीरो डार्क-स्टोर शुल्क · लाइव स्टॉक · दुकान के हेल्पर द्वारा पैदल डिलीवरी',
        heroPillBanner: '500m पड़ोसी डिलीवरी • ₹0 डार्क-स्टोर फीस • 10 मिनट वॉक',
      };
    case 'bn-IN':
      return {
        tabOrders: 'অর্ডার ও কনফার্মেশন',
        tabStock: 'স্টক আপডেট',
        tabReviews: 'রিভিউ ও ফিডব্যাক',
        tabKhataGrowth: 'খাতা ও AI গ্রোথ',
        kpiActiveOrders: 'সক্রিয় অর্ডার',
        kpiTodayEarnings: 'আজকের আয়',
        kpiPendingKhata: 'বকেয়া খাতা',
        kpiStoreRating: 'দোকানের রেটিং',
        ordersHeaderHint: 'লাইভ অর্ডার · ০% কমিশন · ১-ট্যাপ ডেলিভারি',
        btnConfirmOrder: 'অর্ডার কনফার্ম ও প্যাক করুন',
        btnPackOrder: 'প্যাক সম্পন্ন',
        btnOutForWalk: '৫০০মি হেঁটে ডেলিভারি পাঠান',
        btnDelivered: 'ডেলিভারি সম্পন্ন',
        toggleMapRadar: '৫০০মি ম্যাপ ও হটস্পট',
        toggleOrderHistory: '৭ দিনের হিস্ট্রি ও চার্ট',
        stockSearchPlaceholder: 'দুধ, আটা, নুন, বিস্কুট খুঁজুন...',
        stockQtyLabel: 'পরিমাণ',
        stockInLabel: 'স্টকে আছে',
        stockOutLabel: 'স্টক শেষ',
        reviewsTitle: 'গ্রাহক রিভিউ ও পাড়ার রেটিং',
        reviewsSubtitle: 'ডেলিভারির পর গ্রাহক অ্যাপ থেকে লাইভ সিঙ্ক হওয়া মতামত',
        reviewsAvgLabel: 'গড় দোকান রেটিং',
        reviewsCountSuffix: 'ভেরিফায়েড রিভিউ',
        verifiedNeighbor: 'ভেরিফায়েড প্রতিবেশী',
        sendThanksBtn: 'ধন্যবাদ জানান',
        thankedLabel: 'ধন্যবাদ জানানো হয়েছে ✓',
        resolveBtn: 'সমাধান করুন',
        resolvedLabel: 'সমাধান হয়েছে ✓',
        khataGrowthSubtitle: 'স্মার্ট খাতা লেজার, AI ট্রাস্ট স্কোর এবং লোকাল WhatsApp অফার',
        nearbyStoresTitle: 'আপনার ৫০০ মিটারের ৩টি বিশ্বস্ত পাড়ার দোকান',
        nearbyStoresSubtitle: 'কোনো ডার্ক-স্টোর ফি নেই · লাইভ স্টক · দোকানের হেল্পার দিয়ে ডেলিভারি',
        heroPillBanner: '৫০০মি পাড়ার ডেলিভারি • ₹0 ডার্ক-স্টোর ফি • ১০ মিনিট',
      };
    case 'mr-IN':
      return {
        tabOrders: 'ऑर्डर आणि पुष्टी',
        tabStock: 'स्टॉक अपडेट करा',
        tabReviews: 'रिव्ह्यू आणि अभिप्राय',
        tabKhataGrowth: 'खाते आणि AI ग्रोथ',
        kpiActiveOrders: 'सक्रिय ऑर्डर',
        kpiTodayEarnings: 'आजची कमाई',
        kpiPendingKhata: 'बाकी खाते',
        kpiStoreRating: 'दुकानाचे रेटिंग',
        ordersHeaderHint: 'लाइव्ह ऑर्डर · ०% कमिशन · १-टॅप डिलिव्हरी',
        btnConfirmOrder: 'ऑर्डर कन्फर्म व पॅक करा',
        btnPackOrder: 'पॅक तयार',
        btnOutForWalk: '५००मी पायी डिलिव्हरी पाठवा',
        btnDelivered: 'डिलिव्हर झाले',
        toggleMapRadar: '५००मी मॅप आणि हॉटस्पॉट',
        toggleOrderHistory: '७ दिवसांचा इतिहास व चार्ट',
        stockSearchPlaceholder: 'दूध, पीठ, मीठ, बिस्कीट शोधा...',
        stockQtyLabel: 'संख्या',
        stockInLabel: 'स्टॉकमध्ये',
        stockOutLabel: 'संपले',
        reviewsTitle: 'ग्राहक रिव्ह्यू आणि शेजारील रेटिंग',
        reviewsSubtitle: 'ग्राहक ॲपमधून लाइव्ह सिंक झालेले अभिप्राय व सत्यापित रिव्ह्यू',
        reviewsAvgLabel: 'सरासरी दुकान रेटिंग',
        reviewsCountSuffix: 'सत्यापित रिव्ह्यू',
        verifiedNeighbor: 'सत्यापित शेजारी',
        sendThanksBtn: 'धन्यवाद पाठवा',
        thankedLabel: 'धन्यवाद पाठवले ✓',
        resolveBtn: 'सोडवा',
        resolvedLabel: 'सोडवले ✓',
        khataGrowthSubtitle: 'स्मार्ट खाते लेजर, AI ट्रस्ट स्कोर आणि लोकल WhatsApp ऑफर',
        nearbyStoresTitle: 'तुमची ३ विश्वासार्ह शेजारील किराणा दुकाने (५००मी मध्ये)',
        nearbyStoresSubtitle: 'झिरो डार्क-स्टोअर शुल्क · लाइव्ह स्टॉक · दुकानातील हेल्परकडून डिलिव्हरी',
        heroPillBanner: '५००मी शेजारील डिलिव्हरी • ₹0 डार्क-स्टोअर फी • १० मिनिटे',
      };
    case 'hi-Latn':
    default:
      return {
        tabOrders: 'Orders & Confirmations',
        tabStock: 'Update Stock',
        tabReviews: 'Reviews & Feedback',
        tabKhataGrowth: 'Khata & AI Growth',
        kpiActiveOrders: 'Active Orders',
        kpiTodayEarnings: "Today's Earnings",
        kpiPendingKhata: 'Pending Khata',
        kpiStoreRating: 'Store Rating',
        ordersHeaderHint: 'Live incoming orders · 0% commission · 1-tap fulfillment',
        btnConfirmOrder: 'Confirm Order & Pack',
        btnPackOrder: 'Pack Ready',
        btnOutForWalk: 'Out for 500m Walk Delivery',
        btnDelivered: 'Mark Delivered',
        toggleMapRadar: '500m Map & Hotspot Radar',
        toggleOrderHistory: '7-Day History & Chart',
        stockSearchPlaceholder: 'Search doodh, atta, namak, biscuits...',
        stockQtyLabel: 'Qty',
        stockInLabel: 'In Stock',
        stockOutLabel: 'Out of Stock',
        reviewsTitle: 'Customer Reviews & Neighbor Ratings',
        reviewsSubtitle: 'Live post-delivery ratings synced from Customer App + neighborhood reviews',
        reviewsAvgLabel: 'Overall Store Rating',
        reviewsCountSuffix: 'verified reviews',
        verifiedNeighbor: 'Verified Neighbor',
        sendThanksBtn: 'Send Thanks',
        thankedLabel: 'Thanked ✓',
        resolveBtn: 'Resolve',
        resolvedLabel: 'Resolved ✓',
        khataGrowthSubtitle: 'Verified neighbor Khata ledger, AI Trust Scores & WhatsApp promos',
        nearbyStoresTitle: 'Aapke 3 Trusted Padosi Kiranas (Within 500m)',
        nearbyStoresSubtitle: 'Zero dark-store middlemen · Live shelf stock · Walk delivery by store helpers',
        heroPillBanner: '500m Padosi Delivery • ₹0 Dark-Store Fees • 10 Min Walk',
      };
  }
}

export interface SubscriptionStrings {
  livePartnerBadge: string;
  notListedBadge: string;
  addStoreBtn: string;
  unlistedBannerTitle: string;
  unlistedBannerSub: string;
  benefitListApp: string;
  benefitZeroCommission: string;
  benefitVoiceKhata: string;
  benefitWhatsappPromo: string;
  payActivateCta: string;
  checkoutModalTitle: string;
  planSummaryName: string;
  planPriceLabel: string;
  planZeroCommNote: string;
  methodUpi: string;
  methodQr: string;
  methodCard: string;
  upiAppsHint: string;
  qrScanHint: string;
  cardDemoHint: string;
  payNowDemoBtn: string;
  processingTitle: string;
  processingSub: string;
  successTitle: string;
  successSubPrefix: string;
  receiptIdLabel: string;
  validUntilLabel: string;
  goToDashboardBtn: string;
  receiptModalTitle: string;
  activeStatusLabel: string;
  demoPauseToggleTitle: string;
  demoPauseToggleSub: string;
  demoPauseBtn: string;
  demoResumeBtn: string;
  addStoreModalTitle: string;
  addStoreModalSub: string;
  shopNameLabel: string;
  shopNamePlaceholder: string;
  ownerNameLabel: string;
  ownerNamePlaceholder: string;
  distanceLabel: string;
  categoryLabel: string;
  registerStoreCta: string;
  registerUnlistedNote: string;
  toastActivatedSuffix: string;
  toastActivatedSub: string;
  toastPausedSuffix: string;
  toastPausedSub: string;
  toastRegisteredSuffix: string;
  toastRegisteredSub: string;
  customerActiveStoresBadge: string;
  customerNoActiveStoresTitle: string;
  customerNoActiveStoresDesc: string;
  customerGoMerchantCta: string;
  econSaasBadge: string;
  econSaasTitle: string;
  econSaasSub: string;
  econFlatFeeLabel: string;
  econ100KiranasLabel: string;
  econLiveActiveLabel: string;
  econVsDarkStoreNote: string;
}

export function getSubscriptionStrings(language: AppLanguage): SubscriptionStrings {
  switch (language) {
    case 'en-IN':
      return {
        livePartnerBadge: 'Live Partner • ₹499/mo Active ✓',
        notListedBadge: 'Not Listed • Pay ₹499 to Go Live',
        addStoreBtn: '+ Add Kirana Store',
        unlistedBannerTitle: 'Your Shop is Currently Hidden from Customers',
        unlistedBannerSub:
          'Activate your monthly Dukaandar Partner Plan to unlock live listing on the 500m PadosiMart Customer App.',
        benefitListApp: 'List on PadosiMart 500m App',
        benefitZeroCommission: '0% Commission on Every Order',
        benefitVoiceKhata: 'AI Voice Alerts & Smart Khata',
        benefitWhatsappPromo: 'Local WhatsApp Promo Tools',
        payActivateCta: 'Pay ₹499/month & List My Kirana Store',
        checkoutModalTitle: 'Dukaandar Partner Subscription',
        planSummaryName: 'PadosiMart Kirana Partner Plan',
        planPriceLabel: '₹499 / month',
        planZeroCommNote: '0% Order Commission · Instant 500m Customer Listing',
        methodUpi: 'UPI (GPay / PhonePe / Paytm)',
        methodQr: 'QR Code',
        methodCard: 'Card',
        upiAppsHint: 'Instant autopay-free UPI payment · Works with Google Pay, PhonePe & Paytm',
        qrScanHint: 'Scan this verified PadosiMart BharatQR with any UPI app or tap Instant Activation below',
        cardDemoHint: 'Rupay / Visa / Mastercard debit & credit cards accepted · Zero convenience fee',
        payNowDemoBtn: 'Pay ₹499 Now (Instant Demo Activation)',
        processingTitle: 'Verifying ₹499 UPI Payment...',
        processingSub: 'Unlocking live listing on 500m Customer App & AI Split-Router',
        successTitle: 'Subscription Activated!',
        successSubPrefix: 'is now LIVE and visible to neighborhood customers within 500m.',
        receiptIdLabel: 'Digital Receipt ID',
        validUntilLabel: 'Valid Until',
        goToDashboardBtn: 'Start Receiving Orders',
        receiptModalTitle: 'Active Partner Subscription',
        activeStatusLabel: 'ACTIVE · Listed on Customer App',
        demoPauseToggleTitle: 'Demo Testing: Pause Subscription',
        demoPauseToggleSub:
          'Temporarily hide this store from the Customer App & 500m Map to demonstrate subscription gating.',
        demoPauseBtn: 'Demo: Pause Subscription',
        demoResumeBtn: 'Reactivate Subscription',
        addStoreModalTitle: 'Register New Kirana Store',
        addStoreModalSub: 'Add a neighborhood shop within 500m. Activate ₹499/mo plan to list it live.',
        shopNameLabel: 'Kirana Shop Name',
        shopNamePlaceholder: 'e.g. Verma Provision Store',
        ownerNameLabel: 'Shopkeeper / Owner Name',
        ownerNamePlaceholder: 'e.g. Rajesh Verma',
        distanceLabel: 'Distance from Neighborhood Center (50m – 500m)',
        categoryLabel: 'Store Category',
        registerStoreCta: 'Register Store (Proceed to ₹499 Activation)',
        registerUnlistedNote: 'New stores start as Unlisted until the ₹499/month Partner Plan is activated.',
        toastActivatedSuffix: 'is now LIVE as a Verified Kirana Store!',
        toastActivatedSub: 'Visible immediately on the Customer App, 500m Map & AI Split-Router.',
        toastPausedSuffix: 'subscription paused (Hidden from customers)',
        toastPausedSub: 'Store removed from Customer App catalog, map & router until reactivated.',
        toastRegisteredSuffix: 'registered! Activate ₹499/mo to go live.',
        toastRegisteredSub: 'Complete the ₹499 Partner Plan checkout to make it visible to customers.',
        customerActiveStoresBadge: 'Active Verified Partners · 100% Margin to Dukaandar',
        customerNoActiveStoresTitle: 'No Active Subscribed Kirana Stores Nearby',
        customerNoActiveStoresDesc:
          'All neighborhood stores currently have paused subscriptions. Open the Merchant Dashboard to activate a ₹499/month Partner Plan.',
        customerGoMerchantCta: 'Open Merchant Dashboard',
        econSaasBadge: 'ZERO-COMMISSION PARTNER SAAS REVENUE',
        econSaasTitle: '₹499/month Flat Dukaandar Subscription Engine',
        econSaasSub:
          'Instead of draining 25–30% order commissions like dark-store apps, PadosiMart charges a predictable ₹499/month SaaS fee so every Kirana keeps 100% of sales.',
        econFlatFeeLabel: 'Flat Partner Subscription',
        econ100KiranasLabel: '100 Local Kiranas = Recurring MRR',
        econLiveActiveLabel: 'Live Subscribed Stores (500m Cluster)',
        econVsDarkStoreNote: '0% order commission vs 25–30% charged by quick-commerce dark-store apps',
      };
    case 'hi-IN':
      return {
        livePartnerBadge: 'लाइव पार्टनर • ₹499/माह सक्रिय ✓',
        notListedBadge: 'लिस्ट नहीं है • लाइव होने के लिए ₹499 दें',
        addStoreBtn: '+ नया किराना स्टोर जोड़ें',
        unlistedBannerTitle: 'आपकी दुकान अभी ग्राहकों को दिखाई नहीं दे रही है',
        unlistedBannerSub:
          '500 मीटर पड़ोसीमार्ट ग्राहक ऐप पर अपनी दुकान लाइव करने के लिए ₹499/माह पार्टनर प्लान सक्रिय करें।',
        benefitListApp: 'पड़ोसीमार्ट 500मी ऐप पर लाइव लिस्टिंग',
        benefitZeroCommission: 'हर ऑर्डर पर 0% कमीशन',
        benefitVoiceKhata: 'AI वॉइस अलर्ट और स्मार्ट खाता',
        benefitWhatsappPromo: 'लोकल WhatsApp ऑफर टूल्स',
        payActivateCta: '₹499/माह भुगतान करें और दुकान लाइव करें',
        checkoutModalTitle: 'दुकानदार पार्टनर सब्सक्रिप्शन',
        planSummaryName: 'पड़ोसीमार्ट किराना पार्टनर प्लान',
        planPriceLabel: '₹499 / माह',
        planZeroCommNote: '0% ऑर्डर कमीशन · तुरंत 500मी ग्राहक लिस्टिंग',
        methodUpi: 'UPI (GPay / PhonePe / Paytm)',
        methodQr: 'QR कोड',
        methodCard: 'कार्ड',
        upiAppsHint: 'तुरंत UPI भुगतान · Google Pay, PhonePe और Paytm से मान्य',
        qrScanHint: 'किसी भी UPI ऐप से QR स्कैन करें या नीचे 1-क्लिक डेमो भुगतान दबाएँ',
        cardDemoHint: 'RuPay / Visa / Mastercard स्वीकार्य · शून्य अतिरिक्त शुल्क',
        payNowDemoBtn: 'अभी ₹499 भुगतान करें (तुरंत डेमो सक्रियण)',
        processingTitle: '₹499 UPI भुगतान की पुष्टि हो रही है...',
        processingSub: '500मी ग्राहक ऐप और AI स्प्लिट-राउटर पर दुकान लाइव हो रही है',
        successTitle: 'सब्सक्रिप्शन सक्रिय हो गया!',
        successSubPrefix: 'अब 500 मीटर के ग्राहकों के लिए लाइव है।',
        receiptIdLabel: 'डिजिटल रसीद नंबर',
        validUntilLabel: 'वैधता तिथि',
        goToDashboardBtn: 'ऑर्डर लेना शुरू करें',
        receiptModalTitle: 'सक्रिय पार्टनर सब्सक्रिप्शन',
        activeStatusLabel: 'सक्रिय · ग्राहक ऐप पर लाइव',
        demoPauseToggleTitle: 'डेमो टेस्टिंग: सब्सक्रिप्शन रोकें',
        demoPauseToggleSub:
          'सब्सक्रिप्शन गेटिंग दिखाने के लिए इस दुकान को अस्थायी रूप से ग्राहक ऐप से छिपाएँ।',
        demoPauseBtn: 'डेमो: सब्सक्रिप्शन रोकें',
        demoResumeBtn: 'फिर से सक्रिय करें',
        addStoreModalTitle: 'नया किराना स्टोर रजिस्टर करें',
        addStoreModalSub: '500 मीटर में नई दुकान जोड़ें। लाइव करने के लिए ₹499/माह प्लान सक्रिय करें।',
        shopNameLabel: 'किराना दुकान का नाम',
        shopNamePlaceholder: 'जैसे: वर्मा प्रोविजन स्टोर',
        ownerNameLabel: 'दुकानदार का नाम',
        ownerNamePlaceholder: 'जैसे: राजेश वर्मा',
        distanceLabel: 'मोहल्ले के केंद्र से दूरी (50मी – 500मी)',
        categoryLabel: 'दुकान की श्रेणी',
        registerStoreCta: 'दुकान रजिस्टर करें (₹499 सक्रियण की ओर)',
        registerUnlistedNote: '₹499/माह प्लान सक्रिय होने तक नई दुकान ग्राहकों से छिपी रहेगी।',
        toastActivatedSuffix: 'अब वेरिफाइड किराना स्टोर के रूप में लाइव है!',
        toastActivatedSub: 'ग्राहक ऐप, 500मी मैप और AI स्प्लिट-राउटर पर तुरंत दिखने लगा।',
        toastPausedSuffix: 'का सब्सक्रिप्शन रोका गया (ग्राहकों से छिपा)',
        toastPausedSub: 'पुनः सक्रिय होने तक ग्राहक ऐप और मैप से हटाया गया।',
        toastRegisteredSuffix: 'रजिस्टर हो गया! लाइव करने के लिए ₹499/माह दें।',
        toastRegisteredSub: 'ग्राहकों को दिखाने के लिए ₹499 पार्टनर प्लान पूरा करें।',
        customerActiveStoresBadge: 'सक्रिय वेरिफाइड पार्टनर · 100% मुनाफा दुकानदार का',
        customerNoActiveStoresTitle: 'आसपास कोई सक्रिय सब्सक्राइब्ड किराना स्टोर नहीं',
        customerNoActiveStoresDesc:
          'सभी दुकानों का सब्सक्रिप्शन अभी रुका है। ₹499/माह प्लान सक्रिय करने के लिए दुकानदार डैशबोर्ड खोलें।',
        customerGoMerchantCta: 'दुकानदार डैशबोर्ड खोलें',
        econSaasBadge: 'जीरो-कमीशन पार्टनर SaaS रेवेन्यू',
        econSaasTitle: '₹499/माह फिक्स्ड दुकानदार सब्सक्रिप्शन मॉडल',
        econSaasSub:
          'डार्क-स्टोर ऐप्स के 25–30% कमीशन के बजाय पड़ोसीमार्ट सिर्फ ₹499/माह लेता है — हर दुकानदार 100% कमाई रखता है।',
        econFlatFeeLabel: 'फ्लैट पार्टनर सब्सक्रिप्शन',
        econ100KiranasLabel: '100 लोकल किराना = मासिक आय (MRR)',
        econLiveActiveLabel: 'लाइव सब्सक्राइब्ड दुकानें (500मी)',
        econVsDarkStoreNote: '0% ऑर्डर कमीशन बनाम डार्क-स्टोर ऐप्स का 25–30% कमीशन',
      };
    case 'bn-IN':
      return {
        livePartnerBadge: 'লাইভ পার্টনার • ₹499/মাস সক্রিয় ✓',
        notListedBadge: 'লিস্টেড নয় • লাইভ হতে ₹499 দিন',
        addStoreBtn: '+ নতুন কিরানা স্টোর যোগ করুন',
        unlistedBannerTitle: 'আপনার দোকানটি বর্তমানে গ্রাহকদের কাছে লুকানো আছে',
        unlistedBannerSub:
          '৫০০ মিটার পড়োশিমার্ট গ্রাহক অ্যাপে লাইভ লিস্টিং চালু করতে ₹499/মাস পার্টনার প্ল্যান সক্রিয় করুন।',
        benefitListApp: 'পড়োশিমার্ট ৫০০মি অ্যাপে লাইভ লিস্টিং',
        benefitZeroCommission: 'প্রতি অর্ডারে ০% কমিশন',
        benefitVoiceKhata: 'AI ভয়েস অ্যালার্ট ও স্মার্ট খাতা',
        benefitWhatsappPromo: 'লোকাল WhatsApp প্রোমো টুলস',
        payActivateCta: '₹499/মাস পেমেন্ট করুন ও দোকান লাইভ করুন',
        checkoutModalTitle: 'দোকানদার পার্টনার সাবস্ক্রিপশন',
        planSummaryName: 'পড়োশিমার্ট কিরানা পার্টনার প্ল্যান',
        planPriceLabel: '₹499 / মাস',
        planZeroCommNote: '০% অর্ডার কমিশন · তাৎক্ষণিক ৫০০মি গ্রাহক লিস্টিং',
        methodUpi: 'UPI (GPay / PhonePe / Paytm)',
        methodQr: 'QR কোড',
        methodCard: 'কার্ড',
        upiAppsHint: 'তাৎক্ষণিক UPI পেমেন্ট · Google Pay, PhonePe ও Paytm সাপোর্টেড',
        qrScanHint: 'যেকোনো UPI অ্যাপ দিয়ে QR স্ক্যান করুন অথবা নিচের ১-ক্লিক ডেমো পেমেন্টে চাপুন',
        cardDemoHint: 'RuPay / Visa / Mastercard গৃহীত · কোনো অতিরিক্ত ফি নেই',
        payNowDemoBtn: 'এখনই ₹499 পেমেন্ট করুন (তাৎক্ষণিক ডেমো সক্রিয়করণ)',
        processingTitle: '₹499 UPI পেমেন্ট যাচাই হচ্ছে...',
        processingSub: '৫০০মি গ্রাহক অ্যাপ ও AI স্প্লিট-রাউটারে লাইভ লিস্টিং চালু হচ্ছে',
        successTitle: 'সাবস্ক্রিপশন সক্রিয় হয়েছে!',
        successSubPrefix: 'এখন ৫০০ মিটারের গ্রাহকদের কাছে লাইভ দেখা যাচ্ছে।',
        receiptIdLabel: 'ডিজিটাল রসিদ আইডি',
        validUntilLabel: 'মেয়াদ শেষ',
        goToDashboardBtn: 'অর্ডার গ্রহণ শুরু করুন',
        receiptModalTitle: 'সক্রিয় পার্টনার সাবস্ক্রিপশন',
        activeStatusLabel: 'সক্রিয় · গ্রাহক অ্যাপে লাইভ',
        demoPauseToggleTitle: 'ডেমো টেস্টিং: সাবস্ক্রিপশন পজ করুন',
        demoPauseToggleSub:
          'সাবস্ক্রিপশন গেটিং দেখাতে সাময়িকভাবে এই দোকানটি গ্রাহক অ্যাপ থেকে লুকিয়ে রাখুন।',
        demoPauseBtn: 'ডেমো: সাবস্ক্রিপশন পজ করুন',
        demoResumeBtn: 'পুনরায় চালু করুন',
        addStoreModalTitle: 'নতুন কিরানা স্টোর নিবন্ধন করুন',
        addStoreModalSub: '৫০০ মিটারের মধ্যে নতুন দোকান যোগ করুন। লাইভ হতে ₹499/মাস প্ল্যান চালু করুন।',
        shopNameLabel: 'কিরানা দোকানের নাম',
        shopNamePlaceholder: 'যেমন: বর্মা প্রভিশন স্টোর',
        ownerNameLabel: 'দোকানদারের নাম',
        ownerNamePlaceholder: 'যেমন: রাজেশ বর্মা',
        distanceLabel: 'পাড়ার কেন্দ্র থেকে দূরত্ব (৫০মি – ৫০০মি)',
        categoryLabel: 'দোকানের ধরন',
        registerStoreCta: 'স্টোর নিবন্ধন করুন (₹499 অ্যাক্টিভেশন)',
        registerUnlistedNote: '₹499/মাস পার্টনার প্ল্যান চালু না হওয়া পর্যন্ত দোকানটি আনলিস্টেড থাকবে।',
        toastActivatedSuffix: 'এখন ভেরিফায়েড কিরানা স্টোর হিসেবে লাইভ!',
        toastActivatedSub: 'গ্রাহক অ্যাপ, ৫০০মি ম্যাপ ও AI স্প্লিট-রাউটারে সাথে সাথে যুক্ত হয়েছে।',
        toastPausedSuffix: 'সাবস্ক্রিপশন পজ করা হয়েছে (গ্রাহকদের কাছে লুকানো)',
        toastPausedSub: 'পুনরায় সক্রিয় না করা পর্যন্ত গ্রাহক অ্যাপ থেকে সরানো হয়েছে।',
        toastRegisteredSuffix: 'নিবন্ধিত হয়েছে! লাইভ হতে ₹499/মাস সক্রিয় করুন।',
        toastRegisteredSub: 'গ্রাহকদের কাছে দৃশ্যমান করতে ₹499 পার্টনার প্ল্যান সম্পন্ন করুন।',
        customerActiveStoresBadge: 'সক্রিয় ভেরিফায়েড পার্টনার · ১০০% লাভ দোকানদারের',
        customerNoActiveStoresTitle: 'কাছে কোনো সক্রিয় সাবস্ক্রাইবড কিরানা স্টোর নেই',
        customerNoActiveStoresDesc:
          'সব দোকানের সাবস্ক্রিপশন বর্তমানে পজ করা আছে। ₹499/মাস প্ল্যান সক্রিয় করতে দোকানদার ড্যাশবোর্ডে যান।',
        customerGoMerchantCta: 'দোকানদার ড্যাশবোর্ড খুলুন',
        econSaasBadge: 'জিরো-কমিশন পার্টনার SaaS আয়',
        econSaasTitle: '₹499/মাস ফ্ল্যাট দোকানদার সাবস্ক্রিপশন ইঞ্জিন',
        econSaasSub:
          'ডার্ক-স্টোর অ্যাপের ২৫–৩০% কমিশনের বদলে পড়োশিমার্ট মাত্র ₹499/মাস নেয় — দোকানদার ১০০% আয় রাখেন।',
        econFlatFeeLabel: 'ফ্ল্যাট পার্টনার সাবস্ক্রিপশন',
        econ100KiranasLabel: '১০০ লোকাল কিরানা = মাসিক আয় (MRR)',
        econLiveActiveLabel: 'লাইভ সাবস্ক্রাইবড স্টোর (৫০০মি)',
        econVsDarkStoreNote: '০% অর্ডার কমিশন বনাম ডার্ক-স্টোর অ্যাপের ২৫–৩০% কমিশন',
      };
    case 'mr-IN':
      return {
        livePartnerBadge: 'लाइव्ह पार्टनर • ₹499/महिना सक्रिय ✓',
        notListedBadge: 'लिस्ट नाही • लाइव्हसाठी ₹499 भरा',
        addStoreBtn: '+ नवीन किराणा दुकान जोडा',
        unlistedBannerTitle: 'तुमचे दुकान सध्या ग्राहकांपासून लपवलेले आहे',
        unlistedBannerSub:
          '५०० मीटर पडोसीमार्ट ग्राहक अ‍ॅपवर तुमचे दुकान लाइव्ह करण्यासाठी ₹499/महिना पार्टनर प्लॅन सक्रिय करा.',
        benefitListApp: 'पडोसीमार्ट ५००मी अ‍ॅपवर लाइव्ह लिस्टिंग',
        benefitZeroCommission: 'प्रत्येक ऑर्डरवर ०% कमिशन',
        benefitVoiceKhata: 'AI व्हॉइस अलर्ट व स्मार्ट खाते',
        benefitWhatsappPromo: 'लोकल WhatsApp ऑफर साधने',
        payActivateCta: '₹499/महिना भरा आणि माझे दुकान लाइव्ह करा',
        checkoutModalTitle: 'दुकानदार पार्टनर सबस्क्रिप्शन',
        planSummaryName: 'पडोसीमार्ट किराणा पार्टनर प्लॅन',
        planPriceLabel: '₹499 / महिना',
        planZeroCommNote: '०% ऑर्डर कमिशन · त्वरित ५००मी ग्राहक लिस्टिंग',
        methodUpi: 'UPI (GPay / PhonePe / Paytm)',
        methodQr: 'QR कोड',
        methodCard: 'कार्ड',
        upiAppsHint: 'त्वरित UPI पेमेंट · Google Pay, PhonePe व Paytm सह कार्य करते',
        qrScanHint: 'कोणत्याही UPI अ‍ॅपने QR स्कॅन करा किंवा खालील १-क्लिक डेमो पेमेंट दाबा',
        cardDemoHint: 'RuPay / Visa / Mastercard स्वीकारले जाते · शून्य अतिरिक्त शुल्क',
        payNowDemoBtn: 'आत्ता ₹499 भरा (त्वरित डेमो सक्रियण)',
        processingTitle: '₹499 UPI पेमेंटची पडताळणी होत आहे...',
        processingSub: '५००मी ग्राहक अ‍ॅप आणि AI स्प्लिट-राउटरवर दुकान लाइव्ह होत आहे',
        successTitle: 'सबस्क्रिप्शन सक्रिय झाले!',
        successSubPrefix: 'आता ५०० मीटरमधील ग्राहकांसाठी लाइव्ह आहे.',
        receiptIdLabel: 'डिजिटल पावती क्रमांक',
        validUntilLabel: 'वैधता दिनांक',
        goToDashboardBtn: 'ऑर्डर्स स्वीकारणे सुरू करा',
        receiptModalTitle: 'सक्रिय पार्टनर सबस्क्रिप्शन',
        activeStatusLabel: 'सक्रिय · ग्राहक अ‍ॅपवर लाइव्ह',
        demoPauseToggleTitle: 'डेमो चाचणी: सबस्क्रिप्शन थांबवा',
        demoPauseToggleSub:
          'सबस्क्रिप्शन गेटिंग दाखवण्यासाठी हे दुकान तात्पुरते ग्राहक अ‍ॅपमधून लपवा.',
        demoPauseBtn: 'डेमो: सबस्क्रिप्शन थांबवा',
        demoResumeBtn: 'पुन्हा सक्रिय करा',
        addStoreModalTitle: 'नवीन किराणा दुकान नोंदणी करा',
        addStoreModalSub: '५०० मीटरमध्ये नवीन दुकान जोडा. लाइव्ह होण्यासाठी ₹499/महिना प्लॅन सक्रिय करा.',
        shopNameLabel: 'किराणा दुकानाचे नाव',
        shopNamePlaceholder: 'उदा. वर्मा प्रोव्हिजन स्टोअर',
        ownerNameLabel: 'दुकानदाराचे नाव',
        ownerNamePlaceholder: 'उदा. राजेश वर्मा',
        distanceLabel: 'शेजारच्या केंद्रापासून अंतर (५०मी – ५००मी)',
        categoryLabel: 'दुकानाचा प्रकार',
        registerStoreCta: 'दुकान नोंदणी करा (₹499 सक्रियणाकडे)',
        registerUnlistedNote: '₹499/महिना पार्टनर प्लॅन सक्रिय होईपर्यंत नवीन दुकान अनलिस्टेड राहील.',
        toastActivatedSuffix: 'आता सत्यापित किराणा दुकान म्हणून लाइव्ह आहे!',
        toastActivatedSub: 'ग्राहक अ‍ॅप, ५००मी मॅप आणि AI स्प्लिट-राउटरवर त्वरित दिसू लागले.',
        toastPausedSuffix: 'चे सबस्क्रिप्शन थांबवले (ग्राहकांपासून लपवले)',
        toastPausedSub: 'पुन्हा सक्रिय करेपर्यंत ग्राहक अ‍ॅपवरून हटवले.',
        toastRegisteredSuffix: 'नोंदणी झाली! लाइव्ह होण्यासाठी ₹499/महिना सक्रिय करा.',
        toastRegisteredSub: 'ग्राहकांना दिसण्यासाठी ₹499 पार्टनर प्लॅन पूर्ण करा.',
        customerActiveStoresBadge: 'सक्रिय सत्यापित पार्टनर्स · १००% नफा दुकानदाराचा',
        customerNoActiveStoresTitle: 'जवळपास कोणतेही सक्रिय सबस्क्राइब्ड किराणा दुकान नाही',
        customerNoActiveStoresDesc:
          'सध्या सर्व दुकानांचे सबस्क्रिप्शन थांबवले आहे. ₹499/महिना प्लॅन सक्रिय करण्यासाठी दुकानदार डॅशबोर्ड उघडा.',
        customerGoMerchantCta: 'दुकानदार डॅशबोर्ड उघडा',
        econSaasBadge: 'झिरो-कमिशन पार्टनर SaaS उत्पन्न',
        econSaasTitle: '₹499/महिना फ्लॅट दुकानदार सबस्क्रिप्शन इंजिन',
        econSaasSub:
          'डार्क-स्टोअर अ‍ॅप्सच्या २५–३०% कमिशनऐवजी पडोसीमार्ट फक्त ₹499/महिना घेते — दुकानदार १००% कमाई ठेवतात.',
        econFlatFeeLabel: 'फ्लॅट पार्टनर सबस्क्रिप्शन',
        econ100KiranasLabel: '१०० स्थानिक किराणा = मासिक उत्पन्न (MRR)',
        econLiveActiveLabel: 'लाइव्ह सबस्क्राइब्ड दुकाने (५००मी)',
        econVsDarkStoreNote: '०% ऑर्डर कमिशन विरुद्ध डार्क-स्टोअर अ‍ॅप्सचे २५–३०% कमिशन',
      };
    case 'hi-Latn':
    default:
      return {
        livePartnerBadge: 'Live Partner • ₹499/mo Active ✓',
        notListedBadge: 'Not Listed • Pay ₹499 to Go Live',
        addStoreBtn: '+ Add Kirana Store',
        unlistedBannerTitle: 'Aapki Dukaan Abhi Customers Ko Nahi Dikh Rahi Hai',
        unlistedBannerSub:
          '500m PadosiMart Customer App par apni dukaan live list karne ke liye ₹499/month Partner Plan activate karein.',
        benefitListApp: 'List on PadosiMart 500m App',
        benefitZeroCommission: '0% Commission on Every Order',
        benefitVoiceKhata: 'AI Voice Alerts & Smart Khata',
        benefitWhatsappPromo: 'Local WhatsApp Promo Tools',
        payActivateCta: 'Pay ₹499/month & List My Kirana Store',
        checkoutModalTitle: 'Dukaandar Partner Subscription',
        planSummaryName: 'PadosiMart Kirana Partner Plan',
        planPriceLabel: '₹499 / month',
        planZeroCommNote: '0% Order Commission · Instant 500m Customer Listing',
        methodUpi: 'UPI (GPay / PhonePe / Paytm)',
        methodQr: 'QR Code',
        methodCard: 'Card',
        upiAppsHint: 'Instant UPI payment · Google Pay, PhonePe aur Paytm se valid',
        qrScanHint: 'Kisi bhi UPI app se BharatQR scan karein ya neeche 1-click Demo Activation tap karein',
        cardDemoHint: 'RuPay / Visa / Mastercard accepted · Zero extra charges',
        payNowDemoBtn: 'Pay ₹499 Now (Instant Demo Activation)',
        processingTitle: '₹499 UPI Payment Verify Ho Raha Hai...',
        processingSub: '500m Customer App aur AI Split-Router par store live ho raha hai',
        successTitle: 'Subscription Activated!',
        successSubPrefix: 'ab 500m ke customers ke liye LIVE hai.',
        receiptIdLabel: 'Digital Receipt ID',
        validUntilLabel: 'Valid Until',
        goToDashboardBtn: 'Orders Lena Shuru Karein',
        receiptModalTitle: 'Active Partner Subscription',
        activeStatusLabel: 'ACTIVE · Customer App Par Live',
        demoPauseToggleTitle: 'Demo Testing: Pause Subscription',
        demoPauseToggleSub:
          'Subscription gating test karne ke liye is dukaan ko temporarily Customer App aur 500m Map se hide karein.',
        demoPauseBtn: 'Demo: Pause Subscription',
        demoResumeBtn: 'Reactivate Subscription',
        addStoreModalTitle: 'Naya Kirana Store Register Karein',
        addStoreModalSub: '500m ke andar nayi dukaan jodein. Live karne ke liye ₹499/mo plan activate karein.',
        shopNameLabel: 'Kirana Shop Name',
        shopNamePlaceholder: 'e.g. Verma Provision Store',
        ownerNameLabel: 'Dukaandar / Owner Name',
        ownerNamePlaceholder: 'e.g. Rajesh Verma',
        distanceLabel: 'Neighborhood Center se Distance (50m – 500m)',
        categoryLabel: 'Store Category',
        registerStoreCta: 'Register Store (₹499 Activation Karein)',
        registerUnlistedNote: 'Nayi dukaan ₹499/month Partner Plan activate hone tak Unlisted rahegi.',
        toastActivatedSuffix: 'is now LIVE as a Verified Kirana Store!',
        toastActivatedSub: 'Customer App, 500m Map aur AI Split-Router par turant live ho gaya.',
        toastPausedSuffix: 'subscription paused (Customers se hidden)',
        toastPausedSub: 'Reactivate hone tak Customer App catalog, map aur router se hata diya gaya.',
        toastRegisteredSuffix: 'register ho gaya! Live karne ke liye ₹499/mo pay karein.',
        toastRegisteredSub: 'Customers ko dikhane ke liye ₹499 Partner Plan complete karein.',
        customerActiveStoresBadge: 'Active Verified Partners · 100% Margin to Dukaandar',
        customerNoActiveStoresTitle: 'Koi Active Subscribed Kirana Store Nearby Nahi Hai',
        customerNoActiveStoresDesc:
          'Abhi sabhi stores ka subscription paused hai. ₹499/month Partner Plan activate karne ke liye Merchant Dashboard kholein.',
        customerGoMerchantCta: 'Merchant Dashboard Kholein',
        econSaasBadge: 'ZERO-COMMISSION PARTNER SAAS REVENUE',
        econSaasTitle: '₹499/month Flat Dukaandar Subscription Engine',
        econSaasSub:
          'Dark-store apps ke 25–30% order commission ke bajaye PadosiMart sirf ₹499/month flat fee leta hai — har Kirana 100% kamaai rakhta hai.',
        econFlatFeeLabel: 'Flat Partner Subscription',
        econ100KiranasLabel: '100 Local Kiranas = Monthly MRR',
        econLiveActiveLabel: 'Live Subscribed Stores (500m Cluster)',
        econVsDarkStoreNote: '0% order commission vs 25–30% charged by dark-store apps',
      };
  }
}

export interface OrderHistoryStrings {
  tabLabel: string;
  tabShortLabel: string;
  pageTitle: string;
  pageSubtitle: string;
  viewCartCta: string;
  browseCatalogCta: string;
  metricOrders: string;
  metricCompleted: string;
  metricSaved: string;
  metricSpent: string;
  filterAll: string;
  filterCompleted: string;
  filterActive: string;
  filterCancelled: string;
  searchPlaceholder: string;
  statusDelivered: string;
  statusInProgress: string;
  statusCancelled: string;
  reorderBtn: string;
  addedViewCartBtn: string;
  trackLiveBtn: string;
  showDetails: string;
  hideDetails: string;
  savedPrefix: string;
  splitNote: string;
  emptyTitle: string;
  emptySubtitle: string;
  emptyFilteredTitle: string;
  emptyFilteredSubtitle: string;
  resetFiltersBtn: string;
  reorderFromHistoryBtn: string;
  itemsCountSuffix: string;
  addSingleItem: string;
  outOfStockTag: string;
}

export function getOrderHistoryStrings(language: AppLanguage): OrderHistoryStrings {
  switch (language) {
    case 'hi-IN':
      return {
        tabLabel: 'पुराने ऑर्डर',
        tabShortLabel: 'ऑर्डर',
        pageTitle: 'आपके पिछले ऑर्डर',
        pageSubtitle: 'पड़ोस के किराना से पूरे हुए ऑर्डर देखें और एक क्लिक में फिर से कार्ट में जोड़ें।',
        viewCartCta: 'कार्ट देखें',
        browseCatalogCta: 'दुकान देखें',
        metricOrders: 'कुल ऑर्डर',
        metricCompleted: 'डिलीवर हुए',
        metricSaved: 'डार्क-स्टोर से बचत',
        metricSpent: 'कुल खरीदारी',
        filterAll: 'सभी',
        filterCompleted: 'पूरे हुए',
        filterActive: 'चल रहे हैं',
        filterCancelled: 'रद्द',
        searchPlaceholder: 'ऑर्डर #, सामान या किराना दुकान खोजें...',
        statusDelivered: 'डिलीवर हो गया',
        statusInProgress: 'प्रगति पर है',
        statusCancelled: 'रद्द किया गया',
        reorderBtn: 'फिर से ऑर्डर करें',
        addedViewCartBtn: 'कार्ट में जोड़ा · देखें',
        trackLiveBtn: 'लाइव ट्रैक करें',
        showDetails: 'विवरण देखें',
        hideDetails: 'विवरण छुपाएं',
        savedPrefix: 'बचत',
        splitNote: 'स्प्लिट-राउटेड ऑर्डर',
        emptyTitle: 'अभी कोई पिछला ऑर्डर नहीं है',
        emptySubtitle: 'अपना पहला 500m किराना ऑर्डर करें — यह तुरंत यहां दिखाई देगा।',
        emptyFilteredTitle: 'इस फ़िल्टर से कोई ऑर्डर नहीं मिला',
        emptyFilteredSubtitle: 'खोज शब्द बदलें या सभी ऑर्डर देखने के लिए फ़िल्टर रीसेट करें।',
        resetFiltersBtn: 'फ़िल्टर रीसेट करें',
        reorderFromHistoryBtn: 'पिछले ऑर्डर से रीऑर्डर करें',
        itemsCountSuffix: 'आइटम',
        addSingleItem: '+ जोड़ें',
        outOfStockTag: 'स्टॉक में नहीं',
      };
    case 'bn-IN':
      return {
        tabLabel: 'পুরানো অর্ডার',
        tabShortLabel: 'অর্ডার',
        pageTitle: 'আপনার অর্ডার ইতিহাস',
        pageSubtitle: 'পাড়ার কিরানা থেকে সম্পন্ন অর্ডার দেখুন এবং এক ক্লিকে কার্টে যোগ করুন।',
        viewCartCta: 'কার্ট দেখুন',
        browseCatalogCta: 'দোকান দেখুন',
        metricOrders: 'মোট অর্ডার',
        metricCompleted: 'ডেলিভার হয়েছে',
        metricSaved: 'ডার্ক-স্টোর থেকে সঞ্চয়',
        metricSpent: 'মোট খরচ',
        filterAll: 'সব',
        filterCompleted: 'সম্পন্ন',
        filterActive: 'চলমান',
        filterCancelled: 'বাতিল',
        searchPlaceholder: 'অর্ডার #, পণ্য বা কিরানা দোকান খুঁজুন...',
        statusDelivered: 'ডেলিভার্ড',
        statusInProgress: 'পথে আছে',
        statusCancelled: 'বাতিল',
        reorderBtn: 'পুনরায় অর্ডার করুন',
        addedViewCartBtn: 'কার্টে যোগ হয়েছে · দেখুন',
        trackLiveBtn: 'লাইভ ট্র্যাক করুন',
        showDetails: 'বিস্তারিত',
        hideDetails: 'লুকান',
        savedPrefix: 'সঞ্চয়',
        splitNote: 'স্প্লিট-রাউটেড',
        emptyTitle: 'কোনো পুরানো অর্ডার নেই',
        emptySubtitle: 'আপনার প্রথম 500m কিরানা অর্ডার দিন — এখানে সাথে সাথে দেখা যাবে।',
        emptyFilteredTitle: 'কোনো মিল পাওয়া যায়নি',
        emptyFilteredSubtitle: 'অন্য শব্দ দিয়ে খুঁজুন বা ফিল্টার রিসেট করুন।',
        resetFiltersBtn: 'ফিল্টার রিসেট করুন',
        reorderFromHistoryBtn: 'পুরানো অর্ডার থেকে রিঅর্ডার',
        itemsCountSuffix: 'আইটেম',
        addSingleItem: '+ যোগ',
        outOfStockTag: 'স্টক নেই',
      };
    case 'mr-IN':
      return {
        tabLabel: 'मागील ऑर्डर',
        tabShortLabel: 'ऑर्डर',
        pageTitle: 'तुमचा ऑर्डर इतिहास',
        pageSubtitle: 'शेजारच्या किराणा दुकानातून पूर्ण झालेले ऑर्डर पहा आणि एका क्लिकवर पुन्हा कार्टमध्ये जोडा.',
        viewCartCta: 'कार्ट पहा',
        browseCatalogCta: 'दुकान पहा',
        metricOrders: 'एकूण ऑर्डर',
        metricCompleted: 'पूर्ण झालेले',
        metricSaved: 'डार्क-स्टोअरपेक्षा बचत',
        metricSpent: 'एकूण खर्च',
        filterAll: 'सर्व',
        filterCompleted: 'पूर्ण झालेले',
        filterActive: 'सुरू असलेले',
        filterCancelled: 'रद्द',
        searchPlaceholder: 'ऑर्डर #, वस्तू किंवा किराणा दुकान शोधा...',
        statusDelivered: 'डिलिव्हर झाले',
        statusInProgress: 'प्रगतीपथावर',
        statusCancelled: 'रद्द केले',
        reorderBtn: 'पुन्हा ऑर्डर करा',
        addedViewCartBtn: 'कार्टमध्ये जोडले · पहा',
        trackLiveBtn: 'लाइव्ह ट्रॅक करा',
        showDetails: 'तपशील पहा',
        hideDetails: 'तपशील लपवा',
        savedPrefix: 'बचत',
        splitNote: 'स्प्लिट-राउटेड ऑर्डर',
        emptyTitle: 'अजून कोणताही मागील ऑर्डर नाही',
        emptySubtitle: 'तुमचा पहिला 500m किराणा ऑर्डर करा — तो लगेच येथे दिसेल.',
        emptyFilteredTitle: 'या फिल्टरमध्ये कोणताही ऑर्डर नाही',
        emptyFilteredSubtitle: 'शोध बदला किंवा सर्व ऑर्डर पाहण्यासाठी फिल्टर रीसेट करा.',
        resetFiltersBtn: 'फिल्टर रीसेट करा',
        reorderFromHistoryBtn: 'मागील ऑर्डरमधून रीऑर्डर करा',
        itemsCountSuffix: 'वस्तू',
        addSingleItem: '+ जोडा',
        outOfStockTag: 'स्टॉक नाही',
      };
    case 'hi-Latn':
      return {
        tabLabel: 'Order History',
        tabShortLabel: 'Orders',
        pageTitle: 'Aapke Purane Orders',
        pageSubtitle: 'Pados ke Kirana se complete hue orders dekhein aur 1-click mein wapas cart mein add karein.',
        viewCartCta: 'View Cart',
        browseCatalogCta: 'Browse Store',
        metricOrders: 'Total Orders',
        metricCompleted: 'Completed',
        metricSaved: 'Saved vs Dark Stores',
        metricSpent: 'Total Spent',
        filterAll: 'All',
        filterCompleted: 'Completed',
        filterActive: 'In Progress',
        filterCancelled: 'Cancelled',
        searchPlaceholder: 'Order #, item ya Kirana store search karein...',
        statusDelivered: 'Delivered',
        statusInProgress: 'In Progress',
        statusCancelled: 'Cancelled',
        reorderBtn: 'Reorder',
        addedViewCartBtn: 'Added · View Cart',
        trackLiveBtn: 'Track Live',
        showDetails: 'Bill Details',
        hideDetails: 'Hide Details',
        savedPrefix: 'Saved',
        splitNote: 'Split-routed across 2 Kiranas',
        emptyTitle: 'Abhi koi past order nahi hai',
        emptySubtitle: 'Apna pehla 500m Kirana order place karein — yahan turant dikhai dega.',
        emptyFilteredTitle: 'Is filter mein koi order nahi mila',
        emptyFilteredSubtitle: 'Search query change karein ya sabhi orders dekhne ke liye filter reset karein.',
        resetFiltersBtn: 'Reset Filters',
        reorderFromHistoryBtn: 'Reorder from Past Orders',
        itemsCountSuffix: 'items',
        addSingleItem: '+ Add',
        outOfStockTag: 'Out of stock',
      };
    case 'en-IN':
    default:
      return {
        tabLabel: 'Order History',
        tabShortLabel: 'Orders',
        pageTitle: 'Order History',
        pageSubtitle: 'Review your past neighborhood Kirana deliveries and add completed baskets back to your cart in one tap.',
        viewCartCta: 'View Cart',
        browseCatalogCta: 'Browse Catalog',
        metricOrders: 'Total Orders',
        metricCompleted: 'Completed',
        metricSaved: 'Saved vs Dark Stores',
        metricSpent: 'Total Spent',
        filterAll: 'All',
        filterCompleted: 'Completed',
        filterActive: 'In Progress',
        filterCancelled: 'Cancelled',
        searchPlaceholder: 'Search by order ID, item, or Kirana store...',
        statusDelivered: 'Delivered',
        statusInProgress: 'In Progress',
        statusCancelled: 'Cancelled',
        reorderBtn: 'Reorder',
        addedViewCartBtn: 'Added · View Cart',
        trackLiveBtn: 'Track Live',
        showDetails: 'Order Details',
        hideDetails: 'Hide Details',
        savedPrefix: 'Saved',
        splitNote: 'Split-routed across 2 Kiranas',
        emptyTitle: 'No past orders yet',
        emptySubtitle: 'Place your first 500m Kirana order and it will appear right here for quick reordering.',
        emptyFilteredTitle: 'No orders match your filter',
        emptyFilteredSubtitle: 'Try clearing your search or switching back to all orders.',
        resetFiltersBtn: 'Reset Filters',
        reorderFromHistoryBtn: 'Reorder from Past Orders',
        itemsCountSuffix: 'items',
        addSingleItem: '+ Add',
        outOfStockTag: 'Out of stock',
      };
  }
}



