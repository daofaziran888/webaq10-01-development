import { plainSectionText } from './proof-copy'
import type { Audience, Section } from './proof-copy'

const storageKey = 'techbulletin-desk:circulation-v1'
export type Proof = { id: string; issue: string; title: string; revision: number; sections: Section[] }
export type Review = { id: string; proofId: string; revision: number; audience: Audience; sections: Section[]; state: '待签审' | '已签审' | '已撤回' }
export type Receipt = { id: string; reviewId: string; issue: string; title: string; audience: Audience; revision: number; sections: Section[]; state: '生效' | '已撤回' }
export type ReaderNote = { id: string; receiptId: string; sectionId: string; message: string }
type Archive = { proofs: Proof[]; reviews: Review[]; receipts: Receipt[]; notes: ReaderNote[] }

function initial(): Archive {
  return {
    proofs: [{ id: 'proof-maintenance', issue: 'TN-2026-012', title: '冬季设备巡检技术通报', revision: 1, sections: [
      { id: 'inspection', role: '正文', label: '夜间巡检', audience: '对外', body: '<p>夜间每 <strong>2 小时</strong> 核对一次设备。</p>' },
      { id: 'sensor-map', role: '附图', label: '测点位置', audience: '对外', body: '<p>测点位于<em>北廊</em>。</p>' },
      { id: 'cooling-data', role: '数据附表', label: '冷却段记录', audience: '对外', body: '<p>入口 12 ℃，出口 16 ℃。</p>' },
      { id: 'internal-shift', role: '正文', label: '夜班交接', audience: '编辑部', body: '<p>内部备忘：先校准备用探头。</p>' },
    ] }],
    reviews: [], receipts: [], notes: [],
  }
}

export function loadArchive(): Archive {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const data: Archive = JSON.parse(saved)
      if ([data.proofs, data.reviews, data.receipts, data.notes].every(Array.isArray)) return data
    }
  } catch (error) {
    console.warn('未能读取已保存的编审记录', error)
  }
  return initial()
}

function saveArchive(data: Archive): void {
  localStorage.setItem(storageKey, JSON.stringify(data))
}

export function addProof(issue: string, title: string): Proof {
  if (!/^TN-\d{4}-\d{3,}$/.test(issue) || !title.trim()) throw new Error('填写刊号和校样标题')
  const data = loadArchive()
  const proof: Proof = { id: crypto.randomUUID(), issue, title: title.trim(), revision: 1, sections: [] }
  data.proofs.push(proof)
  saveArchive(data)
  return proof
}

export function writeSection(proofId: string, entry: Section): void {
  if (!entry.label.trim() || !plainSectionText(entry.body)) throw new Error('填写栏目题注和正文')
  const data = loadArchive()
  const proof = data.proofs.find(row => row.id === proofId)
  if (!proof) throw new Error('校样不存在')
  const index = proof.sections.findIndex(row => row.id === entry.id)
  if (index < 0) proof.sections.push(entry)
  else proof.sections[index] = entry
  proof.revision++
  saveArchive(data)
}

export function submitReview(proofId: string, audience: Audience): string {
  const data = loadArchive()
  const proof = data.proofs.find(row => row.id === proofId)
  if (!proof) throw new Error('校样不存在')
  const sections = proof.sections.filter(row => audience === '编辑部' || row.audience === '对外')
  if (!sections.length) throw new Error('本次交阅没有适用栏目')
  const duplicate = data.reviews.find(row => row.proofId === proofId && row.revision === proof.revision && row.audience === audience && row.state !== '已撤回')
  if (duplicate) return duplicate.id
  const id = crypto.randomUUID()
  data.reviews.push({ id, proofId, revision: proof.revision, audience, sections, state: '待签审' })
  saveArchive(data)
  return id
}

export function approveReview(reviewId: string): void {
  const data = loadArchive()
  const review = data.reviews.find(row => row.id === reviewId)
  if (review?.state !== '待签审') throw new Error('该件已经办理')
  review.state = '已签审'
  saveArchive(data)
}

export function issueReceipt(reviewId: string): string {
  const data = loadArchive()
  const review = data.reviews.find(row => row.id === reviewId)
  if (review?.state !== '已签审') throw new Error('该件尚未签审')
  const existing = data.receipts.find(row => row.reviewId === reviewId && row.state === '生效')
  if (existing) return existing.id
  const proof = data.proofs.find(row => row.id === review.proofId)
  if (!proof) throw new Error('校样不存在')
  const id = crypto.randomUUID()
  data.receipts.push({ id, reviewId, issue: proof.issue, title: proof.title, audience: review.audience, revision: review.revision, sections: review.sections, state: '生效' })
  saveArchive(data)
  return id
}

export function withdrawReceipt(id: string): void {
  const data = loadArchive()
  const receipt = data.receipts.find(row => row.id === id)
  if (!receipt || receipt.state !== '生效') throw new Error('发放件已不可办理')
  receipt.state = '已撤回'
  saveArchive(data)
}

export function saveReaderNote(receiptId: string, sectionId: string, message: string): string {
  const data = loadArchive()
  const receipt = data.receipts.find(row => row.id === receiptId && row.state === '生效' && row.audience === '对外')
  if (!receipt?.sections.some(section => section.id === sectionId)) throw new Error('该发放件栏目已不可查验')
  if (!message.trim()) throw new Error('填写读者意见')
  const id = crypto.randomUUID()
  data.notes.push({ id, receiptId, sectionId, message: message.trim() })
  saveArchive(data)
  return id
}
