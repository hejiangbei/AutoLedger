import { useState, useEffect } from "react";
import { motion } from "motion/react";
import { Wallet, RefreshCw, Smartphone, Camera, Calendar, ShieldCheck, Sparkles, TrendingUp, Info } from "lucide-react";
import { Transaction } from "./types";
import IntakePortal from "./components/IntakePortal";
import Analytics from "./components/Analytics";
import TransactionList from "./components/TransactionList";

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isResetting, setIsResetting] = useState(false);

  // Fetch transactions from server on load
  const loadTransactions = async () => {
    try {
      const response = await fetch("/api/transactions");
      if (response.ok) {
        const data = await response.json();
        setTransactions(data);
      }
    } catch (err) {
      console.error("Failed to load transactions:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  // Handle addition of transaction
  const handleTransactionAdded = (newTx: Transaction) => {
    setTransactions((prev) => [newTx, ...prev]);
  };

  // Handle deletion of transaction
  const handleDeleteTransaction = async (id: string) => {
    try {
      const response = await fetch(`/api/transactions/${id}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setTransactions((prev) => prev.filter((tx) => tx.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete transaction:", err);
    }
  };

  // Handle update of transaction
  const handleUpdateTransaction = async (id: string, updatedData: Partial<Transaction>) => {
    try {
      const response = await fetch(`/api/transactions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedData),
      });
      if (response.ok) {
        const updatedTx = await response.json();
        setTransactions((prev) =>
          prev.map((tx) => (tx.id === id ? { ...tx, ...updatedTx } : tx))
        );
      }
    } catch (err) {
      console.error("Failed to update transaction:", err);
    }
  };

  // Reset database back to seed template
  const handleResetData = async () => {
    if (!window.confirm("确定要重置账本数据吗？这将恢复初始示例交易。")) return;
    setIsResetting(true);
    try {
      const response = await fetch("/api/transactions/reset", {
        method: "POST",
      });
      if (response.ok) {
        const data = await response.json();
        setTransactions(data.data);
      }
    } catch (err) {
      console.error("Failed to reset database:", err);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16" id="app-root-container">
      {/* Header Bar */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30 shadow-sm" id="header-bar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-md shadow-indigo-100">
              <Wallet className="w-5.5 h-5.5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-800 font-sans">
                Fluxo Finance <span className="text-indigo-600 text-xs font-bold bg-indigo-50 px-2.5 py-0.5 rounded-full ml-1.5 select-none">AI 自动版</span>
              </span>
              <p className="text-xs text-slate-500">智能记账 · 自动同步</p>
            </div>
          </div>

          <div className="flex items-center gap-3" id="header-controls">
            {/* Live Sync Indicator from Bento Grid Design */}
            <div className="flex items-center bg-green-100 text-green-700 px-3 py-1 rounded-full border border-green-200 shadow-xs">
              <span className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></span>
              <span className="text-xs font-semibold uppercase tracking-wider">系统已同步</span>
            </div>

            {/* Reset Seed Button */}
            <button
              onClick={handleResetData}
              disabled={isResetting}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-bold cursor-pointer transition-all shadow-xs disabled:opacity-50"
              title="恢复初始演示账目"
              id="reset-ledger-btn"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin" : ""}`} />
              重置演示账本
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 sm:mt-8 space-y-6" id="main-content">
        {/* Core Vision Explainer Widget */}
        <div className="bg-gradient-to-br from-indigo-600 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg border border-indigo-700/30" id="vision-banner">
          {/* Subtle light effects */}
          <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-indigo-500/15 blur-3xl"></div>
          <div className="absolute -left-20 -bottom-20 w-64 h-64 rounded-full bg-indigo-600/15 blur-3xl"></div>

          <div className="relative z-10 space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-indigo-100 border border-white/10 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              真正的免手动记账新时代
            </div>

            <div className="space-y-2 max-w-2xl">
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight leading-snug">
                告别繁琐手动！手机收到账单，后台 AI 直接入账
              </h1>
              <p className="text-indigo-100/90 text-xs sm:text-sm leading-relaxed">
                传统的记账软件需要每一笔都手动输入，容易遗忘。<strong>AutoLedger</strong> 模拟了手机通知自动抓取服务：您在手机上收到的微信支付、支付宝或银行短信，AI 会立刻在后台完成金额识别、类型推导并自动划入预算分类中。您也可以直接对小票拍照或截屏，交由 AI 一键极速读取入账！
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10" id="banner-features">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Smartphone className="w-4.5 h-4.5 text-indigo-300" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">短信通知拦截入账</div>
                  <div className="text-[10px] text-indigo-200">后台自动解析 0 手工</div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Camera className="w-4.5 h-4.5 text-indigo-300" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">小票收据 AI 扫描</div>
                  <div className="text-[10px] text-indigo-200">识别商品明细自动分类</div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <TrendingUp className="w-4.5 h-4.5 text-indigo-300" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">全智能消费统计看板</div>
                  <div className="text-[10px] text-indigo-200">多维度预算超标预警</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bento Grid Application Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="bento-layout">
          {/* Left Column: Automated Input (Span 5) */}
          <div className="lg:col-span-5 space-y-6" id="bento-left">
            <IntakePortal onTransactionAdded={handleTransactionAdded} />

            {/* Simulated Tips card with Bento style */}
            <div className="bg-slate-800 text-slate-100 rounded-3xl p-5 flex gap-3 text-xs font-medium border border-slate-700/30 shadow-md" id="tips-banner">
              <Info className="w-5 h-5 shrink-0 text-indigo-400 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold text-indigo-300 block">💡 极速体验指南</span>
                <p className="text-slate-300 leading-relaxed">
                  1. 在左上角<strong>【推送/短信模拟】</strong>中点击不同的模板，或直接编辑框中短信，再点击蓝色按钮模拟接收，账本会瞬间自动计入！
                </p>
                <p className="text-slate-300 leading-relaxed">
                  2. 在<strong>【AI 小票扫描】</strong>中，点击预设的商品小票或上传真实的消费凭证，AI 将一键提取结构化数据。
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Charts & Detailed Lists (Span 7) */}
          <div className="lg:col-span-7 space-y-6" id="bento-right">
            {/* Visual Analytics */}
            <Analytics transactions={transactions} />

            {/* Detailed History logs */}
            <TransactionList
              transactions={transactions}
              onDeleteTransaction={handleDeleteTransaction}
              onUpdateTransaction={handleUpdateTransaction}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
