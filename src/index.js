import { withSupabase } from "@supabase/server"
import { loadSchema } from "./schema.js"

const json = (data, status = 200) => Response.json(data, { status })
const bad = (message, status = 400) => json({ error: message }, status)

// 校验 table 在探测到的白名单内，避免访问任意名称；返回该表元信息
async function resolveTable(name) {
  if (!name) return { error: "缺少 table 参数" }
  const schema = await loadSchema()
  const table = schema[name]
  if (!table) return { error: `未知的表 "${name}"` }
  return { table }
}

// 连接测试端点：前端可直接调用（auth: none）
// 用 schema 探测确认连通，跟具体表名无关，避免因缺某张表而误判未连接
const health = withSupabase({ auth: "none" }, async () => {
  try {
    const schema = await loadSchema()
    const tableCount = Object.keys(schema).length
    return json({ connected: true, tableCount, message: `已连接 Supabase（${tableCount} 张表）` })
  } catch (err) {
    return json({ connected: false, tableCount: 0, message: String(err?.message ?? err) }, 502)
  }
})

// GET /api/tables —— 列出所有表及其列、主键（运行时探测）
const listTables = withSupabase({ auth: "none" }, async () => {
  try {
    const schema = await loadSchema()
    const tables = Object.values(schema)
      .map((t) => ({ name: t.name, primaryKeys: t.primaryKeys, columns: t.columns }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return json({ tables })
  } catch (err) {
    return json({ error: String(err?.message ?? err) }, 502)
  }
})

// GET /api/rows?table=&limit=&offset= —— 分页读取某表数据
const listRows = withSupabase({ auth: "none" }, async (req, ctx) => {
  try {
    const url = new URL(req.url)
    const name = url.searchParams.get("table")
    const { table, error } = await resolveTable(name)
    if (error) return bad(error)

    const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 20, 1), 200)
    const offset = Math.max(Number(url.searchParams.get("offset")) || 0, 0)

    let query = ctx.supabaseAdmin.from(name).select("*", { count: "exact" })
    if (table.primaryKeys.length) query = query.order(table.primaryKeys[0])

    const { data, count, error: qErr } = await query.range(offset, offset + limit - 1)
    if (qErr) return bad(qErr.message, 400)

    return json({ rows: data, count, limit, offset, primaryKeys: table.primaryKeys, columns: table.columns })
  } catch (err) {
    return json({ error: String(err?.message ?? err) }, 502)
  }
})

// POST /api/rows?table= —— 新增一行（body 为字段对象）
const createRow = withSupabase({ auth: "none" }, async (req, ctx) => {
  try {
    const name = new URL(req.url).searchParams.get("table")
    const { error } = await resolveTable(name)
    if (error) return bad(error)

    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) return bad("请求体必须是 JSON 对象")

    const { data, error: qErr } = await ctx.supabaseAdmin.from(name).insert(body).select()
    if (qErr) return bad(qErr.message, 400)
    return json({ row: data?.[0] ?? null }, 201)
  } catch (err) {
    return json({ error: String(err?.message ?? err) }, 502)
  }
})

// PATCH /api/rows?table= —— 按主键更新；body: { pk: {...}, values: {...} }
const updateRow = withSupabase({ auth: "none" }, async (req, ctx) => {
  try {
    const name = new URL(req.url).searchParams.get("table")
    const { table, error } = await resolveTable(name)
    if (error) return bad(error)
    if (!table.primaryKeys.length) return bad(`表 "${name}" 没有主键，无法更新`)

    const body = await req.json().catch(() => null)
    if (!body?.pk || !body?.values || typeof body.values !== "object") return bad("缺少 pk 或 values")

    let query = ctx.supabaseAdmin.from(name).update(body.values)
    for (const col of table.primaryKeys) {
      if (body.pk[col] === undefined) return bad(`缺少主键字段 ${col}`)
      query = query.eq(col, body.pk[col])
    }

    const { data, error: qErr } = await query.select()
    if (qErr) return bad(qErr.message, 400)
    return json({ row: data?.[0] ?? null })
  } catch (err) {
    return json({ error: String(err?.message ?? err) }, 502)
  }
})

// DELETE /api/rows?table= —— 按主键删除；body: { pk: {...} }
const deleteRow = withSupabase({ auth: "none" }, async (req, ctx) => {
  try {
    const name = new URL(req.url).searchParams.get("table")
    const { table, error } = await resolveTable(name)
    if (error) return bad(error)
    if (!table.primaryKeys.length) return bad(`表 "${name}" 没有主键，无法删除`)

    const body = await req.json().catch(() => null)
    if (!body?.pk) return bad("缺少 pk")

    let query = ctx.supabaseAdmin.from(name).delete()
    for (const col of table.primaryKeys) {
      if (body.pk[col] === undefined) return bad(`缺少主键字段 ${col}`)
      query = query.eq(col, body.pk[col])
    }

    const { error: qErr } = await query
    if (qErr) return bad(qErr.message, 400)
    return json({ ok: true })
  } catch (err) {
    return json({ error: String(err?.message ?? err) }, 502)
  }
})

// 需要登录的 todos 示例：ctx.supabase 受 RLS 约束
const listTodos = withSupabase({ auth: "user" }, async (_req, ctx) => {
  const { data, error } = await ctx.supabase.from("todos").select()
  if (error) return bad(error.message)
  return json(data)
})

function fetch(req) {
  const { pathname } = new URL(req.url)
  const m = req.method

  if (pathname === "/api/health" && m === "GET") return health(req)
  if (pathname === "/api/tables" && m === "GET") return listTables(req)
  if (pathname === "/api/rows") {
    if (m === "GET") return listRows(req)
    if (m === "POST") return createRow(req)
    if (m === "PATCH") return updateRow(req)
    if (m === "DELETE") return deleteRow(req)
  }
  if (pathname === "/todos" && m === "GET") return listTodos(req)

  return json({ error: "Not Found" }, 404)
}

// 该默认导出可直接部署到 Supabase Edge Functions / Deno / Bun / Cloudflare Workers
export default { fetch }
