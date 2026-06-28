<script setup>
import { computed, onMounted, ref } from "vue"
import { checkHealth, fetchTables } from "./lib/api.js"
import TableList from "./components/TableList.vue"
import DataGrid from "./components/DataGrid.vue"

const tables = ref([])
const selected = ref("")
const loadError = ref("")
const status = ref({ state: "checking", message: "检查连接中…" })

const currentTable = computed(() => tables.value.find((t) => t.name === selected.value) || null)

async function init() {
  try {
    const health = await checkHealth()
    status.value = health.connected
      ? { state: "ok", message: "已连接 Supabase" }
      : { state: "fail", message: health.message || "未连接" }
  } catch (err) {
    status.value = { state: "fail", message: String(err?.message ?? err) }
  }

  try {
    tables.value = await fetchTables()
    if (tables.value.length) selected.value = tables.value[0].name
  } catch (err) {
    loadError.value = String(err?.message ?? err)
  }
}

onMounted(init)
</script>

<template>
  <div class="app">
    <header class="topbar">
      <strong>Supabase 数据库管理后台</strong>
      <span class="status" :class="status.state">
        <i class="dot" /> {{ status.message }}
      </span>
    </header>

    <div class="body">
      <aside class="sidebar">
        <p v-if="loadError" class="error">{{ loadError }}</p>
        <TableList v-model="selected" :tables="tables" />
      </aside>

      <main class="main">
        <DataGrid v-if="currentTable" :key="currentTable.name" :table="currentTable" />
        <p v-else-if="!loadError" class="empty">在左侧选择一张表</p>
      </main>
    </div>
  </div>
</template>

<style>
body {
  margin: 0;
  font-family: system-ui, sans-serif;
  color: #1a1a1a;
}
</style>

<style scoped>
.app {
  height: 100vh;
  display: flex;
  flex-direction: column;
}
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  border-bottom: 1px solid #eee;
  background: #fff;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #bbb;
}
.status.ok .dot {
  background: #3ecf8e;
}
.status.fail .dot {
  background: #e5484d;
}
.status.checking .dot {
  background: #f5a623;
}
.body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.sidebar {
  width: 220px;
  flex-shrink: 0;
  padding: 16px 12px;
  border-right: 1px solid #eee;
  overflow-y: auto;
  background: #fcfcfc;
}
.main {
  flex: 1;
  padding: 20px 24px;
  overflow: auto;
}
.empty {
  color: #999;
}
.error {
  color: #e5484d;
  font-size: 13px;
}
</style>
