# Doubao Timeout Fallback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent Vercel 504 responses by limiting Doubao calls to 12 seconds and safely parsing common Chinese payment notifications locally when AI is unavailable.

**Architecture:** Put deterministic text parsing and candidate validation in a focused `api/transaction-parser.ts` module. Keep `api/index.ts` responsible for HTTP routing, Doubao transport, persistence, and selecting the fallback only after an AI failure.

**Tech Stack:** TypeScript 5.8, Node.js test runner through `tsx`, Vercel Functions, Volcengine Ark chat completions.

## Global Constraints

- Doubao remains the preferred parser.
- Every Doubao request must abort after 12,000 ms.
- A local result may be saved only when a positive transaction amount is found.
- No API keys may appear in code, logs, tests, or responses.
- Receipt recognition gets the same request timeout but no local image fallback.

---

### Task 1: Deterministic notification parser

**Files:**
- Create: `api/transaction-parser.ts`
- Create: `api/transaction-parser.test.ts`

**Interfaces:**
- Consumes: notification text and an optional current `Date`.
- Produces: `parseLocalTransaction(text: string, now?: Date): ParsedTransaction | null` and `validateParsedTransaction(value: unknown): ParsedTransaction | null`.

- [ ] **Step 1: Write failing parser tests**

Test a WeChat expense, an income notification, keyword category matching, and rejection of text without a transaction amount:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { parseLocalTransaction, validateParsedTransaction } from "./transaction-parser";

test("parses a WeChat expense", () => {
  assert.deepEqual(
    parseLocalTransaction("微信支付：您于2026年7月13日在便利蜂消费12.50元", new Date("2026-07-13T00:00:00+08:00")),
    { date: "2026-07-13", amount: 12.5, type: "expense", category: "购物", vendor: "便利蜂", remark: "本地规则识别" }
  );
});

test("parses income and defaults the date", () => {
  const parsed = parseLocalTransaction("工资到账人民币8000元", new Date("2026-07-13T00:00:00+08:00"));
  assert.equal(parsed?.type, "income");
  assert.equal(parsed?.date, "2026-07-13");
  assert.equal(parsed?.amount, 8000);
});

test("rejects non-transaction text and invalid AI data", () => {
  assert.equal(parseLocalTransaction("您的验证码是123456"), null);
  assert.equal(validateParsedTransaction({ amount: 0 }), null);
});
```

- [ ] **Step 2: Run tests and confirm failure**

Run: `node_modules/.bin/tsx.cmd --test api/transaction-parser.test.ts`

Expected: FAIL because `api/transaction-parser.ts` does not exist.

- [ ] **Step 3: Implement the parser and validator**

Create `api/transaction-parser.ts` with these exports and deterministic rules:

```ts
export const categories = ["餐饮", "交通", "购物", "娱乐", "水电物业", "医疗", "住房", "其它"] as const;
export type ParsedTransaction = { date: string; amount: number; type: "expense" | "income"; category: typeof categories[number]; vendor: string; remark: string };

export function validateParsedTransaction(value: unknown): ParsedTransaction | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(item.date)) || !Number.isFinite(Number(item.amount)) || Number(item.amount) <= 0) return null;
  if (item.type !== "expense" && item.type !== "income") return null;
  if (!categories.includes(item.category as ParsedTransaction["category"]) || typeof item.vendor !== "string" || !item.vendor.trim()) return null;
  return { date: String(item.date), amount: Number(item.amount), type: item.type, category: item.category as ParsedTransaction["category"], vendor: item.vendor.trim(), remark: typeof item.remark === "string" ? item.remark : "" };
}

export function parseLocalTransaction(text: string, now = new Date()): ParsedTransaction | null {
  const amount = text.match(/(?:消费|支付|支出|付款|扣款|收入|到账|入账|转入|工资)[^\d]{0,12}(?:人民币|￥|¥)?\s*(\d+(?:\.\d{1,2})?)\s*元?/i);
  if (!amount) return null;
  const dateMatch = text.match(/(20\d{2})[年-](\d{1,2})[月-](\d{1,2})日?/);
  const date = dateMatch ? `${dateMatch[1]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[3].padStart(2, "0")}` : [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const income = /收入|到账|入账|转入|工资/.test(text);
  const vendor = text.match(/(?:在|向)(.{1,30}?)(?:消费|支付|付款|扣款)/)?.[1]?.replace(/^.*?于(?:20\d{2}[年-]\d{1,2}[月-]\d{1,2}日?)?/, "").trim() || "未知商户";
  const category: ParsedTransaction["category"] = /餐|咖啡|奶茶|外卖|美团/.test(text) ? "餐饮" : /地铁|公交|滴滴|打车|加油/.test(text) ? "交通" : /房租|物业|房贷/.test(text) ? "住房" : /水费|电费|燃气/.test(text) ? "水电物业" : /医院|药房|医疗/.test(text) ? "医疗" : /电影|游戏|演出|大麦/.test(text) ? "娱乐" : /便利店|便利蜂|淘宝|京东|超市|购物/.test(text) ? "购物" : "其它";
  return validateParsedTransaction({ date, amount: Number(amount[1]), type: income ? "income" : "expense", category, vendor, remark: "本地规则识别" });
}
```

- [ ] **Step 4: Run parser tests**

Run: `node_modules/.bin/tsx.cmd --test api/transaction-parser.test.ts`

Expected: all tests PASS.

### Task 2: Timeout and HTTP fallback integration

**Files:**
- Modify: `api/index.ts`

**Interfaces:**
- Consumes: `parseLocalTransaction` and `validateParsedTransaction` from Task 1.
- Produces: `/api/parse-auto` responses within the Vercel limit and prompt `/api/parse-receipt` failures when Ark is slow.

- [ ] **Step 1: Add the Ark timeout**

Import the parser helpers, pass a timeout signal to Ark, and reject invalid AI output:

```ts
import { parseLocalTransaction, validateParsedTransaction } from "./transaction-parser.js";

const response = await fetch(arkUrl, {
  method: "POST",
  headers,
  body,
  signal: AbortSignal.timeout(12_000)
});

const parsed = validateParsedTransaction(JSON.parse(cleaned));
if (!parsed) throw new Error("豆包返回了无效交易数据");
return parsed;
```

- [ ] **Step 2: Integrate text fallback**

In `/api/parse-auto`, use the AI result when available and otherwise use the validated fallback without exposing the Ark error or key:

```ts
let parsed;
try {
  parsed = await analyzeWithDoubao(content);
} catch {
  parsed = parseLocalTransaction(body.text);
}
if (!parsed) return json(res, 422, { error: "无法从通知中可靠识别交易金额" });
const tx = asTransaction(parsed, "sms", body.text);
transactions.unshift(tx);
return json(res, 200, { success: true, transaction: tx });
```

- [ ] **Step 3: Verify all local checks**

Run:

```powershell
node_modules/.bin/tsx.cmd --test api/transaction-parser.test.ts
node_modules/.bin/tsc.cmd --noEmit
node_modules/.bin/vite.cmd build
```

Expected: tests PASS, type checking exits 0, and Vite reports a successful production build.

### Task 3: Publish and production verification

**Files:**
- Modify: none beyond Tasks 1 and 2.

**Interfaces:**
- Consumes: the validated implementation commit.
- Produces: a working production deployment at `https://auto-ledger-red.vercel.app`.

- [ ] **Step 1: Commit only intended files**

Stage `api/index.ts`, `api/transaction-parser.ts`, `api/transaction-parser.test.ts`, and this plan. Do not stage `.pnpm-store`, `pnpm-lock.yaml`, or `pnpm-workspace.yaml`.

- [ ] **Step 2: Push `main`**

Run: `git push origin main`

Expected: GitHub accepts the new commit and Vercel starts its connected production deployment.

- [ ] **Step 3: Verify the deployed asset and API**

POST `微信支付：您于2026年7月13日在便利蜂消费12.50元` to `/api/parse-auto` with a 25-second client timeout.

Expected: HTTP 200 with `success: true`, a transaction amount of `12.5`, and no `FUNCTION_INVOCATION_TIMEOUT`.

- [ ] **Step 4: Verify persistence endpoint**

GET `/api/transactions`.

Expected: HTTP 200 and a JSON transaction array.
