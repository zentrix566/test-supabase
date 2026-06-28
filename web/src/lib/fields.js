// 判断列是否为 JSON 类型（jsonb / json）
export function isJsonColumn(column) {
  return column.type === "object" || /json/i.test(column.format || "")
}

export function isBooleanColumn(column) {
  return column.type === "boolean"
}

export function isNumberColumn(column) {
  return column.type === "integer" || column.type === "number"
}

// 表格单元格展示：null / 对象 / 长文本做友好处理
export function formatCell(value) {
  if (value === null || value === undefined) return { text: "null", muted: true }
  if (typeof value === "object") return { text: JSON.stringify(value), muted: false }
  const text = String(value)
  return { text: text.length > 80 ? text.slice(0, 80) + "…" : text, muted: false }
}

const OMIT = Symbol("omit")
export { OMIT }

// 把表单里的字符串输入按列类型转成真实值；空值返回 OMIT 表示不提交该字段
export function parseInput(column, raw) {
  if (raw === "" || raw === null || raw === undefined) return OMIT

  if (isBooleanColumn(column)) return raw === "true"
  if (isNumberColumn(column)) {
    const n = Number(raw)
    if (Number.isNaN(n)) throw new Error(`字段 ${column.name} 不是合法数字`)
    return n
  }
  if (isJsonColumn(column)) {
    try {
      return JSON.parse(raw)
    } catch {
      throw new Error(`字段 ${column.name} 不是合法 JSON`)
    }
  }
  return raw
}

// 把已有值转成表单输入用的字符串
export function toInputString(column, value) {
  if (value === null || value === undefined) return ""
  if (isBooleanColumn(column)) return String(value)
  if (isJsonColumn(column) && typeof value === "object") return JSON.stringify(value, null, 2)
  return String(value)
}
