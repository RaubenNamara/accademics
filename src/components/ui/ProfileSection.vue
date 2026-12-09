<template>
  <!-- One category of a profile window: a white card, icon + bold green title, then label/value pairs. -->
  <section class="ps-card">
    <div class="ps-head">
      <span class="ps-icon"><component :is="icon" class="h-4 w-4" /></span>
      <h4 class="ps-title">{{ title }}</h4>
    </div>
    <div class="ps-grid">
      <div v-for="item in items" :key="item.label" class="min-w-0" :class="{ 'ps-wide': String(item.value ?? '').length > 22 }">
        <p class="ps-label">{{ sentenceCase(item.label) }}</p>
        <p class="ps-value">{{ shown(item) }}</p>
      </div>
    </div>
  </section>
</template>

<script setup>
/**
 * items: [{ label, value, name?: true }] (name: a person's name, so short words are not kept in capitals).
 */
import { niceCase, sentenceCase } from '../../utils/textCase.js';

defineProps({
  title: { type: String, required: true },
  icon: { type: [Object, Function], required: true },
  items: { type: Array, default: () => [] },
});

const shown = (item) => (item.value == null || item.value === '' ? '-' : niceCase(item.value, !item.name));
</script>

<style scoped>
.ps-card {
  border: 1px solid rgb(229 231 235);
  border-radius: 0.75rem;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 40, 25, 0.04);
}
.ps-head {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid rgb(243 244 246);
}
.ps-icon {
  display: flex;
  height: 1.75rem;
  width: 1.75rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1px solid rgb(229 231 235);
  border-radius: 0.5rem;
  color: rgb(4 120 87);
}
.ps-title {
  font-size: 0.9375rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: rgb(4 120 87);
}
.ps-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.875rem 1rem;
  padding: 1rem;
}
@media (min-width: 640px) { .ps-grid { gap: 1rem 1.5rem; } }
@media (max-width: 1023px) { .ps-wide { grid-column: 1 / -1; } }
@media (min-width: 1024px) { .ps-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.ps-label { margin-bottom: 0.125rem; font-size: 0.75rem; font-weight: 500; color: rgb(107 114 128); }
.ps-value { overflow-wrap: anywhere; font-size: 0.875rem; font-weight: 600; line-height: 1.375; color: rgb(17 24 39); }
html.dark .ps-card { border-color: var(--d-line); background: var(--d-surface); }
html.dark .ps-head { border-color: var(--d-line); }
html.dark .ps-icon { border-color: var(--d-line); color: #6ee7b7; }
html.dark .ps-title { color: #6ee7b7; }
html.dark .ps-label { color: var(--d-text-2); }
html.dark .ps-value { color: var(--d-text); }
</style>
