// Store details printed on every receipt. Change these for a real shop.
export const STORE = {
  name: 'Billora Mart',
  tagline: 'Fresh groceries · Daily essentials',
  address: '12, MG Road, Pune, Maharashtra 411001',
  phone: '+91 98765 43210',
  gstin: '27ABCDE1234F1Z5 (demo)',
  upiId: 'billoramart@upi', // demo UPI ID used for the QR code on the bill
};

// Indian number format: ₹1,23,456.00
export const inr = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const inr0 = (n) => '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN');
