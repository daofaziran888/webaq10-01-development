<template>
  <section class="page-head">
    <div><h2>出刊校样</h2><p>编排本期栏目，核对正文后送签。</p></div>
  </section>
  <form class="editor-line" @submit.prevent="create">
    <label>新校样刊号 <input v-model.trim="issue" placeholder="TN-2026-013" required></label>
    <label>校样标题 <input v-model.trim="title" required></label>
    <button class="btn" type="submit">登记校样</button>
  </form>
  <div class="editor-line">
    <label>当前校样 <select v-model="proofId" @change="chooseSection('')">
      <option v-for="item in archive.proofs" :key="item.id" :value="item.id">{{ item.issue }} · {{ item.title }}</option>
    </select></label>
    <span v-if="proof">第 {{ proof.revision }} 版</span>
  </div>
  <template v-if="proof">
    <form class="editor" @submit.prevent="save">
      <h3>栏目编辑</h3>
      <div class="editor-line">
        <label>已有栏目 <select :value="sectionId" @change="chooseSection(($event.target as HTMLSelectElement).value)">
          <option value="">新增栏目</option><option v-for="section in proof.sections" :key="section.id" :value="section.id">{{ section.label }}</option>
        </select></label>
        <label>栏目类别 <select v-model="role"><option v-for="value in roles" :key="value">{{ value }}</option></select></label>
        <label>交阅范围 <select v-model="audience"><option>对外</option><option>编辑部</option></select></label>
        <label>题注 <input v-model.trim="label" required></label>
      </div>
      <label for="section-body">栏目正文</label>
      <textarea id="section-body" v-model="body" rows="4" required />
      <button class="btn primary">保存栏目</button>
    </form>
    <ProofContent :sections="proof.sections" label="校样预览" />
    <div class="editor-line">
      <button class="btn primary" type="button" @click="send('对外')">送签对外校样</button>
      <button class="btn" type="button" @click="send('编辑部')">送签编辑部校样</button>
      <RouterLink to="/circulation">打开签审与交阅</RouterLink>
    </div>
  </template>
  <p role="status">{{ message }}</p>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ProofContent from '@/components/ProofContent.vue'
import { addProof, loadArchive, submitReview, writeSection } from '@/domain/issue-circulation'
import type { Audience, SectionRole } from '@/domain/proof-copy'

const roles: SectionRole[] = ['正文', '附图', '公式', '数据附表', '引文', '译文', '正误']
const archive = ref(loadArchive())
const proofId = ref(archive.value.proofs[0]?.id ?? '')
const proof = computed(() => archive.value.proofs.find(row => row.id === proofId.value))
const issue = ref('')
const title = ref('')
const sectionId = ref('')
const role = ref<SectionRole>('正文')
const audience = ref<Audience>('对外')
const label = ref('')
const body = ref('')
const message = ref('')

function chooseSection(id: string) {
  const current = proof.value?.sections.find(row => row.id === id)
  sectionId.value = current?.id ?? ''
  role.value = current?.role ?? '正文'
  audience.value = current?.audience ?? '对外'
  label.value = current?.label ?? ''
  body.value = current?.body ?? ''
}

function perform(operation: () => string) {
  try {
    message.value = operation()
    archive.value = loadArchive()
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
  }
}

function create() {
  perform(() => {
    const item = addProof(issue.value, title.value)
    proofId.value = item.id
    issue.value = title.value = ''
    chooseSection('')
    return `已登记 ${item.issue}`
  })
}

function save() {
  perform(() => {
    const id = sectionId.value || crypto.randomUUID()
    writeSection(proofId.value, { id, role: role.value, audience: audience.value, label: label.value, body: body.value })
    sectionId.value = id
    return '栏目已保存'
  })
}

function send(scope: Audience) {
  perform(() => `送签回执 ${submitReview(proofId.value, scope)}`)
}
</script>
