// All bill maths lives here so it's easy to read and test.
// Prices are MRP-style: GST is already INCLUDED in the selling price (normal in Indian retail).
const r2 = (n) => Math.round(n * 100) / 100;

function calculateBill(lines, discountInput = 0) {
  const items = lines.map(({ product, qty }) => ({
    product: product._id,
    name: product.name,
    barcode: product.barcode,
    qty,
    price: product.price,
    costPrice: product.costPrice,
    gstRate: product.gstRate,
    lineTotal: r2(product.price * qty),
  }));

  const subtotal = r2(items.reduce((s, i) => s + i.lineTotal, 0));
  const discount = r2(Math.min(Math.max(Number(discountInput) || 0, 0), subtotal));
  const total = r2(subtotal - discount);

  // Spread the discount across items, then pull GST out of each line:
  // taxable = amount x 100 / (100 + GST%)
  const factor = subtotal > 0 ? total / subtotal : 0;
  const taxableAmount = r2(items.reduce((s, i) => s + (i.lineTotal * factor * 100) / (100 + i.gstRate), 0));
  const gst = r2(total - taxableAmount);
  const cgst = r2(gst / 2);
  const sgst = r2(gst - cgst); // CGST + SGST = total GST (split half/half for sales inside a state)

  return { items, subtotal, discount, taxableAmount, cgst, sgst, total };
}

module.exports = { calculateBill, r2 };
