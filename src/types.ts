export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  type: "expense" | "income";
  category: string;
  vendor: string;
  source: "sms" | "receipt" | "manual";
  rawText?: string;
  remark?: string;
  refundAmount?: number; // Optional refund amount for expense transactions
}

export type CategoryType = "餐饮" | "交通" | "购物" | "娱乐" | "水电物业" | "医疗" | "住房" | "其它";

export interface SMSTemplate {
  id: string;
  platform: string;
  sender: string;
  text: string;
  description: string;
}

export interface ReceiptTemplate {
  id: string;
  name: string;
  description: string;
  base64Mock: string; // Base64 encoding of standard transparent pixel or placeholder, and full details for server-side fallback
}
