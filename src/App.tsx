import { FormEvent, useEffect, useMemo, useState } from "react";
import { BellRing, Camera, Check, ChevronRight, LoaderCircle, MessageSquareText, Plus, Settings2, Sparkles, WalletCards } from "lucide-react";
import { Transaction } from "./types";

const money = new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", maximumFractionDigits: 0 });
const sourceLabel = { sms: "消息识别", receipt: "票据识别", manual: "手动记账" } as const;
const demoMessage = "微信支付：您于2026年7月12日在星巴克消费38.00元";

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(demoMessage);
  const [parsing, setParsing] = useState(false);
  const [notice, setNotice] = useState("短信与微信支付消息可自动识别");
  const [budget, setBudget] = useState(() => Number(localStorage.getItem("monthly-budget")) || 6000);
  const [budgetOpen, setBudgetOpen] = useState(false);

  const loadTransactions = async () => {
    try {
      const response = await fetch("/api/transactions");
      if (response.ok) setTransactions(await response.json());
    } finally { setLoading(false); }
  };

  useEffect(() => { loadTransactions(); }, []);

  const addTransaction = (tx: Transaction) => setTransactions((items) => [tx, ...items.filter((item) => item.id !== tx.id)]);

  const parseMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!message.trim()) return;
    setParsing(true);
    setNotice("正在识别金额、商户和分类…");
    try {
      const response = await fetch("/api/parse-auto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: message }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "识别失败");
      addTransaction(result.transaction);
      setNotice(`已自动记账：${result.transaction.vendor} ${money.format(result.transaction.amount)}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "识别失败，请稍后重试"); }
    finally { setParsing(false); }
  };

  const scanReceipt = async (file?: File) => {
    if (!file) return;
    setParsing(true);
    setNotice("正在读取票据…");
    try {
      const base64 = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = reject; reader.readAsDataURL(file); });
      const response = await fetch("/api/parse-receipt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imageBase64: base64, mimeType: file.type }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "票据识别失败");
      addTransaction(result.transaction);
      setNotice(`票据已入账：${result.transaction.vendor} ${money.format(result.transaction.amount)}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "票据识别失败"); }
    finally { setParsing(false); }
  };

  const stats = useMemo(() => {
    const expense = transactions.filter((t) => t.type === "expense").reduce((sum, t) => sum + t.amount, 0);
    const income = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toISOString().slice(0, 10); });
    const daily = days.map((date) => transactions.filter((t) => t.type === "expense" && t.date === date).reduce((sum, t) => sum + t.amount, 0));
    return { expense, income, balance: income - expense, daily, max: Math.max(...daily, 1), used: Math.min(100, Math.round((expense / budget) * 100)) };
  }, [transactions, budget]);

  const saveBudget = (value: number) => { const next = Math.max(1, value); setBudget(next); localStorage.setItem("monthly-budget", String(next)); setBudgetOpen(false); };

  return (
    <div className="app-shell">
      <header className="topbar"><div><span className="eyebrow">7 月账本</span><h1>早上好</h1></div><button className="icon-button" aria-label="预算设置" onClick={() => setBudgetOpen(true)}><Settings2 /></button></header>
      <main>
        <section className="capture-card">
          <div className="capture-status"><span><BellRing /> 自动收录已开启</span><i><Check /></i></div>
          <h2>消息来了，账就记好了</h2>
          <p>粘贴短信、微信或支付宝通知，AI 自动识别金额、商户和消费分类。</p>
          <form onSubmit={parseMessage} className="message-form">
            <label htmlFor="message">交易通知</label>
            <textarea id="message" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} />
            <button className="primary-button" disabled={parsing}>{parsing ? <LoaderCircle className="spin" /> : <Sparkles />} 智能识别并入账</button>
          </form>
          <div className="capture-feedback"><span className="pulse" /><span>{notice}</span></div>
          <div className="quick-actions">
            <label className="quick-button"><Camera /><span>拍照识票</span><input type="file" accept="image/*" capture="environment" onChange={(e) => scanReceipt(e.target.files?.[0])} /></label>
            <button className="quick-button" onClick={() => setMessage(demoMessage)}><MessageSquareText /><span>填入示例</span></button>
            <button className="quick-button" onClick={() => document.getElementById("message")?.focus()}><Plus /><span>手动输入</span></button>
          </div>
        </section>

        <section className="summary-grid">
          <article><span>本月结余</span><strong>{money.format(stats.balance)}</strong><small>收入 {money.format(stats.income)}</small></article>
          <article><span>预算使用</span><strong>{stats.used}%</strong><small>{money.format(stats.expense)} / {money.format(budget)}</small></article>
        </section>

        <section className="surface budget-card">
          <div className="section-heading"><div><span className="eyebrow">月度预算</span><h2>{stats.used < 80 ? "支出节奏良好" : "接近预算上限"}</h2></div><button onClick={() => setBudgetOpen(true)}>调整 <ChevronRight /></button></div>
          <div className="progress"><i style={{ width: `${stats.used}%` }} /></div>
        </section>

        <section className="surface chart-card">
          <div className="section-heading"><div><span className="eyebrow">近 7 日</span><h2>支出趋势</h2></div><strong>{money.format(stats.daily.reduce((a, b) => a + b, 0))}</strong></div>
          <div className="bars" aria-label="近七日支出柱状图">{stats.daily.map((value, index) => <div key={index}><i style={{ height: `${Math.max(8, (value / stats.max) * 100)}%` }} /><span>{["一","二","三","四","五","六","日"][index]}</span></div>)}</div>
        </section>

        <section className="surface transactions-card">
          <div className="section-heading"><div><span className="eyebrow">自动归类</span><h2>最近账目</h2></div><span>{transactions.length} 笔</span></div>
          {loading ? <div className="empty"><LoaderCircle className="spin" /> 正在同步账本</div> : transactions.length === 0 ? <div className="empty">还没有账目，先识别一条消息吧</div> : <div className="transaction-list">{transactions.slice(0, 6).map((tx) => <article key={tx.id}><div className={`tx-icon ${tx.type}`}><WalletCards /></div><div><strong>{tx.vendor || tx.category}</strong><span>{tx.category} · {sourceLabel[tx.source]}</span></div><b className={tx.type}>{tx.type === "expense" ? "-" : "+"}{money.format(tx.amount)}</b></article>)}</div>}
        </section>
      </main>
      <nav className="bottom-nav"><button className="active"><WalletCards /><span>账本</span></button><button onClick={() => document.getElementById("message")?.focus()}><Sparkles /><span>智能记账</span></button><button onClick={() => setBudgetOpen(true)}><Settings2 /><span>预算</span></button></nav>

      {budgetOpen && <div className="modal-backdrop" onClick={() => setBudgetOpen(false)}><form className="budget-modal" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); saveBudget(Number(new FormData(e.currentTarget).get("budget"))); }}><h2>设置月度预算</h2><p>预算只保存在你的设备上，可随时调整。</p><label>预算金额<input name="budget" type="number" defaultValue={budget} min="1" inputMode="decimal" /></label><button className="primary-button">保存预算</button></form></div>}
    </div>
  );
}
