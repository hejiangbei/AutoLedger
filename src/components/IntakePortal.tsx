import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Smartphone, Camera, FileText, Check, AlertCircle, Loader2, ArrowRight, Sparkles, Upload, FileUp } from "lucide-react";
import { Transaction } from "../types";
import { SMS_TEMPLATES, SAMPLE_RECEIPTS, CATEGORY_COLORS } from "../data";

interface IntakePortalProps {
  onTransactionAdded: (tx: Transaction) => void;
}

export default function IntakePortal({ onTransactionAdded }: IntakePortalProps) {
  const [activeTab, setActiveTab] = useState<"sms" | "receipt" | "manual">("sms");
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // SMS Tab States
  const [selectedSmsId, setSelectedSmsId] = useState(SMS_TEMPLATES[0].id);
  const [customSms, setCustomSms] = useState(SMS_TEMPLATES[0].text);

  // Receipt Tab States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);

  // Manual Form States
  const [manualAmount, setManualAmount] = useState("");
  const [manualType, setManualType] = useState<"expense" | "income">("expense");
  const [manualCategory, setManualCategory] = useState("餐饮");
  const [manualVendor, setManualVendor] = useState("");
  const [manualDate, setManualDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });
  const [manualRemark, setManualRemark] = useState("");

  const handleSmsSelect = (id: string) => {
    setSelectedSmsId(id);
    const sms = SMS_TEMPLATES.find((t) => t.id === id);
    if (sms) {
      setCustomSms(sms.text);
    }
  };

  const showNotification = (text: string, isError = false) => {
    if (isError) {
      setErrorMsg(text);
      setTimeout(() => setErrorMsg(null), 5000);
    } else {
      setSuccessMsg(text);
      setTimeout(() => setSuccessMsg(null), 5000);
    }
  };

  // Submit SMS Parse
  const handleSmsSubmit = async () => {
    if (!customSms.trim()) {
      showNotification("请输入短信或通知内容", true);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/parse-auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: customSms }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "服务器解析失败");
      }

      if (data.success && data.transaction) {
        onTransactionAdded(data.transaction);
        const emoji = data.transaction.type === "expense" ? "💸" : "💰";
        showNotification(
          `【自动入账成功】已识别并自动计入：${emoji} ${data.transaction.vendor} ${data.transaction.amount}元 (${data.transaction.category})`
        );
      }
    } catch (err: any) {
      console.error(err);
      showNotification(err.message || "AI解析出错，请稍后重试", true);
    } finally {
      setLoading(false);
    }
  };

  // Handle image upload and parse
  const processImageBase64 = async (base64Str: string, filename: string, mimeType: string) => {
    setLoading(true);
    setErrorMsg(null);
    setSelectedFileName(filename);

    try {
      const response = await fetch("/api/parse-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64Str,
          mimeType: mimeType,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "小票识别失败");
      }

      if (data.success && data.transaction) {
        onTransactionAdded(data.transaction);
        showNotification(
          `【AI收据扫描成功】已识别并自动计入：🛒 ${data.transaction.vendor} ${data.transaction.amount}元 (${data.transaction.category})`
        );
      }
    } catch (err: any) {
      console.error(err);
      showNotification(err.message || "AI扫描出错，可能是文件格式不支持或网络延迟", true);
    } finally {
      setLoading(false);
      setSelectedFileName(null);
    }
  };

  // Simulate Preset Receipt Image
  const handleSimulateReceipt = async (sampleId: string) => {
    const sample = SAMPLE_RECEIPTS.find((s) => s.id === sampleId);
    if (!sample) return;

    // Emulate sending base64
    await processImageBase64(sample.base64, `模拟_${sample.name}.png`, sample.mimeType);
  };

  // Handle Drag & Drop
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      handleFile(file);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      showNotification("请上传图片文件（JPG, PNG, WEBP等）", true);
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = () => {
      const base64data = reader.result as string;
      // Extract pure base64 from dataURL
      const base64Pure = base64data.split(",")[1];
      processImageBase64(base64Pure, file.name, file.type);
    };
  };

  // Manual submit
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAmount || isNaN(Number(manualAmount)) || Number(manualAmount) <= 0) {
      showNotification("请输入正确的金额", true);
      return;
    }
    if (!manualVendor.trim()) {
      showNotification("请输入商户/交易对象", true);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: manualDate,
          amount: Number(manualAmount),
          type: manualType,
          category: manualCategory,
          vendor: manualVendor.trim(),
          source: "manual",
          remark: manualRemark.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "手动记账失败");
      }

      onTransactionAdded(data);
      showNotification(`【手动记账成功】已记录 ${data.vendor} ${data.amount}元`);
      
      // Reset form
      setManualAmount("");
      setManualVendor("");
      setManualRemark("");
    } catch (err: any) {
      showNotification(err.message || "手动记账出错", true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden" id="intake-portal-container">
      {/* Toast Notification overlay */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-4 left-4 right-4 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2 text-sm"
          >
            <Check className="w-5 h-5 shrink-0" />
            <span className="font-medium">{successMsg}</span>
          </motion.div>
        )}
        {errorMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-4 left-4 right-4 z-50 bg-red-600 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center gap-2 text-sm"
          >
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tabs Header */}
      <div className="flex border-b border-slate-200 bg-slate-50/50 p-1.5 gap-1.5" id="intake-tabs">
        <button
          onClick={() => setActiveTab("sms")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === "sms"
              ? "bg-white text-slate-900 shadow-xs border border-slate-200"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/50"
          }`}
          id="tab-sms-btn"
        >
          <Smartphone className="w-4 h-4 text-indigo-500" />
          推送/短信模拟
        </button>
        <button
          onClick={() => setActiveTab("receipt")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === "receipt"
              ? "bg-white text-slate-900 shadow-xs border border-slate-200"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/50"
          }`}
          id="tab-receipt-btn"
        >
          <Camera className="w-4 h-4 text-rose-500" />
          AI 小票扫描
        </button>
        <button
          onClick={() => setActiveTab("manual")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
            activeTab === "manual"
              ? "bg-white text-slate-900 shadow-xs border border-slate-200"
              : "text-slate-500 hover:text-slate-900 hover:bg-slate-100/50"
          }`}
          id="tab-manual-btn"
        >
          <FileText className="w-4 h-4 text-emerald-500" />
          手动补账
        </button>
      </div>

      {/* Tab Contents */}
      <div className="p-6" id="intake-tab-content">
        {/* TAB 1: SMS LISTENER */}
        {activeTab === "sms" && (
          <div className="space-y-4" id="sms-portal">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-850 text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  智能短信与通知自动入账
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">手机支付后收到通知，后台 AI 将自动拦截并解析入账，完全免去手动操作。</p>
              </div>
            </div>

            {/* Template Selector */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" id="sms-presets-grid">
              {SMS_TEMPLATES.map((sms) => (
                <button
                  key={sms.id}
                  onClick={() => handleSmsSelect(sms.id)}
                  className={`p-2.5 rounded-2xl text-left text-xs border transition-all ${
                    selectedSmsId === sms.id
                      ? "border-indigo-500 bg-indigo-50/40 text-indigo-900 font-bold"
                      : "border-slate-200 hover:border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  <div className="font-bold text-slate-900 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                    {sms.platform}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-1">{sms.description}</div>
                </button>
              ))}
            </div>

            {/* SMS Screen Mockup */}
            <div className="border border-slate-200 rounded-3xl p-4 bg-slate-950 text-slate-100 shadow-inner relative overflow-hidden" id="phone-mockup-screen">
              <div className="absolute top-0 left-0 right-0 h-4 bg-slate-900 flex items-center justify-between px-4 text-[9px] text-slate-500 font-mono">
                <span>SIMULATOR</span>
                <span className="font-bold">LTE 100%</span>
              </div>
              
              <div className="mt-2 space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                  <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-slate-400">
                    <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 font-bold font-mono">通知服务</div>
                    <div className="text-[9px] text-slate-600">SMS INCOMING</div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider block font-mono">智能监听文本 (可自由编辑模拟真实情况)</label>
                  <textarea
                    value={customSms}
                    onChange={(e) => setCustomSms(e.target.value)}
                    className="w-full bg-slate-900/50 border border-slate-800 rounded-2xl p-3 text-xs sm:text-sm text-slate-100 font-mono focus:outline-none focus:border-indigo-500 transition-colors resize-none h-24"
                    placeholder="输入你在手机上收到的交易通知，比如微信扣款、支付宝或银行短信..."
                  />
                </div>
              </div>
            </div>

            {/* Trigger Button */}
            <button
              onClick={handleSmsSubmit}
              disabled={loading || !customSms.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-bold py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 text-sm transition-all shadow-sm shadow-indigo-100 cursor-pointer hover:shadow-md"
              id="simulate-sms-submit-btn"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  AI 正在极速智能解析账单...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  模拟手机通知到达并智能自动记账
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}

        {/* TAB 2: RECEIPT SCANNER */}
        {activeTab === "receipt" && (
          <div className="space-y-4" id="receipt-portal">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-850 text-sm flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-rose-500" />
                  AI 账单与小票照片扫描
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">直接拍照或上传消费账单/发票图片，AI 视觉助手将自动读出商品明细、商户与金额并记入。</p>
              </div>
            </div>

            {/* Simulated Receipt presets for quick test */}
            <div className="space-y-1.5">
              <label className="text-xs text-slate-500 font-bold block">没有手头小票？一键模拟预设照片扫描：</label>
              <div className="grid grid-cols-3 gap-2" id="receipt-presets-grid">
                {SAMPLE_RECEIPTS.map((rec) => (
                  <button
                    key={rec.id}
                    onClick={() => handleSimulateReceipt(rec.id)}
                    disabled={loading}
                    className="p-3 rounded-2xl border border-rose-150 bg-rose-50/10 hover:bg-rose-50/30 text-rose-950 font-bold text-xs text-left transition-all hover:border-rose-300 flex flex-col justify-between h-20 disabled:opacity-50 cursor-pointer"
                  >
                    <div className="font-bold text-slate-800 line-clamp-1">{rec.name}</div>
                    <div className="text-[10px] text-rose-600 font-mono font-bold">{rec.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* File drag-drop box */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-3xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all h-44 ${
                dragActive
                  ? "border-rose-500 bg-rose-50/20"
                  : "border-slate-250 hover:border-slate-350 bg-slate-50/30"
              }`}
              id="file-drop-area"
            >
              <input
                ref={fileInputRef}
                type="file"
                onChange={handleFileInputChange}
                accept="image/*"
                className="hidden"
              />
              {loading && selectedFileName ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-8 h-8 text-rose-500 animate-spin" />
                  <div className="text-sm font-bold text-slate-700">正在分析: {selectedFileName}</div>
                  <div className="text-xs text-slate-400 animate-pulse font-medium">Gemini 视觉神经网络正在扫描商品信息...</div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 flex items-center justify-center">
                    <FileUp className="w-5.5 h-5.5 text-rose-500" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-slate-850">拖拽上传您的账单图片</span>
                    <span className="text-xs text-slate-400 block mt-0.5">支持收据、电子发票、支付宝或微信账单截图</span>
                  </div>
                  <div className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl mt-1.5 transition-all">选择本地文件</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: MANUAL ENTRY */}
        {activeTab === "manual" && (
          <form onSubmit={handleManualSubmit} className="space-y-4" id="manual-form">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">交易类型</label>
                <div className="flex bg-slate-105 p-1 rounded-2xl border border-slate-200 bg-slate-100" id="manual-type-toggle">
                  <button
                    type="button"
                    onClick={() => setManualType("expense")}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                      manualType === "expense"
                        ? "bg-white text-rose-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    支出
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualType("income")}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                      manualType === "income"
                        ? "bg-white text-emerald-600 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    收入
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">交易金额 (元)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 rounded-2xl px-4 py-2 text-sm outline-none font-bold text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">交易分类</label>
                <select
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value)}
                  className="w-full border border-slate-200 focus:border-indigo-500 rounded-2xl px-4 py-2 text-sm outline-none font-bold text-slate-700 bg-white"
                >
                  {Object.keys(CATEGORY_COLORS).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">交易商户 / 来源</label>
                <input
                  type="text"
                  required
                  value={manualVendor}
                  onChange={(e) => setManualVendor(e.target.value)}
                  placeholder="如：麦当劳、微信转账"
                  className="w-full border border-slate-200 focus:border-indigo-500 rounded-2xl px-4 py-2 text-sm outline-none text-slate-800 font-medium"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">交易日期</label>
                <input
                  type="date"
                  required
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="w-full border border-slate-200 focus:border-indigo-500 rounded-2xl px-4 py-2 text-sm outline-none font-bold text-slate-700 bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">账单备注 (可选)</label>
                <input
                  type="text"
                  value={manualRemark}
                  onChange={(e) => setManualRemark(e.target.value)}
                  placeholder="添加一条备注信息..."
                  className="w-full border border-slate-200 focus:border-indigo-500 rounded-2xl px-4 py-2 text-sm outline-none text-slate-800 font-medium"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-4 rounded-2xl text-sm transition-all shadow-sm shadow-indigo-100 cursor-pointer flex justify-center items-center gap-2 hover:shadow-md"
              id="manual-form-submit-btn"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "记录这一笔账单"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
