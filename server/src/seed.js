// Demo data so the app looks alive on first run: 2 users, 20 Indian grocery products, ~2 weeks of bills.
// Runs automatically when the database is empty. Run `npm run seed -- --reset` to start fresh.
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Product = require('./models/Product');
const Bill = require('./models/Bill');
const LoginLog = require('./models/LoginLog');
const { Counter, nextBillNo } = require('./models/Counter');
const { calculateBill } = require('./services/billing');

const PRODUCTS = [
  // name, category, unit, cost, price, gst, stock, low
  ['Basmati Rice', 'Staples', '5 kg', 520, 649, 5, 40, 10],
  ['Whole Wheat Atta', 'Staples', '5 kg', 205, 259, 5, 8, 10],
  ['Toor Dal', 'Staples', '1 kg', 128, 165, 5, 35, 10],
  ['Refined Sunflower Oil', 'Staples', '1 L', 118, 145, 5, 25, 8],
  ['Sugar', 'Staples', '1 kg', 40, 48, 5, 60, 15],
  ['Iodised Salt', 'Staples', '1 kg', 18, 25, 0, 70, 15],
  ['Full Cream Milk', 'Dairy', '1 L', 60, 68, 0, 30, 12],
  ['Fresh Paneer', 'Dairy', '200 g', 75, 95, 5, 0, 6],
  ['Salted Butter', 'Dairy', '100 g', 48, 58, 12, 22, 6],
  ['Curd Cup', 'Dairy', '400 g', 32, 40, 5, 18, 8],
  ['Masala Tea', 'Beverages', '250 g', 118, 150, 5, 24, 6],
  ['Instant Coffee', 'Beverages', '100 g', 245, 310, 18, 12, 5],
  ['Mango Drink', 'Beverages', '1.2 L', 52, 70, 12, 45, 10],
  ['Mineral Water', 'Beverages', '1 L', 12, 20, 18, 90, 24],
  ['Potato Chips', 'Snacks', '90 g', 14, 20, 12, 80, 20],
  ['Glucose Biscuits', 'Snacks', '250 g', 22, 30, 18, 55, 15],
  ['Instant Noodles', 'Snacks', '4-pack', 46, 56, 12, 6, 12],
  ['Bath Soap', 'Personal Care', '4 x 100 g', 115, 150, 18, 30, 8],
  ['Herbal Toothpaste', 'Personal Care', '150 g', 72, 95, 18, 26, 8],
  ['Detergent Powder', 'Household', '1 kg', 92, 120, 18, 20, 6],
];

async function seed({ reset = false } = {}) {
  if (reset) {
    await Promise.all([User.deleteMany(), Product.deleteMany(), Bill.deleteMany(), LoginLog.deleteMany(), Counter.deleteMany()]);
  } else if ((await User.countDocuments()) > 0) {
    return false; // already has data, don't touch it
  }

  const [admin, cashier] = await User.create([
    { name: 'Aarav Mehta', email: 'admin@billora.in', role: 'admin', passwordHash: await bcrypt.hash('admin123', 10) },
    { name: 'Priya Sharma', email: 'cashier@billora.in', role: 'cashier', passwordHash: await bcrypt.hash('cashier123', 10) },
  ]);

  const products = await Product.create(
    PRODUCTS.map(([name, category, unit, costPrice, price, gstRate, stock, lowStockLimit], i) => ({
      name, category, unit, costPrice, price, gstRate, stock, lowStockLimit,
      barcode: `890${String(1234500 + i * 7).padStart(10, '0')}`,
    }))
  );

  // Past 14 days of bills (stock above is the stock AFTER these sales)
  const names = ['', '', 'Rohan Gupta', 'Sneha Iyer', 'Vikram Singh', 'Ananya Das', 'Kabir Khan', 'Meera Nair'];
  const modes = ['UPI', 'UPI', 'UPI', 'Cash', 'Cash', 'Card'];
  // how often each product gets picked: some sell a lot, a few hardly sell (so AI can spot slow movers)
  const popularity = products.map((p, i) => ([11, 17, 19].includes(i) ? 0 : i % 5 === 0 ? 3 : i % 3 === 0 ? 2 : 1));
  const rand = (n) => Math.floor(Math.random() * n);
  const bills = [];
  for (let day = 13; day >= 0; day--) {
    const count = 4 + rand(6);
    for (let b = 0; b < count; b++) {
      // a random time between 9 AM and 9 PM India time, `day` days ago
      const when = new Date(Date.now() + 330 * 60e3); // shift to IST
      when.setUTCDate(when.getUTCDate() - day);
      when.setUTCHours(9 + rand(12), rand(60), 0, 0);
      when.setTime(when.getTime() - 330 * 60e3); // back to real UTC time
      if (when > new Date()) when.setTime(Date.now() - (1 + rand(50)) * 60e3);
      const picked = new Map();
      const lines = 1 + rand(4);
      for (let l = 0; l < lines; l++) {
        const weighted = products.flatMap((p, i) => Array(popularity[i]).fill(p));
        const p = weighted[rand(weighted.length)];
        picked.set(String(p._id), { product: p, qty: (picked.get(String(p._id))?.qty || 0) + 1 + rand(2) });
      }
      const totals = calculateBill([...picked.values()], rand(5) === 0 ? 10 : 0);
      const name = names[rand(names.length)];
      bills.push({
        billNo: await nextBillNo(),
        ...totals,
        paymentMode: modes[rand(modes.length)],
        customerName: name,
        customerPhone: name ? `98${String(10000000 + rand(89999999))}` : '',
        cashier: b % 3 === 0 ? admin._id : cashier._id,
        cashierName: b % 3 === 0 ? admin.name : cashier.name,
        createdAt: when,
        updatedAt: when,
      });
    }
  }
  bills.sort((a, b) => a.createdAt - b.createdAt);
  // re-number in time order so older bills have smaller numbers
  bills.forEach((b, i) => (b.billNo = b.billNo.replace(/\d{5}$/, String(i + 1).padStart(5, '0'))));
  await Bill.insertMany(bills, { timestamps: false });
  return true;
}

module.exports = { seed };

// Allow: node src/seed.js [--reset]
if (require.main === module) {
  require('dotenv').config();
  const { connectDB } = require('./db');
  connectDB()
    .then(() => seed({ reset: process.argv.includes('--reset') }))
    .then((did) => console.log(did ? 'Demo data created' : 'Database already has data (use --reset)'))
    .finally(() => process.exit(0));
}
