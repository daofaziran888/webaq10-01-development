<template>
  <article ref="content" :aria-label="label" class="proof-content" />
</template>

<script setup lang="ts">
import { ref, watchPostEffect } from 'vue'
import { publicationFragment } from '@/domain/proof-copy'
import type { Section } from '@/domain/proof-copy'

const props = defineProps<{ sections: readonly Section[]; label: string }>()
const content = ref<HTMLElement>()
watchPostEffect(() => content.value?.replaceChildren(publicationFragment(props.sections)))
</script>

<style scoped>
.proof-content { border: 1px solid #d8e2e8; border-radius: 8px; padding: 12px 18px; }
.proof-content :deep(section + section) { border-top: 1px solid #d8e2e8; margin-top: 12px; }
.proof-content :deep(h3) { margin-bottom: 8px; }
</style>
