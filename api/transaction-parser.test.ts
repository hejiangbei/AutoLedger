import test from "node:test";
import assert from "node:assert/strict";
import { parseLocalTransaction, validateParsedTransaction } from "./transaction-parser";

test("parses a WeChat expense", () => {
  assert.deepEqual(
    parseLocalTransaction(
      "微信支付：您于2026年7月13日在便利蜂消费12.50元",
      new Date("2026-07-13T00:00:00+08:00"),
    ),
    {
      date: "2026-07-13",
      amount: 12.5,
      type: "expense",
      category: "购物",
      vendor: "便利蜂",
      remark: "本地规则识别",
    },
  );
});

test("parses income and defaults the date", () => {
  const parsed = parseLocalTransaction(
    "工资到账人民币8000元",
    new Date("2026-07-13T00:00:00+08:00"),
  );

  assert.equal(parsed?.type, "income");
  assert.equal(parsed?.date, "2026-07-13");
  assert.equal(parsed?.amount, 8000);
});

test("classifies common transaction categories", () => {
  assert.equal(parseLocalTransaction("支付宝支付：麦当劳消费38元")?.category, "餐饮");
  assert.equal(parseLocalTransaction("微信支付：深圳地铁消费6元")?.category, "交通");
});

test("rejects non-transaction text and invalid AI data", () => {
  assert.equal(parseLocalTransaction("您的验证码是123456"), null);
  assert.equal(validateParsedTransaction({ amount: 0 }), null);
});
