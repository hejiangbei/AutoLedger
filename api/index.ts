type Transaction = {
  id: string;
  date: string;
  amount: number;
  type: "expense" | "income";
  category: string;
  vendor: string;
  source: string;
  remark: string;
  refundAmount?: number;
  rawText?: string;
};

const seed: Transaction[] = [
  { id: "t1", date: "2026-06-05", amount: 25.5, type: "expense", category: "餐饮", vendor: "美团外卖", source: "manual", remark: "午餐黄焖鸡" },
  { id: "t2", date: "2026-06-12", amount: 120, type: "expense", category: "娱乐", vendor: "万达影城", source: "manual", remark: "电影票2张" },
  { id: "t3", date: "2026-06-25", amount: 15000, type: "income", category: "其它", vendor: "某某科技公司", source: "sms", remark: "6月份工资" }
];

let transactions = structuredClone(seed);

function json(res: any, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function requestPath(req: any) {
  if (req.query?.path) return `/api/${String(req.query.path)}`;
  const original = req.headers["x-vercel-original-path"] || req.url || "/api";
  return new URL(original, "https://auto-ledger.local").pathname;
}

async function bodyOf(req: any) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function parseNotification(text: string): Transaction {
  const amountMatch = text.match(/(?:¥|￥|人民币)?\s*(\d+(?:\.\d{1,2})?)\s*元?/);
  if (!amountMatch) throw new Error("未识别到交易金额");
  const income = /收入|入账|转入|工资|退款|收款/.test(text);
  const category = /餐|外卖|咖啡|茶|美团/.test(text) ? "餐饮"
    : /地铁|公交|打车|滴滴|加油/.test(text) ? "交通"
    : /电影|游戏|门票|会员/.test(text) ? "娱乐"
    : /房租|房贷|物业/.test(text) ? "住房"
    : /药|医院|医疗/.test(text) ? "医疗"
    : /淘宝|京东|购物|超市/.test(text) ? "购物" : "其它";
  const knownVendor = ["美团外卖", "美团", "滴滴出行", "淘宝", "京东", "星巴克", "麦当劳", "喜茶"]
    .find((name) => text.includes(name));
  return {
    id: `t_${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toISOString().slice(0, 10),
    amount: Number(amountMatch[1]),
    type: income ? "income" : "expense",
    category,
    vendor: knownVendor || "未识别商户",
    source: "sms",
    remark: "通知自动解析",
    rawText: text
  };
}

export default async function handler(req: any, res: any) {
  const method = String(req.method || "GET").toUpperCase();
  const path = requestPath(req);
  const body = await bodyOf(req);

  if (path.endsWith("/api/transactions") || path === "/api") {
    if (method === "GET") return json(res, 200, transactions);
    if (method === "POST") {
      const { date, amount, type, category, vendor, source, remark, refundAmount } = body;
      if (!date || !Number.isFinite(Number(amount)) || Number(amount) <= 0 || !["expense", "income"].includes(type) || !category || !vendor) {
        return json(res, 400, { error: "请填写有效的日期、金额、类型、分类和商户" });
      }
      const tx: Transaction = { id: `t_${Date.now()}${Math.random().toString(36).slice(2, 6)}`, date, amount: Number(amount), type, category, vendor, source: source || "manual", remark: remark || "", refundAmount: Number(refundAmount) || 0 };
      transactions.unshift(tx);
      return json(res, 201, tx);
    }
  }

  if (path.endsWith("/api/transactions/reset") && method === "POST") {
    transactions = structuredClone(seed);
    return json(res, 200, { success: true, data: transactions });
  }

  const idMatch = path.match(/\/api\/transactions\/([^/]+)$/);
  if (idMatch && method === "DELETE") {
    const before = transactions.length;
    transactions = transactions.filter((tx) => tx.id !== idMatch[1]);
    return before === transactions.length ? json(res, 404, { error: "交易未找到" }) : json(res, 200, { success: true });
  }
  if (idMatch && method === "PUT") {
    const index = transactions.findIndex((tx) => tx.id === idMatch[1]);
    if (index < 0) return json(res, 404, { error: "交易未找到" });
    transactions[index] = { ...transactions[index], ...body, id: transactions[index].id, amount: Number(body.amount ?? transactions[index].amount) };
    return json(res, 200, transactions[index]);
  }

  if (path.endsWith("/api/parse-auto") && method === "POST") {
    if (!body.text || typeof body.text !== "string") return json(res, 400, { error: "请输入短信或通知内容" });
    try {
      const tx = parseNotification(body.text);
      transactions.unshift(tx);
      return json(res, 200, { success: true, transaction: tx });
    } catch (error: any) {
      return json(res, 422, { error: error.message });
    }
  }

  if (path.endsWith("/api/parse-receipt") && method === "POST") {
    return json(res, 503, { error: "小票 AI 识别服务尚未配置，请先使用手动记账" });
  }

  return json(res, 404, { error: "接口不存在" });
}
