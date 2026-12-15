// AI Insights using Google Gemini.
// If there is no API key (or Gemini fails), we fall back to simple rules so the page still works.
const { GoogleGenAI } = require('@google/genai');

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const client = () => (process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null);

// ---------- Rule-based fallback (no AI needed) ----------
function ruleInsights(summary) {
  const restock = [];
  for (const p of summary) {
    const daily = p.sold14d / 14;
    const daysLeft = daily > 0 ? p.stock / daily : Infinity;
    const suggestQty = Math.max(Math.ceil(daily * 14 - p.stock + p.lowStockLimit), p.lowStockLimit);
    if (p.stock === 0) restock.push({ product: p.name, stock: p.stock, action: `Reorder ${suggestQty} now`, reason: `Out of stock. Sold ${p.sold14d} in the last 14 days, so every day without it loses sales.`, priority: 'High' });
    else if (p.stock <= p.lowStockLimit || daysLeft < 7) restock.push({ product: p.name, stock: p.stock, action: `Reorder ${suggestQty}`, reason: p.stock <= p.lowStockLimit
        ? `Stock (${p.stock}) is at or below the alert level of ${p.lowStockLimit}. Sold ${p.sold14d} in the last 14 days.`
        : `Only about ${Math.max(1, Math.round(daysLeft))} days of stock left at the current selling speed.`, priority: 'Medium' });
  }
  const slow = summary
    .filter((p) => p.stock > p.lowStockLimit * 2 && p.sold14d <= 3)
    .map((p) => ({ product: p.name, stock: p.stock, idea: 'Put it near the counter or offer a small combo discount.' }));
  const top = [...summary].sort((a, b) => b.sold14d - a.sold14d).slice(0, 3);
  const best = summary.reduce((a, b) => ((b.price - b.costPrice) / b.price > (a.price - a.costPrice) / a.price ? b : a), summary[0]);
  return {
    source: 'rules',
    summary: `Top sellers in the last 14 days: ${top.map((t) => `${t.name} (${t.sold14d})`).join(', ')}. ${restock.length} item(s) need restocking and ${slow.length} item(s) are moving slowly.`,
    restock,
    slowMovers: slow,
    tips: [
      `Keep ${top[0]?.name || 'your best seller'} well stocked and visible; it drives the most sales.`,
      best ? `${best.name} has your best margin (${Math.round(((best.price - best.costPrice) / best.price) * 100)}%). Recommend it to customers.` : 'Review margins in Inventory.',
      'Encourage UPI payments to speed up the counter and reduce cash handling.',
    ],
  };
}

// ---------- Gemini ----------
async function aiInsights(summary) {
  const ai = client();
  if (!ai) return ruleInsights(summary);
  const prompt = `You are a retail business advisor for a small Indian supermarket. Prices are in INR.
Here is product data for the last 14 days as JSON (sold14d = units sold):
${JSON.stringify(summary)}

Return ONLY JSON with this shape:
{"summary": "2-3 sentence overview",
 "restock": [{"product": "", "stock": 0, "action": "e.g. Reorder 30", "reason": "", "priority": "High|Medium|Low"}],
 "slowMovers": [{"product": "", "stock": 0, "idea": "promotion idea"}],
 "tips": ["3 short practical tips"]}`;
  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.4 },
    });
    return { source: 'gemini', ...JSON.parse(res.text) };
  } catch (e) {
    console.error('Gemini insights failed, using rules:', e.message);
    return { ...ruleInsights(summary), note: 'AI service unavailable, showing rule-based insights.' };
  }
}

async function aiChat(summary, question, history = []) {
  const ai = client();
  if (!ai) {
    return {
      source: 'rules',
      answer: 'The AI advisor needs a Gemini API key (set GEMINI_API_KEY on the server). Meanwhile, the insight cards above are calculated from your live sales data.',
    };
  }
  const context = `You are "Billora AI", a friendly business advisor inside a retail billing app for an Indian shop.
Answer in short, practical sentences (max ~120 words). Use INR (₹). Base answers on this live data (last 14 days):
${JSON.stringify(summary)}`;
  const contents = [
    { role: 'user', parts: [{ text: context }] },
    { role: 'model', parts: [{ text: 'Understood. Ask me anything about your store.' }] },
    ...history.slice(-6).map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text).slice(0, 1000) }] })),
    { role: 'user', parts: [{ text: String(question).slice(0, 1000) }] },
  ];
  try {
    const res = await ai.models.generateContent({ model: MODEL, contents, config: { temperature: 0.6 } });
    return { source: 'gemini', answer: res.text };
  } catch (e) {
    console.error('Gemini chat failed:', e.message);
    return { source: 'error', answer: 'Sorry, the AI service is not reachable right now. Please try again in a minute.' };
  }
}

module.exports = { aiInsights, aiChat };
