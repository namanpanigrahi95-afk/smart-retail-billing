// Product = one item on the shop shelf
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    barcode: { type: String, required: true, unique: true, trim: true },
    category: { type: String, required: true, trim: true },
    unit: { type: String, default: 'pc' }, // e.g. "1 kg", "500 ml", "pc"
    costPrice: { type: Number, required: true, min: 0 }, // what the shop pays the supplier
    price: { type: Number, required: true, min: 0 }, // selling price (MRP, GST included)
    gstRate: { type: Number, enum: [0, 5, 12, 18, 28], default: 5 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    lowStockLimit: { type: Number, default: 10 }, // warn when stock falls to this level
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
