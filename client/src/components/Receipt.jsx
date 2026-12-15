// The printed bill: store header, items, GST breakup, UPI QR, and Print / WhatsApp buttons.
import { QRCodeSVG } from 'qrcode.react';
import { MessageCircle, Printer } from 'lucide-react';
import Modal from './Modal';
import { STORE, inr } from '../config';

export default function Receipt({ bill, onClose }) {
  const date = new Date(bill.createdAt);
  const upiLink = `upi://pay?pa=${STORE.upiId}&pn=${encodeURIComponent(STORE.name)}&am=${bill.total.toFixed(2)}&cu=INR&tn=${bill.billNo}`;

  // WhatsApp share: opens WhatsApp with the bill text ready to send
  const shareText = [
    `*${STORE.name}* - Bill ${bill.billNo}`,
    date.toLocaleString('en-IN'),
    '',
    ...bill.items.map((i) => `${i.name} x${i.qty} = ${inr(i.lineTotal)}`),
    '',
    bill.discount ? `Discount: -${inr(bill.discount)}` : null,
    `*Total: ${inr(bill.total)}* (${bill.paymentMode})`,
    'Thank you for shopping with us!',
  ].filter((l) => l !== null).join('\n');
  const phone = bill.customerPhone?.replace(/\D/g, '');
  const waLink = `https://wa.me/${phone ? (phone.length === 10 ? '91' + phone : phone) : ''}?text=${encodeURIComponent(shareText)}`;

  return (
    <Modal title="Bill generated" onClose={onClose}>
      <div className="receipt" id="print-area">
        <div className="r-head">
          <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="" />
          <h2>{STORE.name}</h2>
          <p>{STORE.address}</p>
          <p>Ph: {STORE.phone} · GSTIN: {STORE.gstin}</p>
        </div>
        <div className="r-meta">
          <div><span>Bill No</span><strong>{bill.billNo}</strong></div>
          <div><span>Date</span><strong>{date.toLocaleDateString('en-IN')} {date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></div>
          <div><span>Customer</span><strong>{bill.customerName || 'Walk-in'}{bill.customerPhone ? ` · ${bill.customerPhone}` : ''}</strong></div>
          <div><span>Cashier</span><strong>{bill.cashierName}</strong></div>
        </div>
        <table className="r-items">
          <thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
          <tbody>
            {bill.items.map((i, k) => (
              <tr key={k}>
                <td>{i.name}<small>GST {i.gstRate}%</small></td>
                <td>{i.qty}</td>
                <td>{inr(i.price)}</td>
                <td>{inr(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="r-totals">
          <div><span>Subtotal</span><span>{inr(bill.subtotal)}</span></div>
          {bill.discount > 0 && <div><span>Discount</span><span>-{inr(bill.discount)}</span></div>}
          <div className="muted"><span>Taxable value</span><span>{inr(bill.taxableAmount)}</span></div>
          <div className="muted"><span>CGST</span><span>{inr(bill.cgst)}</span></div>
          <div className="muted"><span>SGST</span><span>{inr(bill.sgst)}</span></div>
          <div className="grand"><span>Total ({bill.paymentMode})</span><span>{inr(bill.total)}</span></div>
        </div>
        <div className="r-qr">
          <QRCodeSVG value={upiLink} size={104} fgColor="#064e3b" />
          <div>
            <strong>Scan to pay with any UPI app</strong>
            <span>{STORE.upiId}</span>
            <span className="small">Prices are inclusive of GST.</span>
          </div>
        </div>
        <p className="r-thanks">Thank you for shopping with us! 🙏</p>
      </div>
      <div className="modal-actions no-print">
        <a className="btn ghost" href={waLink} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp</a>
        <button className="btn saffron" onClick={() => window.print()}><Printer size={16} /> Print bill</button>
        <button className="btn" onClick={onClose}>New bill</button>
      </div>
    </Modal>
  );
}
