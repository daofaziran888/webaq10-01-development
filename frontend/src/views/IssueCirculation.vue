<template>
  <section class="page-head"><div><h2>签审与交阅</h2><p>按实际送签版本核对并发放校样。</p></div></section>
  <p v-if="!archive.reviews.length">暂无送签件</p>
  <div v-for="review in archive.reviews" :key="review.id" class="workflow-item" :data-review-id="review.id">
    <h3>{{ proofTitle(review.proofId) }} · 第 {{ review.revision }} 版 · {{ review.audience }}</h3>
    <p>{{ review.state }}</p>
    <ProofContent :sections="review.sections" label="送签件预览" />
    <div class="editor-line">
      <button v-if="review.state === '待签审'" class="btn primary" @click="act(() => approveReview(review.id), '已签审')">签审通过</button>
      <button v-if="review.state === '已签审'" class="btn" @click="act(() => issueReceipt(review.id), '已发放')">发放交阅件</button>
    </div>
  </div>
  <h3>发放回执</h3>
  <div v-for="receipt in archive.receipts" :key="receipt.id" class="editor-line" :data-receipt-id="receipt.id">
    <span>{{ receipt.issue }} · {{ receipt.audience }} · 第 {{ receipt.revision }} 版 · {{ receipt.state }}</span>
    <button v-if="receipt.state === '生效'" class="btn" @click="act(() => withdrawReceipt(receipt.id), '已收回')">收回发放件</button>
  </div>
  <RouterLink to="/readers">打开读者查验</RouterLink>
  <h3>读者来件</h3>
  <ul><li v-for="note in archive.notes" :key="note.id">{{ noteTitle(note.receiptId, note.sectionId) }}：{{ note.message }}</li></ul>
  <p role="status">{{ message }}</p>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ProofContent from '@/components/ProofContent.vue'
import { approveReview, issueReceipt, loadArchive, withdrawReceipt } from '@/domain/issue-circulation'

const archive = ref(loadArchive())
const message = ref('')
function proofTitle(id: string) {
  return archive.value.proofs.find(item => item.id === id)?.title ?? id
}
function noteTitle(receiptId: string, sectionId: string) {
  const receipt = archive.value.receipts.find(item => item.id === receiptId)
  const section = receipt?.sections.find(item => item.id === sectionId)
  return `${receipt?.issue ?? '刊号未知'} · ${section?.label ?? '栏目未知'}`
}
function act(operation: () => void | string, success: string) {
  try {
    const receipt = operation()
    archive.value = loadArchive()
    message.value = receipt ? `${success} ${receipt}` : success
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
  }
}
</script>
