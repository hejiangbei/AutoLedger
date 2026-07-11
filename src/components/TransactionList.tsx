import { useState, useMemo } from "react";
import { Transaction, CategoryType } from "../types";
import { CATEGORY_COLORS } from "../data";
import { Search, Filter, Trash2, Edit3, Smartphone, Camera, FileText, Check, X, Calendar, DollarSign, MessageSquare } from "lucide-react";

interface TransactionListProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
  onUpdateTransaction: (id: string, updatedData: Partial<Transaction>) => void;
}

export default function TransactionList({ transactions, onDeleteTransaction, onUpdateTransaction }: TransactionListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"all" | "refunded">("all");

  // Editing States
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editVendor, setEditVendor] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editRemark, setEditRemark] = useState("");
  const [editRefundAmount, setEditRefundAmount] = useState("");

  const startEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setEditAmount(tx.amount.toString());
    setEditVendor(tx.vendor);
    setEditCategory(tx.category);
    setEditDate(tx.date);
    setEditRemark(tx.remark || "");
    setEditRefundAmount((tx.refundAmount || 0).toString());
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleUpdate = async (id: string) => {
    if (!editAmount || isNaN(Number(editAmount))) return;
    if (!editVendor.trim()) return;

    onUpdateTransaction(id, {
      amount: Number(editAmount),
      vendor: editVendor.trim(),
      category: editCategory,
      date: editDate,
      remark: editRemark.trim(),
      refundAmount: editRefundAmount ? Number(editRefundAmount) : 0
    });

    setEditingId(null);
  };

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      const matchesSearch = 
        tx.vendor.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (tx.remark && tx.remark.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (tx.rawText && tx.rawText.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesCategory = categoryFilter === "all" || tx.category === categoryFilter;
      const matchesSource = sourceFilter === "all" || tx.source === sourceFilter;
      const matchesRefund = activeTab === "all" || (tx.type === "expense" && tx.refundAmount !== undefined && tx.refundAmount > 0);

      return matchesSearch && matchesCategory && matchesSource && matchesRefund;
    });
  }, [transactions, searchTerm, categoryFilter, sourceFilter, activeTab]);

  const sourceBadges = {
    sms: {
      label: "智能自动入账",
      color: "bg-indigo-50 border-indigo-100 text-indigo-700",
      icon: <Smartphone className="w-3 h-3 text-indigo-500" />
    },
    receipt: {
      label: "AI小票扫描",
      color: "bg-rose-50 border-rose-100 text-rose-700",
      icon: <Camera className="w-3 h-3 text-rose-500" />
    },
    manual: {
      label: "手动记录",
      color: "bg-emerald-50 border-emerald-100 text-emerald-700",
      icon: <FileText className="w-3 h-3 text-emerald-500" />
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 shadow-sm" id="transaction-list-card">
      {/* List Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
            交易明细流水
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono font-bold">
              {filteredTransactions.length}笔
            </span>
          </h3>
          <p className="text-slate-400 text-xs mt-0.5">查看已入账交易流，支持搜索、多维过滤、编辑和删除。</p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2 items-center" id="filter-controls">
          {/* Category Filter */}
          <div className="flex items-center gap-1.5 border border-slate-200 rounded-2xl px-3 py-1.5 bg-slate-50/50">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs font-bold text-slate-600 bg-transparent outline-none cursor-pointer"
            >
              <option value="all">全部分类</option>
              {Object.keys(CATEGORY_COLORS).map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Source Filter */}
          <div className="flex items-center gap-1.5 border border-slate-200 rounded-2xl px-3 py-1.5 bg-slate-50/50">
            <Smartphone className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="text-xs font-bold text-slate-600 bg-transparent outline-none cursor-pointer"
            >
              <option value="all">全部来源</option>
              <option value="sms">自动入账</option>
              <option value="receipt">AI小票</option>
              <option value="manual">手动记录</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-100 pb-1" id="transaction-tabs">
        <button
          onClick={() => setActiveTab("all")}
          className={`px-4 py-2 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === "all"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          全部明细流水
        </button>
        <button
          onClick={() => setActiveTab("refunded")}
          className={`px-4 py-2 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === "refunded"
              ? "border-amber-500 text-amber-600"
              : "border-transparent text-slate-400 hover:text-slate-600"
          }`}
        >
          有退款的支出
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 font-mono font-bold border border-amber-100">
            {transactions.filter(t => t.type === "expense" && t.refundAmount !== undefined && t.refundAmount > 0).length}
          </span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative" id="search-input-wrapper">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="搜索商户、备注或原短信内容..."
          className="w-full pl-11 pr-4 py-2.5 text-xs sm:text-sm border border-slate-200 focus:border-indigo-500 rounded-2xl outline-none text-slate-800 placeholder-slate-400 font-semibold bg-slate-50/30 focus:bg-white transition-all"
        />
      </div>

      {/* Transactions list container */}
      <div className="space-y-3.5 overflow-y-auto max-h-[31.25rem] pr-1" id="transactions-scroller">
        {filteredTransactions.length === 0 ? (
          <div className="text-center py-12 text-slate-400 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 flex flex-col items-center justify-center">
            <Search className="w-8 h-8 text-slate-300 mb-2" />
            <div className="text-xs font-bold">没有找到匹配的记账记录</div>
            <p className="text-[10px] text-slate-400 mt-1 font-medium">调整过滤条件，或者模拟收到一条消费通知试一下！</p>
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const isEditing = editingId === tx.id;
            const categoryMeta = CATEGORY_COLORS[tx.category] || CATEGORY_COLORS["其它"];
            const sourceMeta = sourceBadges[tx.source] || sourceBadges["manual"];

            return (
              <div
                key={tx.id}
                className={`border rounded-2xl p-4 transition-all duration-200 ${
                  isEditing
                    ? "border-indigo-500 bg-indigo-50/10"
                    : "border-slate-205 border-slate-200 hover:border-slate-300 hover:shadow-xs bg-white"
                }`}
                id={`tx-card-${tx.id}`}
              >
                {isEditing ? (
                  /* EDITING SUBFORM */
                  <div className="space-y-3 text-xs sm:text-sm" id={`edit-form-${tx.id}`}>
                    <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                      <span className="font-bold text-indigo-900 flex items-center gap-1">
                        <Edit3 className="w-3.5 h-3.5" />
                        编辑账单明细
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleUpdate(tx.id)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          保存
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          取消
                        </button>
                      </div>
                    </div>

                    <div className={`grid gap-3 ${tx.type === "expense" ? "grid-cols-3" : "grid-cols-2"}`}>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">交易商户</label>
                        <input
                          type="text"
                          value={editVendor}
                          onChange={(e) => setEditVendor(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-indigo-500 font-semibold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">交易金额</label>
                        <input
                          type="number"
                          step="0.01"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-indigo-500 font-bold text-slate-900"
                        />
                      </div>
                      {tx.type === "expense" && (
                        <div>
                          <label className="text-[10px] font-bold text-amber-600 block mb-1">退款金额</label>
                          <input
                            type="number"
                            step="0.01"
                            value={editRefundAmount}
                            onChange={(e) => setEditRefundAmount(e.target.value)}
                            className="w-full border border-amber-200 bg-amber-50/20 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-amber-500 font-bold text-amber-600"
                            placeholder="退款"
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">交易分类</label>
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-indigo-500 bg-white font-bold text-slate-700"
                        >
                          {Object.keys(CATEGORY_COLORS).map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">交易日期</label>
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-indigo-500 font-bold text-slate-700"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">账单备注</label>
                      <input
                        type="text"
                        value={editRemark}
                        onChange={(e) => setEditRemark(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-indigo-500 font-semibold text-slate-800"
                        placeholder="添加备注备注..."
                      />
                    </div>
                  </div>
                ) : (
                  /* REGULAR VIEW */
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      {/* Merchant Header & Category Badges */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-800 text-sm sm:text-base truncate">{tx.vendor}</span>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${categoryMeta.bg} ${categoryMeta.border}`}>
                          {tx.category}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold border flex items-center gap-1 ${sourceMeta.color}`}>
                          {sourceMeta.icon}
                          {sourceMeta.label}
                        </span>
                        {tx.type === "expense" && tx.refundAmount !== undefined && tx.refundAmount > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold border border-amber-200 bg-amber-50 text-amber-700 flex items-center gap-1 animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
                            已退 ￥{tx.refundAmount.toFixed(1)}
                          </span>
                        )}
                      </div>

                      {/* Info lines (Date, Source logs, remarks) */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 font-semibold">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          {tx.date}
                        </span>
                        {tx.remark && (
                          <span className="flex items-center gap-1 max-w-xs truncate text-slate-500 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                            <MessageSquare className="w-3 h-3 shrink-0 text-slate-400" />
                            {tx.remark}
                          </span>
                        )}
                      </div>

                      {/* Raw SMS Notification Log (Collapsible expand/info) */}
                      {tx.rawText && (
                        <div className="mt-2 text-[10px] bg-slate-50 border border-slate-200 rounded-2xl p-2.5 font-mono text-slate-500 max-h-16 overflow-y-auto leading-relaxed">
                          <div className="font-bold text-slate-400 text-[9px] mb-0.5">SYSTEM AUTO-INTERCEPTED LOG:</div>
                          "{tx.rawText}"
                        </div>
                      )}
                    </div>

                    {/* Right side: Amount and CTA Buttons */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {tx.type === "expense" && tx.refundAmount !== undefined && tx.refundAmount > 0 ? (
                        <div className="text-right">
                          <div className="text-sm sm:text-base font-black font-mono tracking-tight text-slate-800">
                            -￥{(tx.amount - tx.refundAmount).toFixed(2)}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono line-through font-bold mt-0.5">
                            原 ￥{tx.amount.toFixed(2)}
                          </div>
                        </div>
                      ) : (
                        <div className={`text-sm sm:text-base font-black font-mono tracking-tight ${
                          tx.type === "expense" ? "text-slate-800" : "text-emerald-600"
                        }`}>
                          {tx.type === "expense" ? "-" : "+"}￥{tx.amount.toFixed(2)}
                        </div>
                      )}

                      <div className="flex gap-1">
                        <button
                          onClick={() => startEdit(tx)}
                          className="p-1.5 rounded-xl border border-slate-200 hover:border-slate-350 hover:bg-slate-50 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                          title="编辑账单"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteTransaction(tx.id)}
                          className="p-1.5 rounded-xl border border-slate-200 hover:border-red-200 hover:bg-red-50 text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                          title="删除账单"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
