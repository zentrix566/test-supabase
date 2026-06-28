<script setup>
import { ref, watch } from "vue"
import { fetchRows, deleteRow } from "../lib/api.js"
import { formatCell } from "../lib/fields.js"
import RowEditor from "./RowEditor.vue"

const props = defineProps({
  table: { type: Object, required: true }, // { name, columns, primaryKeys }
})

const PAGE = 20
const rows = ref([])
const columns = ref([])
const total = ref(0)
const offset = ref(0)
const loading = ref(false)
const error = ref("")

const editor = ref(null) // { mode, row } | null

const hasPk = () => props.table.primaryKeys.length > 0
const pkOf = (row) => Object.fromEntries(props.table.primaryKeys.map((k) => [k, row[k]]))

async function load() {
  loading.value = true
  error.value = ""
  try {
    const data = await fetchRows(props.table.name, { limit: PAGE, offset: offset.value })
    rows.value = data.rows || []
    columns.value = data.columns || props.table.columns
    total.value = data.count ?? 0
  } catch (err) {
    error.value = String(err?.message ?? err)
    rows.value = []
  } finally {
    loading.value = false
  }
}

// 切换表时重置分页并重新加载
watch(
  () => props.table.name,
  () => {
    offset.value = 0
    load()
  },
  { immediate: true },
)

function changePage(delta) {
  const next = offset.value + delta * PAGE
  if (next < 0 || next >= total.value) return
  offset.value = next
  load()
}

async function remove(row) {
  if (!confirm("确认删除这一行？")) return
  try {
    await deleteRow(props.table.name, pkOf(row))
    await load()
  } catch (err) {
    error.value = String(err?.message ?? err)
  }
}

function onSaved() {
  editor.value = null
  load()
}
</script>

<template>
  <section class="grid">
    <header class="bar">
      <div>
        <h2>{{ table.name }}</h2>
        <span class="count">{{ total }} 行</span>
        <span v-if="!hasPk()" class="ro">无主键 · 只读</span>
      </div>
      <button v-if="hasPk()" @click="editor = { mode: 'create', row: null }">+ 新增</button>
    </header>

    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="loading" class="info">加载中…</p>

    <div v-if="!loading && rows.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th v-for="c in columns" :key="c.name">
              {{ c.name }}<span v-if="c.isPrimaryKey" class="pk">PK</span>
            </th>
            <th v-if="hasPk()" class="ops-head">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in rows" :key="i">
            <td v-for="c in columns" :key="c.name" :class="{ muted: formatCell(row[c.name]).muted }">
              {{ formatCell(row[c.name]).text }}
            </td>
            <td v-if="hasPk()" class="ops">
              <button class="link" @click="editor = { mode: 'edit', row }">编辑</button>
              <button class="link danger" @click="remove(row)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p v-if="!loading && !rows.length && !error" class="info">暂无数据</p>

    <footer v-if="total > PAGE" class="pager">
      <button :disabled="offset === 0" @click="changePage(-1)">上一页</button>
      <span>{{ offset + 1 }} – {{ Math.min(offset + PAGE, total) }} / {{ total }}</span>
      <button :disabled="offset + PAGE >= total" @click="changePage(1)">下一页</button>
    </footer>

    <RowEditor
      v-if="editor"
      :table="table.name"
      :columns="columns.length ? columns : table.columns"
      :primary-keys="table.primaryKeys"
      :mode="editor.mode"
      :row="editor.row"
      @close="editor = null"
      @saved="onSaved"
    />
  </section>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
h2 {
  display: inline;
  margin: 0;
  font-size: 18px;
}
.count {
  margin-left: 10px;
  color: #888;
  font-size: 13px;
}
.ro {
  margin-left: 10px;
  font-size: 12px;
  color: #b26a00;
}
.table-wrap {
  overflow-x: auto;
  border: 1px solid #eee;
  border-radius: 8px;
}
table {
  border-collapse: collapse;
  width: 100%;
  font-size: 13px;
}
th,
td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid #f0f0f0;
  white-space: nowrap;
}
th {
  background: #fafafa;
  font-weight: 600;
  position: sticky;
  top: 0;
}
.pk {
  margin-left: 4px;
  font-size: 10px;
  color: #14794e;
}
td.muted {
  color: #bbb;
}
.ops {
  white-space: nowrap;
}
.link {
  background: none;
  border: none;
  color: #2a7;
  cursor: pointer;
  font-size: 13px;
  padding: 0 6px;
}
.link.danger {
  color: #e5484d;
}
.pager {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  font-size: 13px;
}
.pager button {
  padding: 5px 12px;
  border: 1px solid #ccc;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
}
.pager button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
button {
  padding: 7px 14px;
  border: none;
  border-radius: 6px;
  background: #3ecf8e;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}
.error {
  color: #e5484d;
}
.info {
  color: #888;
}
</style>
