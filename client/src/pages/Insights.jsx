// AI Insights: asks the backend, which asks Google Gemini (or uses rules if no key is set).
import { useEffect, useRef, useState } from 'react';
import { Bot, Lightbulb, PackageSearch, RefreshCw, Send, Snail, Sparkles } from 'lucide-react';
import { api, DEMO } from '../api';

const SUGGESTIONS = ['What should I reorder this week?', 'Which product gives me the best profit?', 'How can I sell more slow items?'];

export default function Insights() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [chat, setChat] = useState([{ role: 'model', text: 'Namaste! I am Billora AI. Ask me anything about your sales, stock or pricing.' }]);
  const [question, setQuestion] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef();

  const generate = async () => {
    setLoading(true);
    try { setData(await api('/ai/insights', { method: 'POST' })); } finally { setLoading(false); }
  };
  useEffect(() => { generate(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [chat]);

  const ask = async (text) => {
    const qn = (text ?? question).trim();
    if (!qn) return;
    setQuestion('');
    const history = [...chat, { role: 'user', text: qn }];
    setChat(history);
    setThinking(true);
    try {
      const r = await api('/ai/chat', { method: 'POST', body: { question: qn, history: chat.slice(1) } });
      setChat([...history, { role: 'model', text: r.answer }]);
    } catch (e) {
      setChat([...history, { role: 'model', text: e.message }]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div><h1><Sparkles size={24} className="saffron-text" /> AI Insights</h1><p className="muted">Your sales and stock from the last 14 days, analysed by {DEMO ? 'smart rules (live demo)' : 'Google Gemini'}</p></div>
        <button className="btn ghost" onClick={generate} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> {loading ? 'Analysing…' : 'Re-analyse'}</button>
      </div>

      {!data ? (
        <div className="card ai-loading"><div className="spinner" /><p>Gemini is reading your sales data…</p></div>
      ) : (
        <>
          <div className="card ai-summary">
            <Bot size={26} />
            <div>
              <span className={'pill ' + (data.source === 'gemini' ? '' : 'saffron')}>{data.source === 'gemini' ? 'Powered by Gemini' : (DEMO ? 'Smart rules · live demo' : 'Smart rules (no AI key set)')}</span>
              <p>{data.summary}</p>
              {data.note && <p className="muted small">{data.note}</p>}
            </div>
          </div>
          <div className="grid-2-1">
            <div className="card table-card">
              <div className="card-head pad-x"><div><h3><PackageSearch size={18} /> Restock plan</h3><p className="muted small">What to order and why</p></div></div>
              <table className="table">
                <thead><tr><th>Product</th><th className="num">Stock</th><th>Action</th><th>Why</th></tr></thead>
                <tbody>
                  {(data.restock || []).map((r, i) => (
                    <tr key={i}>
                      <td><strong>{r.product}</strong>{r.priority && <div><span className={'status ' + (r.priority === 'High' ? 'danger' : r.priority === 'Medium' ? 'warn' : 'ok')}>{r.priority}</span></div>}</td>
                      <td className="num">{r.stock}</td>
                      <td><strong className="em-text">{r.action}</strong></td>
                      <td className="small">{r.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.restock?.length && <p className="muted pad">Nothing needs restocking right now.</p>}
            </div>
            <div className="stack">
              <div className="card">
                <h3><Snail size={18} /> Slow movers</h3>
                {(data.slowMovers || []).map((s, i) => (
                  <div className="tip" key={i}><strong>{s.product}</strong><span className="muted small">{s.stock} in stock · {s.idea}</span></div>
                ))}
                {!data.slowMovers?.length && <p className="muted small">No slow-moving stock. Nice!</p>}
              </div>
              <div className="card">
                <h3><Lightbulb size={18} /> Tips</h3>
                {(data.tips || []).map((t, i) => <div className="tip" key={i}><span>{t}</span></div>)}
              </div>
            </div>
          </div>
        </>
      )}

      <div className="card chat">
        <div className="card-head"><div><h3><Bot size={18} /> Ask Billora AI</h3><p className="muted small">Plain-language questions about your store</p></div></div>
        <div className="chat-log">
          {chat.map((m, i) => <div key={i} className={'msg ' + m.role}>{m.text}</div>)}
          {thinking && <div className="msg model typing"><i /><i /><i /></div>}
          <div ref={endRef} />
        </div>
        <div className="chips">
          {SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}
        </div>
        <form className="chat-input" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="e.g. Which items should I put on offer?" />
          <button className="btn" disabled={thinking}><Send size={16} /></button>
        </form>
      </div>
    </>
  );
}
