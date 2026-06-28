<script setup>
defineProps({
  tables: { type: Array, default: () => [] },
  modelValue: { type: String, default: "" },
})
defineEmits(["update:modelValue"])
</script>

<template>
  <nav class="table-list">
    <p class="title">表（{{ tables.length }}）</p>
    <button
      v-for="t in tables"
      :key="t.name"
      class="item"
      :class="{ active: t.name === modelValue }"
      @click="$emit('update:modelValue', t.name)"
    >
      <span class="name">{{ t.name }}</span>
      <span v-if="!t.primaryKeys.length" class="badge" title="无主键，只读">RO</span>
    </button>
  </nav>
</template>

<style scoped>
.table-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.title {
  margin: 0 0 8px;
  font-size: 12px;
  color: #888;
  text-transform: uppercase;
}
.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  text-align: left;
  font-size: 14px;
  cursor: pointer;
  color: #222;
}
.item:hover {
  background: #00000008;
}
.item.active {
  background: #3ecf8e22;
  color: #14794e;
  font-weight: 600;
}
.badge {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  background: #ddd;
  color: #555;
}
</style>
