<script setup>
import AppIcon from './AppIcon.vue'

defineProps({
  quote: {
    type: Object,
    default: null
  }
})
</script>

<template>
  <article class="card quote-card" aria-live="polite">
    <div class="quote-icon">
      <AppIcon name="quote" :size="24" />
    </div>
    <blockquote v-if="quote && quote.content" class="quote-text">
      “{{ quote.content }}”
    </blockquote>
    <p v-else class="quote-text">
      愿你今天安心康复，每一点进步都值得肯定。
    </p>
    <time v-if="quote && quote.date" class="quote-date" :datetime="quote.date">
      {{ quote.date }}
    </time>
  </article>
</template>

<style scoped>
.quote-card {
  border-left: 5px solid var(--color-primary);
  padding: 14px;
}

.quote-icon {
  display: flex;
  justify-content: center;
  margin-bottom: 4px;
  color: var(--color-primary);
}

.quote-text {
  margin: 0;
  color: var(--color-text);
  font-size: var(--font-base);
  line-height: 1.5;
  text-align: center;
}

.quote-date {
  display: block;
  margin-top: 6px;
  color: var(--color-text-secondary);
  font-size: var(--font-base);
  text-align: right;
}
</style>
