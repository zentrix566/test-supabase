// 统一请求封装：出错时抛出后端返回的 error 文案
async function request(url, options) {
  const res = await fetch(url, options)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `请求失败：HTTP ${res.status}`)
  return data
}

const jsonHeaders = { "Content-Type": "application/json" }

export function checkHealth() {
  return fetch("/api/health").then((r) => r.json())
}

export function fetchTables() {
  return request("/api/tables").then((d) => d.tables)
}

export function fetchRows(table, { limit = 20, offset = 0 } = {}) {
  const q = new URLSearchParams({ table, limit, offset })
  return request(`/api/rows?${q}`)
}

export function createRow(table, values) {
  return request(`/api/rows?table=${encodeURIComponent(table)}`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(values),
  }).then((d) => d.row)
}

export function updateRow(table, pk, values) {
  return request(`/api/rows?table=${encodeURIComponent(table)}`, {
    method: "PATCH",
    headers: jsonHeaders,
    body: JSON.stringify({ pk, values }),
  }).then((d) => d.row)
}

export function deleteRow(table, pk) {
  return request(`/api/rows?table=${encodeURIComponent(table)}`, {
    method: "DELETE",
    headers: jsonHeaders,
    body: JSON.stringify({ pk }),
  })
}
