import { parseLocalTransaction, validateParsedTransaction } from "./transaction-parser.js";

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

const transactionSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    date: { type: "string", description: "交易日期，格式 YYYY-MM-DD" },
    amount: { type: "number", description: "交易金额，单位元，必须大于 0" },
    type: { type: "string", enum: ["expense", "income"] },
    category: { type: "string", enum: ["餐饮", "交通", "购物", "娱乐", "水电物业", "医疗", "住房", "其它"] },
    vendor: { type: "string", description: "商户或交易对方" },
    remark: { type: "string", description: "简短中文备注" }
  },
  required: ["date", "amount", "type", "category", "vendor", "remark"]
};

async function analyzeWithDoubao(content: Array<Record<string, any>>) {
  const apiKey = process.env.ARK_API_KEY;
  const model = process.env.ARK_MODEL || "doubao-seed-2-1-turbo-260628";
  if (!apiKey) throw new Error("ARK_API_KEY 未配置");
  const response = await fetch(process.env.ARK_BASE_URL || "https://ark.cn-beijing.volces.com/api/v3/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: `你是中文智能记账助手。准确提取一笔交易，只返回符合以下 JSON Schema 的 JSON，不要使用 Markdown：${JSON.stringify(transactionSchema)}`
        },
        { role: "user", content }
      ],
      temperature: 0.1
    }),
    signal: AbortSignal.timeout(12_000)
  });
  const result: any = await response.json();
  if (!response.ok) throw new Error(result?.error?.message || "豆包 API 调用失败");
  const outputText = result?.choices?.[0]?.message?.content;
  if (!outputText) throw new Error("豆包未返回可解析结果");
  const cleaned = String(outputText).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  const parsed = validateParsedTransaction(JSON.parse(cleaned));
  if (!parsed) throw new Error("豆包返回了无效交易数据");
  return parsed;
}

function asTransaction(parsed: any, source: "sms" | "receipt", rawText?: string): Transaction {
  return {
    id: `t_${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
    date: parsed.date,
    amount: Number(parsed.amount),
    type: parsed.type,
    category: parsed.category,
    vendor: parsed.vendor,
    source,
    remark: parsed.remark,
    ...(rawText ? { rawText } : {})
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
    let parsed;
    try {
      parsed = await analyzeWithDoubao([{ type: "text", text: `请解析这条交易通知：${body.text}` }]);
    } catch {
      parsed = parseLocalTransaction(body.text);
    }
    if (!parsed) return json(res, 422, { error: "无法从通知中可靠识别交易金额" });
    const tx = asTransaction(parsed, "sms", body.text);
    transactions.unshift(tx);
    return json(res, 200, { success: true, transaction: tx });
  }

  if (path.endsWith("/api/parse-receipt") && method === "POST") {
    if (!body.imageBase64 || !body.mimeType) return json(res, 400, { error: "缺少小票图片或图片类型" });
    try {
      const parsed = await analyzeWithDoubao([
        { type: "text", text: "请识别这张小票或支付凭证中的交易信息。" },
        { type: "image_url", image_url: { url: `data:${body.mimeType};base64,${body.imageBase64}` } }
      ]);
      const tx = asTransaction(parsed, "receipt");
      transactions.unshift(tx);
      return json(res, 200, { success: true, transaction: tx });
    } catch (error: any) {
      return json(res, 502, { error: error.message || "豆包小票识别失败" });
    }
  }

  return json(res, 404, { error: "接口不存在" });
}
