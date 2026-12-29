// 全て円単位で計算し、費用や支払確認では万・億未満も表示する。
export const MAN = 10_000
export const OKU = 100_000_000
const CHO = OKU * MAN
export function yen(amount: number) {
  if (!amount) return '0円'
  let text = ''
  for (const [value, label] of [
    [CHO, '兆'],
    [OKU, '億'],
    [MAN, '万'],
    [1, ''],
  ] as const) {
    const part = Math.floor(amount / value)
    if (part) text += part.toLocaleString('ja-JP') + label
    amount %= value
  }
  return text + '円'
}
// 常設の表示は狭いので、大きい金額は端数を切り捨てる。内訳は各詳細に出す。
export function compactYen(amount: number) {
  for (const [size, unit] of [
    [CHO, '兆'],
    [OKU, '億'],
  ] as const) {
    if (amount >= size && (amount >= 10 * size || size === CHO))
      return Math.floor((amount / size) * 100) / 100 + unit
  }
  if (amount > MAN) amount -= amount % MAN
  return yen(amount).slice(0, -1)
}
