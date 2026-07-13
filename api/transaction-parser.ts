export const categories = [
  "餐饮",
  "交通",
  "购物",
  "娱乐",
  "水电物业",
  "医疗",
  "住房",
  "其它",
] as const;

export type ParsedTransaction = {
  date: string;
  amount: number;
  type: "expense" | "income";
  category: (typeof categories)[number];
  vendor: string;
  remark: string;
};

export function validateParsedTransaction(value: unknown): ParsedTransaction | null {
  if (!value || typeof value !== "object") return null;

  const item = value as Record<string, unknown>;
  const amount = Number(item.amount);
  const date = String(item.date || "");
  const vendor = typeof item.vendor === "string" ? item.vendor.trim() : "";
  const category = item.category as ParsedTransaction["category"];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (item.type !== "expense" && item.type !== "income") return null;
  if (!categories.includes(category) || !vendor) return null;

  return {
    date,
    amount,
    type: item.type,
    category,
    vendor,
    remark: typeof item.remark === "string" ? item.remark : "",
  };
}

function localDate(now: Date) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function categoryOf(text: string): ParsedTransaction["category"] {
  if (/餐|咖啡|奶茶|外卖|麦当劳|肯德基|星巴克|美团/.test(text)) return "餐饮";
  if (/地铁|公交|滴滴|打车|加油|铁路|机票/.test(text)) return "交通";
  if (/房租|物业|房贷/.test(text)) return "住房";
  if (/水费|电费|燃气/.test(text)) return "水电物业";
  if (/医院|药房|医疗|挂号/.test(text)) return "医疗";
  if (/电影|游戏|演出|大麦|娱乐/.test(text)) return "娱乐";
  if (/便利店|便利蜂|淘宝|京东|超市|购物/.test(text)) return "购物";
  return "其它";
}

export function parseLocalTransaction(text: string, now = new Date()): ParsedTransaction | null {
  const amountMatches = [
    ...text.matchAll(
      /(?:消费|支付|支出|付款|扣款|收入|到账|入账|转入|工资)[^\d]{0,12}(?:人民币|￥|¥)?\s*(\d+(?:\.\d{1,2})?)\s*(?:元|块)/gi,
    ),
  ];
  const amountMatch = amountMatches.at(-1);
  if (!amountMatch) return null;

  const dateMatch = text.match(/(20\d{2})[年-](\d{1,2})[月-](\d{1,2})日?/);
  const date = dateMatch
    ? `${dateMatch[1]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[3].padStart(2, "0")}`
    : localDate(now);
  const type = /收入|到账|入账|转入|工资/.test(text) ? "income" : "expense";
  const merchantMatch = text.match(/(?:在|向)(.{1,30}?)(?:消费|支付|付款|扣款)/);
  const vendor = merchantMatch?.[1]?.trim() || "未知商户";

  return validateParsedTransaction({
    date,
    amount: Number(amountMatch[1]),
    type,
    category: categoryOf(text),
    vendor,
    remark: "本地规则识别",
  });
}
