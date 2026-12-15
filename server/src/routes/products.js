// /api/products  -> list (everyone logged in), add/edit/delete (admin only)
const router = require('express').Router();
const Product = require('../models/Product');
const { requireAdmin } = require('../middleware/auth');

const FIELDS = ['name', 'barcode', 'category', 'unit', 'costPrice', 'price', 'gstRate', 'stock', 'lowStockLimit'];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/products?q=rice&category=Grocery
router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.category && req.query.category !== 'All') filter.category = req.query.category;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ name: rx }, { barcode: rx }];
  }
  const products = await Product.find(filter).sort({ category: 1, name: 1 });
  res.json(products);
});

router.post('/', requireAdmin, async (req, res) => {
  try {
    const product = await Product.create(pick(req.body));
    res.status(201).json(product);
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Barcode already exists' : e.message });
  }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, pick(req.body), { returnDocument: 'after', runValidators: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Barcode already exists' : e.message });
  }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  await Product.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
