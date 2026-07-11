import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Set up body parsers with limits for base64 image uploads
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ limit: "25mb", extended: true }));

// Database File Path
// Vercel functions can only write to the temporary directory. This keeps the
// demo API functional on Vercel while preserving the project file locally.
const DB_PATH = process.env.VERCEL
  ? path.join(process.env.TMPDIR || "/tmp", "auto-ledger-transactions.json")
  : path.join(__dirname, "transactions.json");

// Default initial seed transactions
const DEFAULT_TRANSACTIONS = [
  { "id": "t1", "date": "2026-06-05", "amount": 25.5, "type": "expense", "category": "餐饮", "vendor": "美团外卖", "source": "manual", "remark": "午餐黄焖鸡" },
  { "id": "t2", "date": "2026-06-12", "amount": 120.0, "type": "expense", "category": "娱乐", "vendor": "万达影城", "source": "manual", "remark": "电影票2张" },
  { "id": "t3", "date": "2026-06-15", "amount": 3500.0, "type": "expense", "category": "住房", "vendor": "房东老王", "source": "sms", "remark": "房租月付" },
  { "id": "t4", "date": "2026-06-18", "amount": 15.0, "type": "expense", "category": "交通", "vendor": "滴滴出行", "source": "sms", "remark": "下班打车" },
  { "id": "t5", "date": "2026-06-20", "amount": 89.9, "type": "expense", "category": "购物", "vendor": "淘宝", "source": "receipt", "remark": "夏日短袖" },
  { "id": "t6", "date": "2026-06-25", "amount": 15000.0, "type": "income", "category": "其它", "vendor": "某某科技公司", "source": "sms", "remark": "6月份工资" },
  { "id": "t7", "date": "2026-06-28", "amount": 156.4, "type": "expense", "category": "水电物业", "vendor": "国家电网", "source": "sms", "remark": "6月电费" },
  { "id": "t8", "date": "2026-07-01", "amount": 35.0, "type": "expense", "category": "餐饮", "vendor": "星巴克", "source": "receipt", "remark": "冰美式咖啡" },
  { "id": "t9", "date": "2026-07-03", "amount": 18.5, "type": "expense", "category": "交通", "vendor": "深圳地铁", "source": "sms", "remark": "地铁乘车" },
  { "id": "t10", "date": "2026-07-05", "amount": 268.0, "type": "expense", "category": "购物", "vendor": "京东", "source": "receipt", "remark": "电动牙刷", "refundAmount": 50.0 },
  { "id": "t11", "date": "2026-07-07", "amount": 88.0, "type": "expense", "category": "娱乐", "vendor": "大麦网", "source": "sms", "remark": "话剧门票" },
  { "id": "t12", "date": "2026-07-08", "amount": 54.0, "type": "expense", "category": "餐饮", "vendor": "麦当劳", "source": "receipt", "remark": "巨无霸套餐" },
  { "id": "t13", "date": "2026-07-09", "amount": 30.0, "type": "expense", "category": "医疗", "vendor": "海王星辰大药房", "source": "sms", "remark": "感冒药" },
  { "id": "t14", "date": "2026-07-10", "amount": 42.0, "type": "expense", "category": "餐饮", "vendor": "喜茶", "source": "sms", "remark": "下午茶点单", "refundAmount": 42.0 }
];

// Helper functions for database
function getTransactions() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_TRANSACTIONS, null, 2), "utf8");
      return DEFAULT_TRANSACTIONS;
    }
    const data = fs.readFileSync(DB_PATH, "utf8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database file, returning memory backup:", err);
    return DEFAULT_TRANSACTIONS;
  }
}

function saveTransactions(transactions: any) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(transactions, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing database file:", err);
  }
}

// Initialize Gemini SDK lazily
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("WARNING: GEMINI_API_KEY is not defined. AI functionality will be limited.");
    }
    geminiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return geminiClient;
}

// REST API Endpoints
app.get("/api/transactions", (req, res) => {
  const list = getTransactions();
  res.json(list);
});

app.post("/api/transactions", (req, res) => {
  const { date, amount, type, category, vendor, source, remark, refundAmount } = req.body;
  if (!date || amount === undefined || !type || !category || !vendor) {
    return res.status(400).json({ error: "必填字段缺失：日期、金额、类型、分类、商户" });
  }

  const list = getTransactions();
  const newTx = {
    id: "t_" + Date.now() + Math.random().toString(36).substr(2, 4),
    date,
    amount: Number(amount),
    type,
    category,
    vendor,
    source: source || "manual",
    remark: remark || "",
    refundAmount: refundAmount !== undefined ? Number(refundAmount) : 0
  };

  list.unshift(newTx);
  saveTransactions(list);
  res.status(201).json(newTx);
});

app.put("/api/transactions/:id", (req, res) => {
  const { id } = req.params;
  const { date, amount, type, category, vendor, remark, refundAmount } = req.body;

  const list = getTransactions();
  const index = list.findIndex((tx: any) => tx.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "交易未找到" });
  }

  list[index] = {
    ...list[index],
    ...(date && { date }),
    ...(amount !== undefined && { amount: Number(amount) }),
    ...(type && { type }),
    ...(category && { category }),
    ...(vendor && { vendor }),
    ...(remark !== undefined && { remark }),
    refundAmount: refundAmount !== undefined ? Number(refundAmount) : (list[index].refundAmount || 0)
  };

  saveTransactions(list);
  res.json(list[index]);
});

app.delete("/api/transactions/:id", (req, res) => {
  const { id } = req.params;
  let list = getTransactions();
  const originalLength = list.length;
  list = list.filter((tx: any) => tx.id !== id);

  if (list.length === originalLength) {
    return res.status(404).json({ error: "交易未找到" });
  }

  saveTransactions(list);
  res.json({ success: true, message: "交易删除成功" });
});

// Clear all transactions back to seed
app.post("/api/transactions/reset", (req, res) => {
  saveTransactions(DEFAULT_TRANSACTIONS);
  res.json({ success: true, data: DEFAULT_TRANSACTIONS });
});

// AI Parsing of SMS / Notification Log Text
app.post("/api/parse-auto", async (req, res) => {
  const { text } = req.body;
  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "请输入需要解析的消费短信或通知内容" });
  }

  const aiClient = getGeminiClient();
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "Gemini API key is not configured. Please check your secrets." });
  }

  try {
    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `你是一个智能消费账单短信自动识别助手。请从下面给出的短信、推送通知或交易文本中提取出完整的交易数据。

输入文本: "${text}"

请提取出：
1. amount: 交易金额。必须是一个正数，单位为元（如果是外币，请尝试根据常识计算金额，返回数字）。
2. type: 交易类型，只能是 'expense' (如果是消费、付款、支出、转出、取现、扣费) 或者 'income' (如果是工资、转入、收入、退款、收款)。
3. category: 消费分类。你必须根据商户/交易内容和常识将它分配到以下固定分类之一：
   '餐饮' (如外卖、餐馆、咖啡、零食等)
   '交通' (如地铁、公交、打车、加油、高铁、机票等)
   '购物' (如淘宝、京东、超市、服饰、日百等)
   '娱乐' (如电影、游戏、会员、演出等)
   '水电物业' (如电费、水费、话费网费、物业费等)
   '医疗' (如药品、医院、体检等)
   '住房' (如房租、房贷、家具家装等)
   '其它' (无法归入上述类的其他支出/收入)
4. vendor: 交易商户或对方。提取出明晰具体的商户或交易对方名字（如：'美团外卖'、'星巴克'、'滴滴出行'、'尾号1234卡'等）。如果没有，请填写'未知商户'。
5. date: 交易发生的日期，格式为 YYYY-MM-DD。若文本只提到了具体月份和日期（例如'7月11日'或'07-11'），请默认结合当前年份（2026年）生成 '2026-07-11'。如果完全没提到，请使用当前日期。
6. remark: 简短的解析备注（例如'由支付宝推送自动解析'，或者包含原交易部分说明）。`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: { type: Type.NUMBER, description: "交易金额。数字。" },
            type: { type: Type.STRING, description: "支出或收入：'expense' 或 'income'" },
            category: { type: Type.STRING, description: "必须属于：餐饮, 交通, 购物, 娱乐, 水电物业, 医疗, 住房, 其它" },
            vendor: { type: Type.STRING, description: "商户名，例如'京东'、'麦当劳'等" },
            date: { type: Type.STRING, description: "交易日期 YYYY-MM-DD" },
            remark: { type: Type.STRING, description: "提取的备注或原交易小结" }
          },
          required: ["amount", "type", "category", "vendor", "date", "remark"]
        }
      }
    });

    const resultText = response.text?.trim() || "{}";
    const parsedData = JSON.parse(resultText);

    // Save parsed transaction
    const list = getTransactions();
    const newTx = {
      id: "t_" + Date.now() + Math.random().toString(36).substr(2, 4),
      date: parsedData.date,
      amount: parsedData.amount,
      type: parsedData.type || "expense",
      category: parsedData.category || "其它",
      vendor: parsedData.vendor || "未知商户",
      source: "sms",
      remark: parsedData.remark || "短信自动解析",
      rawText: text
    };

    list.unshift(newTx);
    saveTransactions(list);

    res.json({ success: true, transaction: newTx });
  } catch (err: any) {
    console.error("Failed to parse SMS with Gemini:", err);
    res.status(500).json({ error: "AI解析失败：" + (err.message || err) });
  }
});

// AI Parsing of Base64 Receipt Photo
app.post("/api/parse-receipt", async (req, res) => {
  const { imageBase64, mimeType } = req.body;
  if (!imageBase64 || !mimeType) {
    return res.status(400).json({ error: "账单图片和MIME类型缺失" });
  }

  const aiClient = getGeminiClient();
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "Gemini API key is not configured. Please check your secrets." });
  }

  try {
    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: mimeType,
            data: imageBase64
          }
        },
        {
          text: `你是一个专业的消费账单和支付收据AI识别专家。
请仔细查看这张收据、小票、发票或支付截图，并准确提取其中的核心交易数据。

分类映射规则 (必须归为以下之一):
- '餐饮' (外卖、饭馆、快餐、咖啡饮品、超市买菜、零食等)
- '交通' (出租车、地铁、加油、高铁票、机票等)
- '购物' (网购衣服、数码电子、超市百货等)
- '娱乐' (游戏、电影票、娱乐场所、音视频会员等)
- '水电物业' (电费、水费、话费充值、宽带网费、物业管理等)
- '医疗' (药店买药、医院挂号缴费、体检、牙科等)
- '住房' (房租租金、房贷、大件家具家电、家政等)
- '其它' (上述均不适用的情况)

如果交易金额不清晰，请寻找 '合计'、'实付'、'Total'、'应付' 或最大金额数。
日期格式必须为 YYYY-MM-DD，如果无法获取年份请默认使用 2026 年。`
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: { type: Type.NUMBER, description: "交易实付金额。正数。" },
            type: { type: Type.STRING, description: "只能是 'expense' (绝大多数收据) 或 'income'" },
            category: { type: Type.STRING, description: "必须属于：餐饮, 交通, 购物, 娱乐, 水电物业, 医疗, 住房, 其它" },
            vendor: { type: Type.STRING, description: "商户名称，如'星巴克'、'美团外卖'、'沃尔玛'、'罗森'等" },
            date: { type: Type.STRING, description: "交易日期 YYYY-MM-DD" },
            remark: { type: Type.STRING, description: "对交易内容的极其简短的中文小结，例如'星巴克咖啡消费'、'超市生活用品购买'等" }
          },
          required: ["amount", "type", "category", "vendor", "date", "remark"]
        }
      }
    });

    const resultText = response.text?.trim() || "{}";
    const parsedData = JSON.parse(resultText);

    // Save parsed transaction
    const list = getTransactions();
    const newTx = {
      id: "t_" + Date.now() + Math.random().toString(36).substr(2, 4),
      date: parsedData.date,
      amount: parsedData.amount,
      type: parsedData.type || "expense",
      category: parsedData.category || "其它",
      vendor: parsedData.vendor || "未识别商户",
      source: "receipt",
      remark: parsedData.remark || "AI小票扫描解析"
    };

    list.unshift(newTx);
    saveTransactions(list);

    res.json({ success: true, transaction: newTx });
  } catch (err: any) {
    console.error("Failed to parse receipt with Gemini:", err);
    res.status(500).json({ error: "小票AI解析失败：" + (err.message || err) });
  }
});

// Configure Vite middleware for dev or static server for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running on http://0.0.0.0:${PORT}`);
  });
}

// Vercel imports the Express app as a serverless function. The standalone
// listener is only needed for local development and traditional Node hosting.
if (!process.env.VERCEL) {
  startServer();
}

export default app;
