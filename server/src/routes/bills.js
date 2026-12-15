// /api/bills  -> create a sale, list sales, get one receipt
const router = require('express').Router();
const Product = require('../models/Product');
const Bill = require('../models/Bill');
const { nextBillNo } = require('../models/Counter');
const { calculateBill } = require('../services/billing');

// POST /api/bills  { items:[{productId, qty}], discount, paymentMode, customerName, customerPhone }
router.post('/', async (req, res) => {
  const { items = [], discount = 0, paymentMode = 'Cash', customerName = '', customerPhone = '' } = req.body;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ message: 'Cart is empty' });

  // 1) Load the real products from the database (we never trust prices sent by the browser)
  const lines = [];
  for (const it of items) {
    const qty = Math.floor(Number(it.qty));
    if (!qty || qty < 1) return res.status(400).json({ message: 'Invalid quantity' });
    const p = await Product.findById(it.productId);
    if (!p) return res.status(400).json({ message: 'A product in the cart no longer exists' });
    lines.push({ product: p, qty });
  }

  // 2) Reduce stock safely: only if enough stock is left. If one item fails, undo the earlier ones.
  const done = [];
  for (const { product, qty } of lines) {
    const updated = await Product.findOneAndUpdate(
      { _id: product._id, stock: { $gte: qty } },
      { $inc: { stock: -qty } }
    );
    if (!updated) {
      for (const d of done) await Product.updateOne({ _id: d.id }, { $inc: { stock: d.qty } });
      return res.status(400).json({ message: `Only ${product.stock} left of ${product.name}` });
    }
    done.push({ id: product._id, qty });
  }

  // 3) Calculate totals + GST and save the bill
  const totals = calculateBill(lines, discount);
  const bill = await Bill.create({
    billNo: await nextBillNo(),
    ...totals,
    paymentMode: ['Cash', 'UPI', 'Card'].includes(paymentMode) ? paymentMode : 'Cash',
    customerName: String(customerName).slice(0, 80),
    customerPhone: String(customerPhone).slice(0, 15),
    cashier: req.user._id,
    cashierName: req.user.name,
  });
  res.status(201).json(bill);
});

// GET /api/bills?q=BIL-2026&limit=50
router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ billNo: rx }, { customerName: rx }, { customerPhone: rx }];
  }
  if (req.user.role !== 'admin') filter.cashier = req.user._id; // cashiers only see their own bills
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  res.json(await Bill.find(filter).sort({ createdAt: -1 }).limit(limit));
});

router.get('/:id', async (req, res) => {
  const bill = await Bill.findById(req.params.id).catch(() => null);
  if (!bill) return res.status(404).json({ message: 'Bill not found' });
  res.json(bill);
});

module.exports = router;
