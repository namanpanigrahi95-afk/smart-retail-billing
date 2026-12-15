// Bill = one completed sale (the invoice the customer receives)
const mongoose = require('mongoose');

const billItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    name: String, // copied so old bills still show the name even if the product changes later
    barcode: String,
    qty: Number,
    price: Number,
    costPrice: Number,
    gstRate: Number,
    lineTotal: Number, // price x qty (GST included)
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    billNo: { type: String, required: true, unique: true },
    items: [billItemSchema],
    subtotal: Number, // sum of line totals (GST included)
    discount: { type: Number, default: 0 }, // rupees off the bill
    taxableAmount: Number, // amount before GST
    cgst: Number,
    sgst: Number,
    total: Number, // what the customer pays
    paymentMode: { type: String, enum: ['Cash', 'UPI', 'Card'], default: 'Cash' },
    customerName: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    cashier: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    cashierName: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bill', billSchema);
