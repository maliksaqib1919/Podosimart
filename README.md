# PadosiMart — Zero-Inventory Quick Commerce & Kirana SaaS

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
  - **AI Hinglish Voice-to-Cart Bar** (Web Speech API `hi-IN`/`en-IN` + text + 1-tap demo chips).
  - **Aggregated 500m Neighborhood Catalog** pooling live inventory across *Sharma Kirana Store (180m)*, *Gupta General Store (310m)*, and *Patel Daily Needs (440m)*.
  - **AI Smart Split-Router & Substitute Advisor** that automatically fulfills out-of-stock items from the next nearest stocked Kirana and suggests smart local substitutes if an item is unavailable everywhere.
  - **Live 500m Google Maps System** with store pins, walking route polylines, opt-in GPS centering, and animated helper-on-foot delivery tracking.
  - **Verified Neighbor Smart Khata Gate** (Verified neighbors unlock COD + Smart Khata credit; Guests are limited to COD).
  - **Live 4-Step Delivery Tracker**, WhatsApp reorder link, and **Post-Delivery 1–5 Star Rating & Feedback**.
- **Merchant App (Dukaandar Dashboard):**
  - **Store Switcher** across all 3 neighborhood Kiranas with live KPI strip (Orders, 100% Margin Kept, ₹499/mo Flat SaaS, Pending Khata, Live Customer Star Rating).
  - **Live Incoming Orders & Auto-Billing Queue** with synthesized chime + Hinglish spoken voice alerts (`window.speechSynthesis`), zero-math-error digital bills, and 1-tap progression (*Accept & Auto-Bill → Dispatch Helper on Foot → Mark Delivered*).
  - **High-Demand Restock Alerts** flagging items that consistently sell out within 24 hours based on stock-out & order velocity, with 1-tap restock and distributor WhatsApp ordering.
  - **AI Voice Stock Sync & 1-Tap Inventory** that immediately updates Customer App routing across browser tabs.
  - **Smart Khata Ledger** with one-click polite Hinglish AI WhatsApp reminders and settlement tracking.
- **Unit Economics & Impact (For Judges):**
  - Interactive ₹150–₹1,000 basket slider comparing Blinkit/Zepto vs. PadosiMart across customer savings, Kirana profit retained, and monthly local economy retention.

---

## AI Architecture (`gemini-4-hydrogen` + Resilient Fallback)

All live Gemini AI calls run securely through server-side Express routes (`/api/ai/*`) using `@google/genai` with `gemini-4-hydrogen` and strict JSON `responseSchema` enforcement, paired with a zero-latency local Hinglish engine fallback so the live demo never crashes even offline:

| Feature | Server Endpoint | Gemini Capability | Local Fallback |
| --- | --- | --- | --- |
| **1. Hinglish Voice-to-Cart** | `POST /api/ai/parse-cart` | Structured JSON `{ itemId, quantity }` + friendly 1-line Hinglish confirmation; maps synonyms (`doodh`, `aata`, `namak`, `tel`, `anda`, `chai patti`) | Rule-based multi-segment Hinglish + Hindi numeral parser |
| **2. Smart Split-Router & Substitute Advisor** | `POST /api/ai/split-advisor` | Concise split-routing explanation + 1 smart local in-stock substitute for unavailable items | Category & Kirana staple substitute matcher |
| **3. Merchant AI Voice Stock Sync** | `POST /api/ai/parse-stock` | Structured JSON `{ itemId, inStock }` from Hinglish commands (*"Aaj doodh khatam ho gaya"*, *"Atta wapas aa gaya"*) | Hinglish stock-in / stock-out intent detector |
| **4. Smart Khata WhatsApp Writer** | `POST /api/ai/khata-reminder` | Culturally polite Hinglish neighbor reminder personalized with customer name, items, and ₹ balance | Polite neighborly Hinglish WhatsApp template |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend / AI Proxy:** Node.js, Express, `@google/genai` (`gemini-4-hydrogen`)
- **Maps & Routing:** Google Maps Platform (`@vis.gl/react-google-maps`, `AdvancedMarker`, `Circle`, modern Routes API `Route.computeRoutes` walking routes)
- **Voice & Sync:** Browser Web Speech API (`hi-IN` / `en-IN`), Web Audio API counter chime, `window.speechSynthesis` Hinglish order announcer, `localStorage` + cross-tab `storage` event live state sync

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
