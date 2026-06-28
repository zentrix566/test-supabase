<script setup>
import { reactive, ref } from "vue"
import { createRow, updateRow } from "../lib/api.js"
import { isBooleanColumn, isJsonColumn, parseInput, toInputString, OMIT } from "../lib/fields.js"

const props = defineProps({
  table: { type: String, required: true },
  columns: { type: Array, required: true },
  primaryKeys: { type: Array, default: () => [] },
  mode: { type: String, default: "create" }, // create | edit
  row: { type: Object, default: null },
})
const emit = defineEmits(["close", "saved"])

const isEdit = props.mode === "edit"
const saving = ref(false)
const error = ref("")

// 表单值统一用字符串保存；编辑时用已有行预填
const form = reactive({})
for (const col of props.columns) {
  form[col.name] = isEdit ? toInputString(col, props.row?.[col.name]) : ""
}

function colKind(col) {
  if (isBooleanColumn(col)) return "boolean"
  if (isJsonColumn(col)) return "json"
  return "text"
}

async function submit() {
  saving.value = true
  error.value = ""
  try {
    if (isEdit) {
      const values = {}
      for (const col of props.columns) {
        if (col.isPrimaryKey) continue
        const original = toInputString(col, props.row?.[col.name])
        if (form[col.name] === original) continue // 只提交改动过的字段
        const parsed = parseInput(col, form[col.name])
        values[col.name] = parsed === OMIT ? null : parsed
      }
      if (!Object.keys(values).length) {
        error.value = "没有任何改动"
        saving.value = false
        return
      }
      const pk = {}
      for (const k of props.primaryKeys) pk[k] = props.row[k]
      await updateRow(props.table, pk, values)
    } else {
      const values = {}
      for (const col of props.columns) {
        const parsed = parseInput(col, form[col.name])
        if (parsed !== OMIT) values[col.name] = parsed // 留空的字段交给数据库默认值
      }
      await createRow(props.table, values)
    }
    emit("saved")
  } catch (err) {
    error.value = String(err?.message ?? err)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="modal">
      <h3>{{ isEdit ? "编辑行" : "新增行" }} · {{ table }}</h3>

      <form @submit.prevent="submit">
        <div v-for="col in columns" :key="col.name" class="field">
          <label>
            {{ col.name }}
            <span class="meta">{{ col.type }}{{ col.isPrimaryKey ? " · PK" : "" }}</span>
          </label>

          <select v-if="colKind(col) === 'boolean'" v-model="form[col.name]" :disabled="isEdit && col.isPrimaryKey">
            <option value="">（默认）</option>
            <option value="true">true</option>
            <option value="false">false</option>
          </select>

          <textarea
            v-else-if="colKind(col) === 'json'"
            v-model="form[col.name]"
            rows="3"
            placeholder='例如 {"k":"v"}'
            :disabled="isEdit && col.isPrimaryKey"
          />

          <input
            v-else
            v-model="form[col.name]"
            :placeholder="col.required ? '必填' : '留空用默认值'"
            :disabled="isEdit && col.isPrimaryKey"
          />
        </div>

        <p v-if="error" class="error">{{ error }}</p>

        <div class="actions">
          <button type="button" class="ghost" @click="emit('close')">取消</button>
          <button type="submit" :disabled="saving">{{ saving ? "保存中…" : "保存" }}</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: #00000055;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 48px 16px;
  overflow: auto;
}
.modal {
  background: #fff;
  border-radius: 10px;
  padding: 20px 22px;
  width: 100%;
  max-width: 480px;
}
h3 {
  margin: 0 0 16px;
}
.field {
  margin-bottom: 12px;
}
label {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  margin-bottom: 4px;
}
.meta {
  color: #999;
  font-size: 11px;
}
input,
select,
textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 9px;
  border: 1px solid #ccc;
  border-radius: 6px;
  font-size: 13px;
  font-family: inherit;
}
input:disabled,
textarea:disabled,
select:disabled {
  background: #f3f3f3;
  color: #888;
}
.error {
  color: #e5484d;
  font-size: 13px;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}
button {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  background: #3ecf8e;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}
button.ghost {
  background: #eee;
  color: #333;
}
button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
