const REST_PATH = "/rest/v1/"
const CACHE_TTL = 60_000

let cache = null
let cacheAt = 0

function getEnv() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url) throw new Error("缺少环境变量 SUPABASE_URL")
  if (!key) throw new Error("缺少环境变量 SUPABASE_SECRET_KEY")
  return { url: url.replace(/\/+$/, ""), key }
}

// 把 PostgREST OpenAPI 文档解析成 { 表名: { name, columns, primaryKeys } }
function parseSpec(spec) {
  const tables = {}
  for (const [name, def] of Object.entries(spec.definitions || {})) {
    const required = Array.isArray(def.required) ? def.required : []
    const columns = []
    const primaryKeys = []
    for (const [col, meta] of Object.entries(def.properties || {})) {
      const desc = meta.description || ""
      // PostgREST 在主键列的 description 里写入 <pk/> 标记
      const isPrimaryKey = /<pk\/>/.test(desc) || /Primary Key/i.test(desc)
      if (isPrimaryKey) primaryKeys.push(col)
      columns.push({
        name: col,
        type: meta.type || "string",
        format: meta.format || null,
        isPrimaryKey,
        required: required.includes(col),
      })
    }
    tables[name] = { name, columns, primaryKeys }
  }
  return tables
}

// 探测 public schema：表、列、类型、主键。带 60s 缓存，避免每次请求都拉一遍
export async function loadSchema({ force = false } = {}) {
  const now = Date.now()
  if (!force && cache && now - cacheAt < CACHE_TTL) return cache

  const { url, key } = getEnv()
  const res = await fetch(url + REST_PATH, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
  })
  if (!res.ok) throw new Error(`探测 schema 失败：HTTP ${res.status}`)

  cache = parseSpec(await res.json())
  cacheAt = now
  return cache
}
