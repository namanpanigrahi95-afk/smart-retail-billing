// ============================================================================
// DEMO MODE "server" that runs inside the browser.
// GitHub Pages can only host static files (no Node.js, no MongoDB), so for the
// live demo the same API routes are answered here and data is kept in the
// browser's localStorage. The real Express + MongoDB server is in /server and
// uses exactly the same routes and data shapes, so the React pages don't change.
// ============================================================================
import { PRODUCTS } from './seedData';

const KEY = 'billora_demo_db_v1';
const r2 = (n) => Math.round(n * 100) / 100;
const IST = 330 * 60e3;
const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16);
const now = () => new Date().toISOString();

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('billora:' + text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- "Database" in localStorage ----------
let db = null;
const save = () => localStorage.setItem(KEY, JSON.stringify(db));

async function load() {
  if (db) return db;
  const raw = localStorage.getItem(KEY);
  db = raw ? JSON.parse(raw) : await seed();
  return db;
}

export async function resetDemo() {
  db = await seed();
}

// ---------- Bill maths (same formula as server/src/services/billing.js) ----------
function calculateBill(lines, discountInput = 0) {
  const items = lines.map(({ product, qty }) => ({
    product: product._id, name: product.name, barcode: product.barcode, qty,
    price: product.price, costPrice: product.costPrice, gstRate: product.gstRate,
    lineTotal: r2(product.price * qty),
  }));
  const subtotal = r2(items.reduce((s, i) => s + i.lineTotal, 0));
  const discount = r2(Math.min(Math.max(Number(discountInput) || 0, 0), subtotal));
  const total = r2(subtotal - discount);
  const factor = subtotal > 0 ? total / subtotal : 0;
  const taxableAmount = r2(items.reduce((s, i) => s + (i.lineTotal * factor * 100) / (100 + i.gstRate), 0));
  const gst = r2(total - taxableAmount);
  const cgst = r2(gst / 2);
  return { items, subtotal, discount, taxableAmount, cgst, sgst: r2(gst - cgst), total };
}

// ---------- Demo data (same as server/src/seed.js) ----------
async function seed() {
  const rand = (n) => Math.floor(Math.random() * n);
  const users = [
    { _id: 'u-admin', name: 'Aarav Mehta', email: 'admin@billora.in', role: 'admin', active: true, passwordHash: await sha256('admin123'), createdAt: now() },
    { _id: 'u-cashier', name: 'Priya Sharma', email: 'cashier@billora.in', role: 'cashier', active: true, passwordHash: await sha256('cashier123'), createdAt: now() },
  ];
  const products = PRODUCTS.map(([name, category, unit, costPrice, price, gstRate, stock, lowStockLimit], i) => ({
    _id: 'p' + (i + 1), name, category, unit, costPrice, price, gstRate, stock, lowStockLimit,
    barcode: `890${String(1234500 + i * 7).padStart(10, '0')}`,
  }));
  const names = ['', '', 'Rohan Gupta', 'Sneha Iyer', 'Vikram Singh', 'Ananya Das', 'Kabir Khan', 'Meera Nair'];
  const modes = ['UPI', 'UPI', 'UPI', 'Cash', 'Cash', 'Card'];
  const popularity = products.map((p, i) => ([11, 17, 19].includes(i) ? 0 : i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 1));
  const weighted = products.flatMap((p, i) => Array(popularity[i]).fill(p));
  const bills = [];
  for (let day = 13; day >= 0; day--) {
    const count = 4 + rand(6);
    for (let b = 0; b < count; b++) {
      const when = new Date(Date.now() + IST);
      when.setUTCDate(when.getUTCDate() - day);
      when.setUTCHours(9 + rand(12), rand(60), 0, 0);
      when.setTime(when.getTime() - IST);
      if (when > new Date()) when.setTime(Date.now() - (1 + rand(50)) * 60e3);
      const picked = new Map();
      for (let l = 0, n = 1 + rand(4); l < n; l++) {
        const p = weighted[rand(weighted.length)];
        picked.set(p._id, { product: p, qty: (picked.get(p._id)?.qty || 0) + 1 + rand(2) });
      }
      const name = names[rand(names.length)];
      const cashier = b % 3 === 0 ? users[0] : users[1];
      bills.push({
        _id: uid(), ...calculateBill([...picked.values()], rand(5) === 0 ? 10 : 0),
        paymentMode: modes[rand(modes.length)], customerName: name,
        customerPhone: name ? `98${String(10000000 + rand(89999999))}` : '',
        cashier: cashier._id, cashierName: cashier.name, createdAt: when.toISOString(),
      });
    }
  }
  bills.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const year = new Date().getFullYear();
  bills.forEach((b, i) => (b.billNo = `BIL-${year}-${String(i + 1).padStart(5, '0')}`));
  const data = { users, products, bills, logs: [], counter: bills.length };
  localStorage.setItem(KEY, JSON.stringify(data));
  return data;
}

// ---------- Stats (same logic as server/src/services/stats.js) ----------
const istDay = (d) => new Date(new Date(d).getTime() + IST).toISOString().slice(0, 10);

function dashboard() {
  const today = istDay(new Date());
  const days30 = Date.now() - 30 * 864e5;
  const todayBills = db.bills.filter((b) => istDay(b.createdAt) === today);
  const recent30 = db.bills.filter((b) => new Date(b.createdAt) >= days30);
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const key = istDay(d);
    const list = db.bills.filter((b) => istDay(b.createdAt) === key);
    week.push({
      date: key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Kolkata' }),
      sales: r2(list.reduce((s, b) => s + b.total, 0)), bills: list.length,
    });
  }
  const top = {};
  recent30.forEach((b) => b.items.forEach((i) => {
    top[i.name] = top[i.name] || { name: i.name, qty: 0, revenue: 0 };
    top[i.name].qty += i.qty; top[i.name].revenue += i.lineTotal;
  }));
  const pay = {};
  recent30.forEach((b) => {
    pay[b.paymentMode] = pay[b.paymentMode] || { mode: b.paymentMode, amount: 0, count: 0 };
    pay[b.paymentMode].amount += b.total; pay[b.paymentMode].count++;
  });
  const todaySales = r2(todayBills.reduce((s, b) => s + b.total, 0));
  return {
    todaySales, todayBills: todayBills.length,
    avgBill: todayBills.length ? r2(todaySales / todayBills.length) : 0,
    todayProfit: r2(todayBills.reduce((s, b) => s + b.items.reduce((t, i) => t + (i.price - i.costPrice) * i.qty, 0) - b.discount, 0)),
    totalBills: db.bills.length, productCount: db.products.length,
    stockValue: r2(db.products.reduce((s, p) => s + p.costPrice * p.stock, 0)),
    lowStock: db.products.filter((p) => p.stock > 0 && p.stock <= p.lowStockLimit),
    outOfStock: db.products.filter((p) => p.stock === 0),
    week,
    topProducts: Object.values(top).sort((a, b) => b.qty - a.qty).slice(0, 5).map((t) => ({ ...t, revenue: r2(t.revenue) })),
    payments: Object.values(pay).map((p) => ({ ...p, amount: r2(p.amount) })),
    recentBills: [...db.bills].reverse().slice(0, 6),
  };
}

function salesSummary() {
  const since = Date.now() - 14 * 864e5;
  return db.products.map((p) => {
    let qty = 0, revenue = 0;
    db.bills.filter((b) => new Date(b.createdAt) >= since)
      .forEach((b) => b.items.filter((i) => i.product === p._id).forEach((i) => { qty += i.qty; revenue += i.lineTotal; }));
    return { name: p.name, category: p.category, stock: p.stock, lowStockLimit: p.lowStockLimit, price: p.price, costPrice: p.costPrice, sold14d: qty, revenue14d: r2(revenue) };
  });
}

// Rule-based insights (same as the server's fallback when no Gemini key is set)
function insights(summary) {
  const restock = [];
  for (const p of summary) {
    const daily = p.sold14d / 14;
    const daysLeft = daily > 0 ? p.stock / daily : Infinity;
    const suggestQty = Math.max(Math.ceil(daily * 14 - p.stock + p.lowStockLimit), p.lowStockLimit);
    if (p.stock === 0) restock.push({ product: p.name, stock: 0, action: `Reorder ${suggestQty} now`, reason: `Out of stock. Sold ${p.sold14d} in the last 14 days, so every day without it loses sales.`, priority: 'High' });
    else if (p.stock <= p.lowStockLimit || daysLeft < 7) restock.push({
      product: p.name, stock: p.stock, action: `Reorder ${suggestQty}`, priority: 'Medium',
      reason: p.stock <= p.lowStockLimit ? `Stock (${p.stock}) is at or below the alert level of ${p.lowStockLimit}. Sold ${p.sold14d} in the last 14 days.` : `Only about ${Math.max(1, Math.round(daysLeft))} days of stock left at the current selling speed.`,
    });
  }
  const slowMovers = summary.filter((p) => p.stock > p.lowStockLimit * 2 && p.sold14d <= 3)
    .map((p) => ({ product: p.name, stock: p.stock, idea: 'Put it near the counter or offer a small combo discount.' }));
  const top = [...summary].sort((a, b) => b.sold14d - a.sold14d).slice(0, 3);
  const best = summary.reduce((a, b) => ((b.price - b.costPrice) / b.price > (a.price - a.costPrice) / a.price ? b : a));
  return {
    source: 'rules',
    note: 'Live demo on GitHub Pages: insights are calculated in your browser. The full server version uses Google Gemini.',
    summary: `Top sellers in the last 14 days: ${top.map((t) => `${t.name} (${t.sold14d})`).join(', ')}. ${restock.length} item(s) need restocking and ${slowMovers.length} item(s) are moving slowly.`,
    restock, slowMovers,
    tips: [
      `Keep ${top[0].name} well stocked and visible; it drives the most sales.`,
      `${best.name} has your best margin (${Math.round(((best.price - best.costPrice) / best.price) * 100)}%). Recommend it to customers.`,
      'Encourage UPI payments to speed up the counter and reduce cash handling.',
    ],
  };
}

function chat(summary, question) {
  const q = question.toLowerCase();
  const ins = insights(summary);
  const top = [...summary].sort((a, b) => b.sold14d - a.sold14d);
  let answer;
  if (/(reorder|restock|order|buy|stock)/.test(q)) {
    answer = ins.restock.length
      ? 'Here is what I would reorder:\n' + ins.restock.map((r) => `• ${r.product}: ${r.action} (${r.reason})`).join('\n')
      : 'Your stock levels look healthy. Nothing urgent to reorder.';
  } else if (/(profit|margin|earn)/.test(q)) {
    const m = [...summary].sort((a, b) => (b.price - b.costPrice) * b.sold14d - (a.price - a.costPrice) * a.sold14d).slice(0, 3);
    answer = 'Products earning you the most profit in the last 14 days:\n' + m.map((p) => `• ${p.name}: ₹${r2((p.price - p.costPrice) * p.sold14d)} profit (${p.sold14d} sold)`).join('\n');
  } else if (/(slow|offer|discount|promot)/.test(q)) {
    answer = ins.slowMovers.length
      ? 'These items are moving slowly. Try a combo offer or place them near the counter:\n' + ins.slowMovers.map((s) => `• ${s.product} (${s.stock} in stock)`).join('\n')
      : 'No slow movers right now. Consider a small discount on your top seller to pull in more customers.';
  } else if (/(best|top|sell)/.test(q)) {
    answer = 'Your top sellers (last 14 days):\n' + top.slice(0, 5).map((p) => `• ${p.name}: ${p.sold14d} units`).join('\n');
  } else {
    answer = ins.summary + '\n\nTry asking about restocking, profit, best sellers or slow items.';
  }
  return { source: 'rules', answer: answer + '\n\n(Demo mode: answers are calculated in the browser. The server version uses Gemini.)' };
}

// ---------- Router: same URLs as the Express API ----------
const pub = (u) => { const { passwordHash, ...rest } = u; return rest; };

export async function mockApi(path, { method = 'GET', body = {} } = {}, token) {
  await load();
  await new Promise((r) => setTimeout(r, 120)); // feel like a network call
  const [route, qs] = path.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  const parts = route.split('/').filter(Boolean); // e.g. ['products', 'p3']

  if (route === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').toLowerCase().trim();
    const user = db.users.find((u) => u.email === email);
    const log = (success, reason) => { db.logs.unshift({ _id: uid(), email, success, reason, ip: 'browser (demo)', userAgent: navigator.userAgent, createdAt: now() }); save(); };
    if (!user || user.passwordHash !== (await sha256(String(body.password || '')))) {
      log(false, user ? 'Wrong password' : 'Unknown email');
      throw new HttpError(401, 'Wrong email or password');
    }
    if (!user.active) { log(false, 'Account disabled'); throw new HttpError(403, 'This account has been disabled by the admin'); }
    log(true, 'OK');
    return { token: 'demo.' + user._id, user: pub(user) };
  }

  // requireAuth
  const me = db.users.find((u) => token === 'demo.' + u._id && u.active);
  if (!me) throw new HttpError(401, 'Please log in');
  const adminOnly = () => { if (me.role !== 'admin') throw new HttpError(403, 'Admins only'); };

  if (route === '/auth/me') return { user: pub(me) };

  if (parts[0] === 'products') {
    const id = parts[1];
    if (method === 'GET') {
      const q = (query.q || '').toLowerCase();
      return db.products
        .filter((p) => (!query.category || query.category === 'All' || p.category === query.category) && (!q || p.name.toLowerCase().includes(q) || p.barcode.includes(q)))
        .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    }
    adminOnly();
    if (method === 'DELETE') { db.products = db.products.filter((p) => p._id !== id); save(); return { ok: true }; }
    const fields = ['name', 'barcode', 'category', 'unit', 'costPrice', 'price', 'gstRate', 'stock', 'lowStockLimit'];
    const data = Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
    if (db.products.some((p) => p.barcode === data.barcode && p._id !== id)) throw new HttpError(400, 'Barcode already exists');
    if (method === 'POST') { const p = { _id: uid(), unit: 'pc', ...data }; db.products.push(p); save(); return p; }
    if (method === 'PUT') { const p = db.products.find((x) => x._id === id); if (!p) throw new HttpError(404, 'Product not found'); Object.assign(p, data); save(); return p; }
  }

  if (parts[0] === 'bills') {
    if (method === 'POST') {
      const items = body.items || [];
      if (!items.length) throw new HttpError(400, 'Cart is empty');
      const lines = items.map((it) => {
        const product = db.products.find((p) => p._id === it.productId);
        if (!product) throw new HttpError(400, 'A product in the cart no longer exists');
        const qty = Math.floor(Number(it.qty));
        if (!qty || qty < 1) throw new HttpError(400, 'Invalid quantity');
        if (product.stock < qty) throw new HttpError(400, `Only ${product.stock} left of ${product.name}`);
        return { product, qty };
      });
      lines.forEach(({ product, qty }) => (product.stock -= qty)); // reduce stock
      db.counter += 1;
      const bill = {
        _id: uid(), billNo: `BIL-${new Date().getFullYear()}-${String(db.counter).padStart(5, '0')}`,
        ...calculateBill(lines, body.discount),
        paymentMode: ['Cash', 'UPI', 'Card'].includes(body.paymentMode) ? body.paymentMode : 'Cash',
        customerName: String(body.customerName || '').slice(0, 80), customerPhone: String(body.customerPhone || '').slice(0, 15),
        cashier: me._id, cashierName: me.name, createdAt: now(),
      };
      db.bills.push(bill); save();
      return bill;
    }
    if (parts[1]) { const b = db.bills.find((x) => x._id === parts[1]); if (!b) throw new HttpError(404, 'Bill not found'); return b; }
    const q = (query.q || '').toLowerCase();
    return [...db.bills].reverse()
      .filter((b) => (me.role === 'admin' || b.cashier === me._id) && (!q || b.billNo.toLowerCase().includes(q) || b.customerName.toLowerCase().includes(q) || b.customerPhone.includes(q)))
      .slice(0, Math.min(Number(query.limit) || 100, 500));
  }

  adminOnly(); // everything below is admin-only, like the server
  if (route === '/dashboard') return dashboard();
  if (route === '/logs') return db.logs.slice(0, 100);
  if (route === '/ai/insights') return insights(salesSummary());
  if (route === '/ai/chat') return chat(salesSummary(), String(body.question || ''));
  if (parts[0] === 'users') {
    if (method === 'GET') return db.users.map(pub);
    if (method === 'POST') {
      const { name, email, password, role } = body;
      if (!name || !email || !password || password.length < 6) throw new HttpError(400, 'Name, email and a password of at least 6 characters are required');
      if (db.users.some((u) => u.email === email.toLowerCase())) throw new HttpError(400, 'Email already registered');
      const u = { _id: uid(), name, email: email.toLowerCase(), role: role === 'admin' ? 'admin' : 'cashier', active: true, passwordHash: await sha256(password), createdAt: now() };
      db.users.push(u); save(); return pub(u);
    }
    if (method === 'PATCH') {
      if (parts[1] === me._id) throw new HttpError(400, "You can't change your own account here");
      const u = db.users.find((x) => x._id === parts[1]); if (!u) throw new HttpError(404, 'User not found');
      if (typeof body.active === 'boolean') u.active = body.active;
      save(); return pub(u);
    }
  }
  throw new HttpError(404, 'Not found');
}
