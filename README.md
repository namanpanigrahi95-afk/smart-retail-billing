# 🟢 Billora: Smart Retail Billing System

A fast, GST-ready **point-of-sale (POS) and billing app** for supermarkets, mini-marts and kirana stores.
Cashiers create bills in seconds, stock updates automatically, and owners get a live dashboard plus
**AI insights from Google Gemini** on what to restock and promote.

> Built by **Naman** for the Hexavora Internship Program (first real-world project).

### 🔗 Live demo: **https://namanpanigrahi95-afk.github.io/smart-retail-billing/**

**Demo logins** (shown on the login page as buttons):

| Role | Email | Password |
|------|-------|----------|
| Admin (owner) | `admin@billora.in` | `admin123` |
| Cashier | `cashier@billora.in` | `cashier123` |

## 📸 Screenshots

| Overview | Billing counter |
|---|---|
| ![Overview](docs/screenshots/dashboard.png) | ![Billing](docs/screenshots/billing.png) |
| **Receipt with UPI QR** | **AI Insights** |
| ![Receipt](docs/screenshots/receipt.png) | ![AI Insights](docs/screenshots/insights.png) |

---

## ✨ Features

| Screen | What it does |
|--------|--------------|
| **Login** | Admin and Cashier roles. Passwords hashed with bcrypt, sessions use JWT. Every attempt is logged. |
| **Overview** (admin) | Today's sales, avg bill, profit estimate, stock alerts, 7-day sales chart, payment mix (UPI/Cash/Card), best sellers, recent bills. |
| **Billing Counter** | Search by name or **scan barcode + Enter**, category filters, cart with +/- qty, ₹ discount, live **CGST + SGST**, payment mode, customer name & phone. |
| **Receipt** | Bill number, GST breakup, **UPI QR code** for payment, **Print**, and **Share on WhatsApp**. |
| **Inventory** (admin) | Add / edit / delete products: barcode, category, cost price, MRP, GST slab (0/5/12/18/28%), stock, low-stock alert level. Margin and status calculated automatically. |
| **Sales History** | Search old bills by bill no, customer or phone, and reopen / reprint any receipt. Cashiers see only their own bills. |
| **AI Insights** (admin) | Gemini analyses 14 days of sales + stock: summary, restock plan, slow movers, tips, plus a chat advisor. Falls back to rule-based insights if no API key is set. |
| **Staff & Security** (admin) | Add staff, enable/disable accounts, view the login activity log (IP, device, success/failure). |

## 🧱 Tech stack (100% free)

| Layer | Tech |
|-------|------|
| Frontend | React 19 + Vite, React Router, Recharts, qrcode.react, lucide-react |
| Backend | Node.js + Express (REST API) |
| Database | MongoDB Atlas (free M0) via Mongoose |
| AI | Google Gemini API (`gemini-2.5-flash`) via `@google/genai` |
| Hosting | Render (free web service), code on GitHub |

## 🔌 How the pieces connect

```
 Browser (React)  ──fetch /api/... + JWT──▶  Express server (Render)  ──Mongoose──▶  MongoDB Atlas
                                                     │
                                                     └──@google/genai──▶  Google Gemini (AI insights)
```

In production one Express server serves **both** the built React files and the `/api` routes, so there is one URL and no CORS setup.

### API endpoints

| Method | Endpoint | Purpose | Access |
|--------|----------|---------|--------|
| POST | `/api/auth/login` | Log in, get a JWT token | Public |
| GET | `/api/auth/me` | Current user | Logged in |
| GET | `/api/products?q=&category=` | List / search products | Logged in |
| POST / PUT / DELETE | `/api/products[/:id]` | Manage products | Admin |
| POST | `/api/bills` | Create a bill (server calculates GST, reduces stock) | Logged in |
| GET | `/api/bills?q=` · `/api/bills/:id` | Sales history / one bill | Logged in |
| GET | `/api/dashboard` | KPIs, charts, alerts | Admin |
| GET / POST / PATCH | `/api/users[/:id]` | Staff accounts | Admin |
| GET | `/api/logs` | Login activity | Admin |
| POST | `/api/ai/insights` · `/api/ai/chat` | Gemini insights & chat | Admin |

### What happens when you click "Generate bill"
1. React sends only **product IDs + quantities** (plus discount, customer, payment mode) with the JWT token.
2. `requireAuth` middleware checks the token.
3. The server loads each product's **real price and GST rate from MongoDB** (the browser can't change prices).
4. Stock is reduced with an atomic update `stock ≥ qty → stock − qty`; if any item is short, earlier items are rolled back.
5. Totals: prices include GST (MRP), so `taxable = amount × 100 / (100 + GST%)`, and GST is split 50/50 into CGST and SGST.
6. A running bill number (`BIL-2026-00042`) comes from the `counters` collection; the bill is saved and returned to show the receipt.

## 📁 Project structure

```
server/                    Express API
  src/index.js             app setup, routes, serves React build
  src/db.js                MongoDB connection
  src/seed.js              demo users, products and 2 weeks of bills
  src/models/              User, Product, Bill, Counter, LoginLog
  src/routes/              auth, products, bills, admin (dashboard, users, logs, ai)
  src/middleware/auth.js   requireAuth (JWT) and requireAdmin
  src/services/            billing maths, dashboard stats, Gemini AI
client/                    React app (Vite)
  src/api.js               fetch helper that adds the token (or uses demo mode)
  src/demo/mockServer.js   in-browser copy of the API for the GitHub Pages demo
  src/AuthContext.jsx      remembers the logged-in user
  src/components/          Layout (top nav), Modal, Receipt
  src/pages/               Login, Dashboard, Billing, Inventory, Sales, Insights, Staff
```

## 🚀 Run it locally

You need Node.js 20+ and a MongoDB connection string (free from MongoDB Atlas, or a local MongoDB).

```bash
git clone https://github.com/namanpanigrahi95-afk/smart-retail-billing.git
cd smart-retail-billing
npm run install-all
cp server/.env.example server/.env    # then fill in MONGODB_URI, JWT_SECRET, GEMINI_API_KEY
npm run dev:server                    # API on http://localhost:5000 (creates demo data on first run)
npm run dev:client                    # website on http://localhost:5173
```

## 🌐 Two ways Billora runs

| | Live demo (GitHub Pages) | Full version (server) |
|---|---|---|
| Where | `namanpanigrahi95-afk.github.io/smart-retail-billing` | Render / any Node.js host |
| Backend | `client/src/demo/mockServer.js` answers the **same `/api` routes inside the browser** | Express server in `/server` |
| Database | Browser `localStorage` (each visitor gets their own demo data) | MongoDB Atlas |
| AI Insights | Rule-based analysis in the browser | Google Gemini API |
| Deploy | Automatic on every push via `.github/workflows/pages.yml` | `render.yaml` |

GitHub Pages can only host static files (HTML, CSS, JS), so it cannot run Node.js or MongoDB. To give a
working public demo for free, the React app is built with `VITE_DEMO=true`; then `src/api.js` sends each
request to the in-browser mock server instead of the network. Because the mock uses the **same URLs, rules
and JSON shapes** as the real Express API (login, products, bills with GST + stock checks, dashboard, staff,
logs), none of the pages had to change. Switching back to the real server is just a build without `VITE_DEMO`.

## ☁️ Deploy the full version for free (Render + MongoDB Atlas)

1. **MongoDB Atlas**: create a free M0 cluster, a database user, allow access from `0.0.0.0/0`, and copy the connection string.
2. **Gemini key**: create a free API key at [aistudio.google.com](https://aistudio.google.com/apikey).
3. **Render**: New → Web Service → connect this GitHub repo.
   - Build command: `npm run build`
   - Start command: `npm start`
   - Environment variables: `MONGODB_URI`, `JWT_SECRET` (any long random text), `GEMINI_API_KEY`
4. Open the Render URL. Demo data is created automatically on the first start.

> Free Render services sleep after 15 minutes without traffic; the first visit after that takes ~30–50 seconds to wake up.

## 🛣️ Future ideas
Camera barcode scanning on phones · OTP two-step login · loyalty points · supplier purchase orders · GSTR-1 export · offline mode.
