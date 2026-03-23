export function paymentMethodLabelZh(m: string): string {
  switch (m) {
    case "Cash":
      return "现金";
    case "WeChat":
      return "微信";
    case "Alipay":
      return "支付宝";
    case "Card":
      return "银行卡";
    case "Debt":
      return "挂账";
    default:
      return m;
  }
}
