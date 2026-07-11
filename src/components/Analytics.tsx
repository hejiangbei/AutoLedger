import { useMemo } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend } from "recharts";
import { Transaction } from "../types";
import { CATEGORY_COLORS, CATEGORY_BUDGETS } from "../data";
import { TrendingDown, PieChart as PieIcon, ShieldAlert } from "lucide-react";

interface AnalyticsProps {
  transactions: Transaction[];
}

export default function Analytics({ transactions }: AnalyticsProps) {
  // 1. Current Month & Previous Month Stats
  const stats = useMemo(() => {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`; // e.g. "2026-07"
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthStr = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth() + 1).padStart(2, "0")}`; // e.g. "2026-06"

    let currentExpenses = 0;
    let currentIncomes = 0;
    let currentRefunds = 0;
    let prevExpenses = 0;

    // Category breakdown for current month
    const categoryTotals: Record<string, number> = {};
    Object.keys(CATEGORY_COLORS).forEach(cat => {
      categoryTotals[cat] = 0;
    });

    // Daily spending for current month (July 2026, 1 to 31)
    const dailySpendMap: Record<string, number> = {};
    // Initialize current month's days
    for (let d = 1; d <= 31; d++) {
      const dayStr = String(d).padStart(2, "0");
      dailySpendMap[`${currentMonthStr}-${dayStr}`] = 0;
    }

    transactions.forEach(tx => {
      const txMonth = tx.date.substring(0, 7); // "YYYY-MM"
      
      if (txMonth === currentMonthStr) {
        if (tx.type === "expense") {
          currentExpenses += tx.amount;
          const refund = tx.refundAmount || 0;
          currentRefunds += refund;

          const netSpent = tx.amount - refund;
          categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + netSpent;
          if (dailySpendMap[tx.date] !== undefined) {
            dailySpendMap[tx.date] += netSpent;
          }
        } else {
          currentIncomes += tx.amount;
        }
      } else if (txMonth === prevMonthStr) {
        if (tx.type === "expense") {
          const refund = tx.refundAmount || 0;
          prevExpenses += (tx.amount - refund);
        }
      }
    });

    // Format daily spend for chart
    const dailyChartData = Object.entries(dailySpendMap)
      .map(([date, amount]) => {
        const dayLabel = date.split("-")[2];
        return {
          day: `${parseInt(dayLabel)}日`,
          "支出": Number(amount.toFixed(2)),
          fullDate: date
        };
      })
      .sort((a, b) => a.fullDate.localeCompare(b.fullDate));

    // Format category totals for pie chart
    const pieChartData = Object.entries(categoryTotals)
      .map(([name, value]) => ({
        name,
        value: Number(value.toFixed(2)),
        color: CATEGORY_COLORS[name]?.chartColor || "#64748B"
      }))
      .filter(item => item.value > 0);

    // Calculate budget status
    const budgetStatus = Object.entries(CATEGORY_BUDGETS).map(([category, limit]) => {
      const spent = categoryTotals[category] || 0;
      const percentage = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        category,
        spent: Number(spent.toFixed(2)),
        limit,
        percentage: Number(percentage.toFixed(1)),
        color: CATEGORY_COLORS[category]?.chartColor || "#64748B",
        colors: CATEGORY_COLORS[category]
      };
    }).sort((a, b) => b.spent - a.spent);

    return {
      currentExpenses,
      currentIncomes,
      currentRefunds,
      prevExpenses,
      dailyChartData,
      pieChartData,
      budgetStatus
    };
  }, [transactions]);

  // YoY Comparison Expense % change
  const expensesTrend = useMemo(() => {
    if (stats.prevExpenses === 0) return null;
    const netCurrentExpenses = stats.currentExpenses - stats.currentRefunds;
    const diff = netCurrentExpenses - stats.prevExpenses;
    const pct = (diff / stats.prevExpenses) * 100;
    return {
      isDown: diff <= 0,
      text: `${Math.abs(pct).toFixed(1)}%`,
      diff: Math.abs(diff).toFixed(2)
    };
  }, [stats]);

  // Overall Budget status
  const totalBudget = Object.values(CATEGORY_BUDGETS).reduce((a, b) => a + b, 0);
  const netExpenses = stats.currentExpenses - stats.currentRefunds;
  const budgetPercentage = Math.min(100, Number(((netExpenses / totalBudget) * 100).toFixed(1)));

  return (
    <div className="space-y-6" id="analytics-section">
      {/* 1. Quick KPI Cards - Bento Style */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="kpi-cards">
        {/* Main Indigo Net Expenses Card */}
        <div className="bg-indigo-600 rounded-3xl p-6 text-white shadow-lg flex flex-col justify-between" id="net-expenses-card">
          <div>
            <div className="flex justify-between items-center">
              <p className="text-indigo-100 text-sm font-medium">本月实际支出 (净值)</p>
              <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">已扣除退款</span>
            </div>
            <h2 className="text-3.5xl font-black mt-1.5 font-mono leading-none">￥{netExpenses.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h2>
          </div>
          {expensesTrend && (
            <div className="text-xs text-indigo-200 mt-4 leading-tight">
              较上月净值 <span className="text-white font-bold">{expensesTrend.isDown ? "-" : "+"}{expensesTrend.text}</span>
              <br />
              原始总消费: <span className="text-white font-bold">￥{stats.currentExpenses.toFixed(1)}</span>
            </div>
          )}
        </div>

        {/* Total Refunds Card */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between shadow-xs" id="total-refunds-card">
          <div>
            <div className="flex justify-between items-center">
              <p className="text-slate-500 text-sm font-bold">本月累计退款</p>
              <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-100 px-2 py-0.5 rounded-full font-bold">已入账</span>
            </div>
            <h2 className="text-3.5xl font-black mt-1.5 font-mono text-amber-600 leading-none">￥{stats.currentRefunds.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h2>
          </div>
          <div className="text-xs text-slate-500 mt-4 leading-tight">
            退款抵消比例: <span className="font-bold text-slate-800">{((stats.currentRefunds / (stats.currentExpenses || 1)) * 100).toFixed(1)}%</span>
            <br />
            有退款支出: <span className="font-bold text-slate-800">{transactions.filter(t => t.type === "expense" && t.refundAmount !== undefined && t.refundAmount > 0).length} 笔</span>
          </div>
        </div>

        {/* Total Incomes Card */}
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-3xl p-6 text-white shadow-lg flex flex-col justify-between" id="total-incomes-card">
          <div>
            <div className="flex justify-between items-center">
              <p className="text-emerald-100 text-sm font-medium">本月总收入 (7月)</p>
              <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">本月薪资等</span>
            </div>
            <h2 className="text-3.5xl font-black mt-1.5 font-mono leading-none">￥{stats.currentIncomes.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h2>
          </div>
          <div className="text-xs text-emerald-100 mt-4 leading-tight">
            收支结余盈余: <span className="text-white font-bold">￥{(stats.currentIncomes - netExpenses).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        </div>

        {/* Budget Goal Gradient Card */}
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-6 text-white flex flex-col justify-between shadow-lg" id="budget-progress-card">
          <div className="flex justify-between items-start">
            <h4 className="text-sm font-bold uppercase tracking-wider opacity-90">月度预算总进度</h4>
            <span className="px-2.5 py-1 bg-white/20 rounded-lg text-[10px] font-bold">{budgetPercentage}% 已用</span>
          </div>
          <div className="mt-4">
            <div className="w-full bg-white/20 h-2.5 rounded-full overflow-hidden">
              <div 
                className="bg-white h-full transition-all duration-500 rounded-full"
                style={{ width: `${budgetPercentage}%` }}
              ></div>
            </div>
            <div className="flex justify-between mt-3 font-mono font-black text-lg">
              <span>￥{netExpenses.toFixed(0)}</span>
              <span className="opacity-60 text-sm self-center">/ ￥{totalBudget}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Area Chart: Daily Trend */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm" id="trend-chart-card">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">月度支出日历趋势</h3>
            <p className="text-slate-400 text-xs mt-0.5">展示本月每日支出的累积流向图，帮助你发现消费高峰期。</p>
          </div>
          <div className="flex space-x-2 text-xs font-semibold text-slate-400 uppercase">
            <span>周</span>
            <span className="text-indigo-600 border-b-2 border-indigo-600 pb-0.5">月</span>
            <span>年</span>
          </div>
        </div>
        <div className="h-60" id="recharts-area-container">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stats.dailyChartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="day" stroke="#94a3b8" fontSize={10} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: "#0f172a", borderRadius: "16px", border: "none", color: "#fff" }}
                labelStyle={{ fontWeight: "bold", fontSize: "11px", marginBottom: "4px" }}
                itemStyle={{ color: "#818cf8", fontSize: "12px", fontWeight: "bold" }}
                formatter={(value: any) => [`￥${value}`, "支出"]}
              />
              <Area type="monotone" dataKey="支出" stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSpend)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Donut Chart + Budgets Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="breakdown-grid">
        {/* Category Breakdown Donut */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between shadow-sm" id="pie-chart-card">
          <div className="mb-4">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
              <PieIcon className="w-4 h-4 text-pink-500" />
              消费品类占比
            </h3>
            <p className="text-slate-400 text-xs mt-0.5">了解您的资金到底流向了哪些领域。</p>
          </div>

          {stats.pieChartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 bg-slate-50/55 rounded-2xl border border-dashed border-slate-200">
              <ShieldAlert className="w-8 h-8 text-slate-300 mb-2" />
              <div className="text-xs font-bold">暂无本月消费数据</div>
              <p className="text-[10px] text-slate-400 mt-1 font-medium">模拟一些消费通知或上传小票，即可生成饼图分析。</p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 flex-1">
              <div className="w-40 h-40 shrink-0" id="recharts-pie-container">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {stats.pieChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any) => `￥${value}`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex-1 space-y-2.5 w-full">
                {stats.pieChartData.slice(0, 5).map((item) => {
                  const pct = stats.currentExpenses > 0 ? ((item.value / stats.currentExpenses) * 100).toFixed(1) : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs font-bold">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="text-slate-700">{item.name}</span>
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        ￥{item.value.toFixed(1)} <span className="text-[10px] text-slate-400 font-normal">({pct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Budget Status Tracker Bars */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col justify-between shadow-sm" id="budgets-card">
          <div className="mb-4">
            <h3 className="font-bold text-slate-800 text-sm">分类预警与预算看板</h3>
            <p className="text-slate-400 text-xs mt-0.5">各消费分类预算开支详情，超标分类将予以红色警示。</p>
          </div>

          <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[12.5rem] pr-1">
            {stats.budgetStatus.map((b) => (
              <div key={b.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <div className="flex items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${b.colors.bg}`}>
                      {b.category}
                    </span>
                    <span className="text-slate-400 text-[10px] font-medium">额度 {b.limit}元</span>
                  </div>
                  <div className="font-mono text-slate-850 text-[11px]">
                    ￥{b.spent} <span className={`text-[10px] ${b.percentage >= 100 ? "text-red-500 font-black" : "text-slate-400 font-normal"}`}>({b.percentage}%)</span>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/20">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      b.percentage >= 100 ? "bg-red-500 animate-pulse" : b.percentage >= 80 ? "bg-amber-500" : "bg-indigo-500"
                    }`}
                    style={{ width: `${Math.min(100, b.percentage)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
