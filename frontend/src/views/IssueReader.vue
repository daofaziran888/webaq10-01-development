<template>
  <section class="page-head"><div><h2>读者查验</h2><p>查看可供读者查验的发放版本并提交栏目意见。</p></div></section>
  <label>查验刊号 <input v-model.trim="issue" placeholder="输入刊号"></label>
  <p v-if="!receipts.length">暂无可查验的发放件</p>
  <div v-for="receipt in receipts" :key="receipt.id" class="workflow-item" :data-receipt-id="receipt.id">
    <h3>{{ receipt.issue }} · {{ receipt.title }} · 第 {{ receipt.revision }} 版</h3>
    <ProofContent :sections="receipt.sections" label="读者查验正文" />
    <div class="editor-line">
      <button class="btn" type="button" @click="downloadReceipt(receipt)">下载对外正文</button>
      <button class="btn" type="button" @click="selectReceipt(receipt)">提交栏目意见</button>
    </div>
  </div>
  <form v-if="selected" class="editor" @submit.prevent="submitNote">
    <h3>栏目意见 · {{ selected.issue }}</h3>
    <label>评论栏目 <select v-model="section" required><option disabled value="">选择栏目</option>
      <option v-for="item in selected.sections" :key="item.id" :value="item.id">{{ item.label }}</option>
    </select></label>
    <label for="reader-message">意见</label>
    <textarea id="reader-message" v-model.trim="note" rows="3" required />
    <button class="btn primary">提交意见</button>
  </form>
  <p role="status">{{ message }}</p>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ProofContent from '@/components/ProofContent.vue'
import { loadArchive, saveReaderNote } from '@/domain/issue-circulation'
import type { Receipt } from '@/domain/issue-circulation'
import { plainSectionText } from '@/domain/proof-copy'

const archive = ref(loadArchive())
const issue = ref('')
const selected = ref<Receipt>()
const section = ref('')
const note = ref('')
const message = ref('')
const receipts = computed(() => archive.value.receipts.filter(item => item.state === '生效' && item.audience === '对外' && item.issue.includes(issue.value)))
function selectReceipt(receipt: Receipt) {
  selected.value = receipt
  section.value = ''
  note.value = ''
}
function submitNote() {
  if (!selected.value) return
  try {
    const id = saveReaderNote(selected.value.id, section.value, note.value)
    message.value = `来件登记 ${id}`
    selected.value = undefined
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
  }
}
function downloadReceipt(receipt: Receipt) {
  const lines = [receipt.issue, receipt.title, ...receipt.sections.map(item => `${item.role} · ${item.label}\n${plainSectionText(item.body)}`)]
  const file = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = `${receipt.issue}-r${receipt.revision}.txt`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
</script>
