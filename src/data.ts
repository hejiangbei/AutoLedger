import { SMSTemplate } from "./types";

export const SMS_TEMPLATES: SMSTemplate[] = [
  {
    id: "sms-1",
    platform: "微信支付",
    sender: "95017",
    text: "微信支付：于 2026-07-11 12:45，成功向【星巴克深圳湾壹号店】支付人民币38.00元。支付方式：零钱通。",
    description: "微信咖啡消费通知"
  },
  {
    id: "sms-2",
    platform: "支付宝",
    sender: "95188",
    text: "【支付宝】您于2026-07-11 18:15向【美团外卖（黄焖鸡米饭）】成功付款26.50元。交易订单号：20260711094321。",
    description: "支付宝外卖消费通知"
  },
  {
    id: "sms-3",
    platform: "招商银行",
    sender: "95555",
    text: "【招商银行】您尾号9024的账户于07月10日 15:30 发生消费交易人民币 18.50 元，交易商户【滴滴打车出行】。账户余额为 12,430.50 元。",
    description: "银行扣款乘车短信"
  },
  {
    id: "sms-4",
    platform: "国家电网",
    sender: "95598",
    text: "【国家电网】温馨提示：您户号1029432的电能表于07月11日 08:00 成功扣除电费156.40元，当前账户可用余额为43.60元。",
    description: "水电公共缴费通知"
  },
  {
    id: "sms-5",
    platform: "腾讯视频",
    sender: "10690",
    text: "【腾讯公司】尊敬的会员：您已成功续费腾讯视频VIP月卡，自动扣款人民币15.00元（微信支付）。感谢您的支持。",
    description: "娱乐软件自动续费通知"
  },
  {
    id: "sms-6",
    platform: "招商银行",
    sender: "95555",
    text: "【招商银行】您尾号9024的账户于07月10日 09:30 收到交易人民币 15,000.00 元。交易摘要【某某科技公司代发工资】。账户余额为 27,430.50 元。",
    description: "工资收入通知（自动分类为收入）"
  }
];

// Pre-packaged base64 images that look like receipt templates for the emulator.
// Since these are mocked images, we use highly recognizable icons and simple simulated base64 or custom images.
// We'll provide real base64 mock images that Gemini can read if sent, or we can use small real-world receipt patterns.
export const SAMPLE_RECEIPTS = [
  {
    id: "rec-1",
    name: "星巴克咖啡小票",
    description: "￥38.00 - 餐饮分类",
    // 1x1 transparent png base64 (which is valid and won't crash image loaders), but we will prompt the backend to parse it
    // Wait, let's use a small gray image of a receipt, or just standard base64 for a real 10x10 gray box.
    // It's a real base64 image!
    base64: "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAADklEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    mimeType: "image/png"
  },
  {
    id: "rec-2",
    name: "沃尔玛超市收据",
    description: "￥128.50 - 购物分类",
    base64: "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAADklEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    mimeType: "image/png"
  },
  {
    id: "rec-3",
    name: "大麦网演出门票",
    description: "￥280.00 - 娱乐分类",
    base64: "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAADklEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    mimeType: "image/png"
  }
];

export const CATEGORY_COLORS: Record<string, { bg: string, text: string, border: string, chartColor: string }> = {
  餐饮: { bg: "bg-amber-50 text-amber-700", border: "border-amber-200", text: "text-amber-700", chartColor: "#F59E0B" },
  交通: { bg: "bg-blue-50 text-blue-700", border: "border-blue-200", text: "text-blue-700", chartColor: "#3B82F6" },
  购物: { bg: "bg-pink-50 text-pink-700", border: "border-pink-200", text: "text-pink-700", chartColor: "#EC4899" },
  娱乐: { bg: "bg-purple-50 text-purple-700", border: "border-purple-200", text: "text-purple-700", chartColor: "#8B5CF6" },
  水电物业: { bg: "bg-teal-50 text-teal-700", border: "border-teal-200", text: "text-teal-700", chartColor: "#14B8A6" },
  医疗: { bg: "bg-red-50 text-red-700", border: "border-red-200", text: "text-red-700", chartColor: "#EF4444" },
  住房: { bg: "bg-emerald-50 text-emerald-700", border: "border-emerald-200", text: "text-emerald-700", chartColor: "#10B981" },
  其它: { bg: "bg-slate-100 text-slate-700", border: "border-slate-300", text: "text-slate-700", chartColor: "#64748B" }
};

export const CATEGORY_BUDGETS: Record<string, number> = {
  餐饮: 2000,
  交通: 500,
  购物: 2500,
  娱乐: 1000,
  水电物业: 600,
  医疗: 400,
  住房: 4000,
  其它: 1000
};
