// Counter = keeps the running bill number (BIL-2026-00001, 00002, ...)
const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  _id: String, // e.g. "bill-2026"
  seq: { type: Number, default: 0 },
});

const Counter = mongoose.model('Counter', counterSchema);

// $inc is atomic in MongoDB, so two cashiers billing at the same time never get the same number
async function nextBillNo() {
  const year = new Date().getFullYear();
  const c = await Counter.findByIdAndUpdate(
    `bill-${year}`,
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return `BIL-${year}-${String(c.seq).padStart(5, '0')}`;
}

module.exports = { Counter, nextBillNo };
