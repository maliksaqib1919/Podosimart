## 🛒 PadosiMart — Voice-First Hyperlocal Grocery Web App

🏆 **3rd Place (Second Runner-up) out of 850+ participants** at the *Code to Cart: AI × E-commerce Hackathon* (KartAI × CodeXcelerate).

🔗 **Live Demo:** [padosimart.vercel.app](https://padosimart.vercel.app)

---

## 💡 The Problem
Most quick-commerce apps are built for users who are comfortable typing and navigating in English. This leaves out elderly users and local families who prefer ordering daily essentials from their neighbourhood kirana store.

## ✨ What PadosiMart Does
PadosiMart connects local kirana stores within a **500m radius** to nearby customers through a simple, voice-first ordering flow and a live shopkeeper panel.

- **🎙️ Multilingual Voice Ordering:** Powered by **Gemini 2.5 Flash** (Meera, Nayan, and Vikram personas), customers can speak naturally in **Hindi, Hinglish, Marathi, or Bengali** to add items and quantities directly to their cart.
- **🔐 4-Digit Voice PIN:** Prevents accidental orders by verifying a spoken 4-digit PIN before checkout.
- **🏪 Live Dukandar Mode:** Real-time shopkeeper dashboard synced via **Supabase PostgreSQL (Realtime + 2.5s polling fallback)**. Orders placed on a phone pop up on the shopkeeper's screen within seconds, with one-tap status updates (*Packing*, *Out for Delivery*, *Delivered*) and humanized customer messages.
- **🗺️ Zero-Cost Hyperlocal Maps:** Uses open-source **Leaflet + OSRM** for store discovery and delivery routing without paid Maps API costs.

---

## 🛠️ Tech Stack
- **Frontend:** React, Vite
- **Voice AI:** Google Gemini 2.5 Flash
- **Backend & Realtime Sync:** Supabase (PostgreSQL, Realtime)
- **Maps & Routing:** Leaflet, OSRM
- **Deployment:** Vercel

---

## 👥 Team PadosiMart
Built in 48 hours for Code to Cart 2026.

 PadosiMart — Zero-Inventory Quick Commerce & Kiran# 🛒 PadosiMart — Voice-First Hyperlocal Grocery Web App

🏆 **3rd Place (Second Runner-up) out of 850+ participants** at the *Code to Cart: AI × E-commerce Hackathon* (KartAI × CodeXcelerate).

🔗 **Live Demo:** [padosimart.vercel.app](https://padosimart.vercel.app)

---

## 💡 The Problem
Most quick-commerce apps are built for users who are comfortable typing and navigating in English. This leaves out elderly users and local families who prefer ordering daily essentials from their neighbourhood kirana store.

## ✨ What PadosiMart Does
PadosiMart connects local kirana stores within a **500m radius** to nearby customers through a simple, voice-first ordering flow and a live shopkeeper panel.

- **🎙️ Multilingual Voice Ordering:** Powered by **Gemini 2.5 Flash** (Meera, Nayan, and Vikram personas), customers can speak naturally in **Hindi, Hinglish, Marathi, or Bengali** to add items and quantities directly to their cart.
- **🔐 4-Digit Voice PIN:** Prevents accidental orders by verifying a spoken 4-digit PIN before checkout.
- **🏪 Live Dukandar Mode:** Real-time shopkeeper dashboard synced via **Supabase PostgreSQL (Realtime + 2.5s polling fallback)**. Orders placed on a phone pop up on the shopkeeper's screen within seconds, with one-tap status updates (*Packing*, *Out for Delivery*, *Delivered*) and humanized customer messages.
- **🗺️ Zero-Cost Hyperlocal Maps:** Uses open-source **Leaflet + OSRM** for store discovery and delivery routing without paid Maps API costs.

---

## 🛠️ Tech Stack
- **Frontend:** React, Vite
- **Voice AI:** Google Gemini 2.5 Flash
- **Backend & Realtime Sync:** Supabase (PostgreSQL, Realtime)
- **Maps & Routing:** Leaflet, OSRM
- **Deployment:** Vercel

---

## 👥 Team PadosiMart
Built in 48 hours for Code to Cart 2026.
a SaaS

**AI-powered 500m walk-delivery quick commerce for Tier-2 and Tier-3 neighborhoods in India.**

PadosiMart connects neighborhood shoppers with 3+ local Kirana stores within a 500-meter walking radius—eliminating dark-store warehouses, gig bike fleets, delivery fees, and 18–25% aggregator commissions.

---

## Problem Statement

1. **Dark-store quick commerce doesn't work for Bharat (Tier-2 / Tier-3 towns):**
   - Urban quick-commerce platforms rely on expensive dark-store leases (~₹1.8L/mo) and motorized rider fleets (~₹38–₹55/order), forcing ₹60+ extra in Handling, Delivery, and Surge fees on every ₹300 basket.
   - Local family-run Kirana stores lose neighborhood repeat demand while sitting 200 meters from the customer with idle counter helpers.
2. **Digital friction for everyday Indian shoppers & Dukaandars:**
   - Shoppers in Tier-2/3 towns prefer speaking Hinglish (*"2 packet Amul doodh, 1 bread aur 1 aata bhej do"*) over navigating English SKU catalogs.
   - Shopkeepers rarely update complex ERP inventory dashboards—they need hands-free voice stock sync, automated digital billing, and polite verified Smart Khata credit tracking.

---

## Solution & Core Experiences

PadosiMart unifies three live, synchronized views in one mobile-first web application:

- **Customer App (Shopper View):**
  - **AI Hinglish Voice-to-Cart Bar** (Web Speech API `hi-IN`/`en-IN` + Gemini audio transcription + text + 1-tap demo chips).
  - **AI "Parchi" Scanner (Photo-to-Cart):** Upload or snap a photo of a handwritten Hindi/Hinglish/English grocery slip—or run the 1-click **Demo Handwritten Parchi**—and watch Gemini Vision extract items with live multi-shop routing tags and 1-click Add All to Cart.
  - **AI "Aaj Kya Banaye?" Budget Bundle Maker:** Collapsible combo generator with custom `₹` budget input and 3 one-tap combos (*₹150 Shaam ki Chai & Snacks*, *₹300 Morning Breakfast Combo*, *₹500 Weekly Kitchen Essentials*) built strictly from currently IN-STOCK neighborhood items.
  - **Aggregated 500m Neighborhood Catalog** pooling live inventory across *Sharma Kirana Store (180m)*, *Gupta General Store (310m)*, and *Patel Daily Needs (440m)*.
  - **AI Smart Split-Router & Substitute Advisor** that automatically fulfills out-of-stock items from the next nearest stocked Kirana and suggests smart local substitutes if an item is unavailable everywhere.
  - **Live 500m Google Maps System** with store pins, walking route polylines, opt-in GPS centering, and animated helper-on-foot delivery tracking.
  - **Verified Neighbor Smart Khata Gate** (Verified neighbors unlock COD + Smart Khata credit; Guests are limited to COD).
  - **Live 4-Step Delivery Tracker**, WhatsApp reorder link, and **Post-Delivery 1–5 Star Rating & Feedback**.
- **Merchant App (Dukaandar Dashboard):**
  - **Store Switcher** across all 3 neighborhood Kiranas with live KPI strip (Orders, 100% Margin Kept, ₹499/mo Flat SaaS, Pending Khata, Live Customer Star Rating) plus **Live Operations** & **Order History (7-Day Revenue Chart)** sub-tabs.
  - **Live Incoming Orders & Auto-Billing Queue** with real-time counter ping chime, visual radar banner, natural human Hinglish voice alerts (`gemini-3.8-flash-tts`), zero-math-error digital bills, and 1-tap progression (*Accept & Auto-Bill → Dispatch Helper on Foot → Mark Delivered*).
  - **AI Merchant Growth Toolkit (AI Growth & Insights):**
    - **AI Local WhatsApp Promo Generator** (Rainy Day Chai-Maggi Deal, Morning Fresh Milk Alert, Weekend Atta & Oil Offer, or custom deal → catchy Hinglish broadcast offer + 1-click WhatsApp share).
    - **AI Smart Restock Alert Card** dynamically scanning the selected store's out-of-stock SKUs with actionable distributor recommendations and 1-tap **Mark All Restocked**.
    - **AI Khata Trust Score (Fraud Protection)** inside the Smart Khata Ledger showing per-neighbor AI Trust Scores & safe credit limits alongside a `High Risk / Unverified → COD Only` safeguard.
  - **Neighborhood Order Hotspot Mini-Heatmap** (Google Maps + Deck.gl) & **24h High-Demand Restock Alerts**.
  - **AI Voice Stock Sync & 1-Tap Inventory** that immediately updates Customer App routing across browser tabs.
  - **Smart Khata Ledger** with one-click polite Hinglish AI WhatsApp reminders and settlement tracking.
- **Unit Economics & Impact (For Judges):**
  - Interactive ₹150–₹1,000 basket slider comparing Blinkit/Zepto vs. PadosiMart across customer savings, Kirana profit retained, and monthly local economy retention.

---

## AI Architecture (`gemini-2.5-flash` / `gemini-4-hydrogen` + Live Voice & Resilient Fallback)

All live Gemini AI calls run securely through server-side Express routes (`/api/ai/*` and `/api/live`) using `@google/genai` with strict JSON `responseSchema` enforcement, paired with a zero-latency local Hinglish engine fallback so the live demo never crashes even offline:

| Feature | Server Endpoint | Gemini Capability | Local Fallback |
| --- | --- | --- | --- |
| **1. Hinglish Voice-to-Cart** | `POST /api/ai/parse-cart` | Structured JSON `{ itemId, quantity }` + friendly 1-line Hinglish confirmation; maps synonyms (`doodh`, `aata`, `namak`, `tel`, `anda`, `chai patti`) | Rule-based multi-segment Hinglish + Hindi numeral parser |
| **2. AI "Parchi" Scanner (Photo-to-Cart)** | `POST /api/ai/scan-parchi` | `gemini-2.5-flash` multimodal Vision extracts handwritten Hindi/Hinglish/English grocery lists into catalog `{ itemId, quantity }` with live multi-shop routing | Instant local Hinglish parchi parser & Demo Handwritten Parchi |
| **3. AI "Aaj Kya Banaye?" Budget Bundle Maker** | `POST /api/ai/budget-bundle` | `gemini-2.5-flash` builds an optimized Indian meal/essentials combo strictly from currently IN-STOCK items within the shopper's `₹` budget | Budget-aware Indian combo knapsack builder |
| **4. Smart Split-Router & Substitute Advisor** | `POST /api/ai/split-advisor` | Concise split-routing explanation + 1 smart local in-stock substitute for unavailable items | Category & Kirana staple substitute matcher |
| **5. Merchant AI Voice Stock Sync** | `POST /api/ai/parse-stock` | Structured JSON `{ itemId, inStock }` from Hinglish commands (*"Aaj doodh khatam ho gaya"*, *"Atta wapas aa gaya"*) | Hinglish stock-in / stock-out intent detector |
| **6. AI Merchant Growth Toolkit (Promos & Restock)** | `POST /api/ai/merchant-promo`, `POST /api/ai/restock-insight` | `gemini-2.5-flash` generates polite Hinglish WhatsApp local deals and dynamic out-of-stock distributor restock alerts | Curated local Kirana promo & restock advisor templates |
| **7. Smart Khata WhatsApp Writer & Trust Score** | `POST /api/ai/khata-reminder` | Culturally polite Hinglish neighbor reminder personalized with customer name, items, and ₹ balance + AI Trust Score fraud protection | Polite neighborly Hinglish WhatsApp template |
| **8. Live Human Voice AI & Mic Transcription** | `WS /api/live`, `POST /api/ai/tts`, `POST /api/ai/transcribe` | `gemini-3.8-live` two-way calls, `gemini-3.8-flash-tts` natural human Hinglish voice personas, and `gemini-3.5-transcribe` audio transcription | Browser Web Speech & Audio fallback |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend / AI Proxy:** Node.js, Express, `ws`, `@google/genai` (`gemini-2.5-flash`, `gemini-4-hydrogen`, `gemini-3.8-live`, `gemini-3.8-flash-tts`, `gemini-3.5-transcribe`)
- **Maps & Routing:** Google Maps Platform (`@vis.gl/react-google-maps`, `AdvancedMarker`, `Circle`, modern Routes API `Route.computeRoutes` walking routes, Deck.gl `HeatmapLayer`)
- **Voice & Sync:** Gemini Live API & Flash TTS natural human speech, Browser Web Speech API (`hi-IN` / `en-IN`), Web Audio API counter ping chime, `localStorage` + cross-tab `storage` event live state sync

---

## Local Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your keys:
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   VITE_GOOGLE_MAPS_API_KEY="your-google-maps-api-key"
   ```
   *(In Google AI Studio Build, keys are injected automatically via Settings > Secrets and Google Maps setup—no manual client key entry required.)*

3. **Run the full-stack development server (port 3000):**
   ```bash
   npm run dev
   ```

4. **Type-check and build for production:**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Hackathon Demo Flow (60-Second Walkthrough)

1. In **Customer App**, tap the Hinglish demo chip **"2 Amul milk, 1 bread aur 1 aata bhej do"** — Gemini AI parses the Hinglish request into the cart, and the **AI Smart Split-Router** automatically routes Amul Milk & Bread to *Gupta General Store (310m)* while keeping Atta at *Sharma Kirana Store (180m)* on the live 500m map.
2. Toggle **Customer Verification** between *Ramesh Verma (Verified Neighbor)* and *Guest* to see **Smart Khata** unlock/lock, then place the order with **₹0 delivery fee** (saving ₹60).
3. Switch to **Merchant App (Dukaandar)** — hear the Hinglish voice alert, advance the order through **Accept & Auto-Bill → Dispatch Helper on Foot → Mark Delivered**, test **AI Voice Stock Sync** (*"Amul milk stock mein aa gaya"*), and send a **Polite AI WhatsApp Khata Reminder**.
4. Return to **Customer App** to submit a **5-star delivery rating** (live-synced back to the Merchant KPI strip), then open **Unit Economics & Impact** to explore the interactive ₹150–₹1,000 savings slider.
