// Builds the numbers used by the Dashboard and by the AI Insights page.
const Bill = require('../models/Bill');
const Product = require('../models/Product');
const { r2 } = require('./billing');

// Midnight in India (IST = UTC+5:30), so "today" matches the shop's day even if the server runs in UTC
const IST_OFFSET = 330 * 60 * 1000;
const startOfDay = () => {
  const ist = new Date(Date.now() + IST_OFFSET);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET);
};

async function getDashboard() {
  const today = startOfDay();
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 6);

  const [todayBills, products, recentBills, weekAgg, topAgg, payAgg, totalBills] = await Promise.all([
    Bill.find({ createdAt: { $gte: today } }),
    Product.find(),
    Bill.find().sort({ createdAt: -1 }).limit(6),
    // Sales per day for the last 7 days (MongoDB aggregation = group + sum inside the database)
    Bill.aggregate([
      { $match: { createdAt: { $gte: weekStart } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          sales: { $sum: '$total' },
          bills: { $sum: 1 },
        },
      },
    ]),
    // Best sellers in the last 30 days
    Bill.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.name', qty: { $sum: '$items.qty' }, revenue: { $sum: '$items.lineTotal' } } },
      { $sort: { qty: -1 } },
      { $limit: 5 },
    ]),
    Bill.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } } },
      { $group: { _id: '$paymentMode', amount: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Bill.countDocuments(),
  ]);

  // Fill in days with zero sales so the chart always has 7 bars
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }); // gives YYYY-MM-DD
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const key = fmt.format(d);
    const found = weekAgg.find((w) => w._id === key);
    week.push({
      date: key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Kolkata' }),
      sales: r2(found?.sales || 0),
      bills: found?.bills || 0,
    });
  }

  const todaySales = r2(todayBills.reduce((s, b) => s + b.total, 0));
  const todayProfit = r2(
    todayBills.reduce(
      (s, b) => s + b.items.reduce((t, i) => t + (i.price - (i.costPrice || 0)) * i.qty, 0) - b.discount,
      0
    )
  );
  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockLimit);
  const outOfStock = products.filter((p) => p.stock === 0);

  return {
    todaySales,
    todayBills: todayBills.length,
    avgBill: todayBills.length ? r2(todaySales / todayBills.length) : 0,
    todayProfit,
    totalBills,
    productCount: products.length,
    stockValue: r2(products.reduce((s, p) => s + p.costPrice * p.stock, 0)),
    lowStock: lowStock.map(({ _id, name, stock, lowStockLimit }) => ({ _id, name, stock, lowStockLimit })),
    outOfStock: outOfStock.map(({ _id, name }) => ({ _id, name })),
    week,
    topProducts: topAgg.map((t) => ({ name: t._id, qty: t.qty, revenue: r2(t.revenue) })),
    payments: payAgg.map((p) => ({ mode: p._id, amount: r2(p.amount), count: p.count })),
    recentBills,
  };
}

// A compact summary of the last 14 days per product, used by the AI
async function getSalesSummary() {
  const since = new Date(Date.now() - 14 * 864e5);
  const [products, sold] = await Promise.all([
    Product.find(),
    Bill.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.product', qty: { $sum: '$items.qty' }, revenue: { $sum: '$items.lineTotal' } } },
    ]),
  ]);
  return products.map((p) => {
    const s = sold.find((x) => String(x._id) === String(p._id));
    return {
      name: p.name,
      category: p.category,
      stock: p.stock,
      lowStockLimit: p.lowStockLimit,
      price: p.price,
      costPrice: p.costPrice,
      sold14d: s?.qty || 0,
      revenue14d: r2(s?.revenue || 0),
    };
  });
}

module.exports = { getDashboard, getSalesSummary };
