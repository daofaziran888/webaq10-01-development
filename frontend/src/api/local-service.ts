import { MODULE_BY_KEY } from '@/data/modules'
import { allRows, listRows, resetRows, saveRows } from '@/data/local-store'
import type { ActionResult, EntryRow, ModuleMeta, OverviewResult, PageResult } from '@/data/types'
import { domainFor } from '@/domain'

// 会写进数据的「往回走」动作：命中就把这条记录标成异常态，看板上能一眼看出来。
const NEGATIVE_ACTIONS = ['撤回', '撤销', '作废', '拒绝', '驳回', '停用', '忽略', '下线', '回滚']

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) {
    throw new Error(`没有登记名为 ${key} 的业务模块`)
  }
  return meta
}

export function filterRows(rows: EntryRow[], filters: Record<string, string>): EntryRow[] {
  const pairs = Object.entries(filters).filter(([, value]) => value.trim() !== '')
  if (pairs.length === 0) {
    return rows
  }
  return rows.filter((row) =>
    pairs.every(([field, value]) => String(row[field] ?? '').includes(value.trim())),
  )
}

export function listEntries(key: string, filters: Record<string, string> = {}): PageResult {
  const matched = filterRows(listRows(key), filters)
  return { items: matched, total: matched.length, page: 1, size: matched.length }
}

export function createEntry(key: string, values: Record<string, string>): ActionResult {
  const meta = moduleMeta(key)
  const missing = domainFor(key).validate(values)
  if (missing.length) {
    return { ok: false, message: `缺少必填字段：${missing.join('、')}` }
  }
  const rows = listRows(key)
  const id = Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1
  const entry: EntryRow = {
    id,
    ...Object.fromEntries(meta.fields.map((field) => [field, values[field]?.trim() ?? ''])),
    status: meta.statuses[0],
    pending: true,
    abnormal: false,
  }
  saveRows(key, [...rows, entry])
  return { ok: true, message: `${meta.entity}已登记` }
}

export function runAction(key: string, id: number, action: string): ActionResult {
  const meta = moduleMeta(key)
  const target = domainFor(key).actionTarget(action)
  if (!target) {
    return { ok: false, message: `${meta.entity}没有登记「${action}」这个动作` }
  }
  const rows = listRows(key)
  const index = rows.findIndex((row) => Number(row.id) === id)
  if (index < 0) {
    return { ok: false, message: `没有找到编号为 ${id} 的${meta.entity}` }
  }
  const hold = meta.hold
  if (hold && action === hold.action) {
    const link = rows[index][hold.match_field]
    if (!link || listRows(hold.source).some(row => String(row[hold.match_field] ?? "") === link && row.status === hold.source_status)) {
      return { ok: false, message: hold.message }
    }
  }
  const lastStatus = meta.statuses[meta.statuses.length - 1]
  const updated: EntryRow = {
    ...rows[index],
    status: target,
    pending: target !== lastStatus && target !== '已确认',
    abnormal: NEGATIVE_ACTIONS.some((verb) => action.startsWith(verb)),
  }
  const next = [...rows]
  next[index] = updated
  saveRows(key, next)
  return { ok: true, message: `${meta.entity}已${action}，当前状态「${target}」` }
}

export function resetModule(key: string): PageResult {
  resetRows(key)
  return listEntries(key)
}

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function exportEntries(
  key: string,
  filters: Record<string, string> = {},
): { filename: string; content: string } {
  const meta = moduleMeta(key)
  const header = ['id', ...meta.fields, 'status']
  const lines = [header.map(csvCell).join(',')]
  for (const row of filterRows(listRows(key), filters)) {
    lines.push([row.id, ...meta.fields.map((field) => row[field] ?? ''), row.status].map(csvCell).join(','))
  }
  return { filename: `${meta.key}.csv`, content: `\uFEFF${lines.join('\n')}` }
}

export function downloadEntries(key: string, filters: Record<string, string> = {}): void {
  const { filename, content } = exportEntries(key, filters)
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function loadOverview(): OverviewResult {
  const rows = allRows()
  const modules = [...MODULE_BY_KEY.values()].map((meta) => {
    const entries = rows[meta.key] ?? []
    return {
      name: meta.name,
      created: entries.length,
      pending: entries.filter((row) => row.pending).length,
      abnormal: entries.filter((row) => row.abnormal).length,
    }
  })
  const cards = [
    { label: '业务模块', value: modules.length },
    { label: '登记总量', value: modules.reduce((sum, item) => sum + item.created, 0) },
    { label: '待处理', value: modules.reduce((sum, item) => sum + item.pending, 0) },
    { label: '异常量', value: modules.reduce((sum, item) => sum + item.abnormal, 0) },
  ]
  return { cards, modules }
}

// ===== 跨模块查询函数 =====

/** 根据刊号列出所有关联的子模块记录 */
export function listEntriesByParent(
  parentKey: string,
  childKey: string,
  matchField: string = '刊号',
): { parent: EntryRow; children: EntryRow[] }[] {
  const parents = listRows(parentKey)
  const children = listRows(childKey)
  const result: { parent: EntryRow; children: EntryRow[] }[] = []
  for (const parent of parents) {
    const parentMatch = String(parent[matchField] ?? '')
    const matched = children.filter(c => String(c[matchField] ?? '') === parentMatch)
    result.push({ parent, children: matched })
  }
  return result
}

/** 根据刊号列出所有跨模块相关记录 */
export function listCrossModuleEntries(
  sourceKey: string,
  targetKeys: string[],
  matchField: string = '刊号',
): { source: EntryRow; relatives: Record<string, EntryRow[]> }[] {
  const sources = listRows(sourceKey)
  const result: { source: EntryRow; relatives: Record<string, EntryRow[]> }[] = []
  for (const source of sources) {
    const sourceMatch = String(source[matchField] ?? '')
    const relatives: Record<string, EntryRow[]> = {}
    for (const targetKey of targetKeys) {
      const targetRows = listRows(targetKey)
      relatives[targetKey] = targetRows.filter(r => String(r[matchField] ?? '') === sourceMatch)
    }
    result.push({ source, relatives })
  }
  return result
}

/** 查询指定刊号下所有模块的数据汇总 */
export function aggregateByPublishNum(
  publishNum: string,
  matchField: string = '刊号',
): { moduleKey: string; count: number; entries: EntryRow[] }[] {
  const result: { moduleKey: string; count: number; entries: EntryRow[] }[] = []
  for (const meta of MODULE_BY_KEY.values()) {
    const rows = listRows(meta.key).filter(r => String(r[matchField] ?? '') === publishNum)
    if (rows.length > 0) {
      result.push({ moduleKey: meta.key, count: rows.length, entries: rows })
    }
  }
  return result
}

/** 导出跨模块关联数据 */
export function exportCrossModule(
  parentKey: string,
  childKeys: string[],
  matchField: string = '刊号',
): { filename: string; content: string } {
  const header = ['父模块', '父记录编号', '子模块', '子记录编号', '子记录状态']
  const lines = [header.map(csvCell).join(',')]
  const parents = listRows(parentKey)
  for (const parent of parents) {
    const parentMatch = String(parent[matchField] ?? '')
    for (const childKey of childKeys) {
      const children = listRows(childKey).filter(c => String(c[matchField] ?? '') === parentMatch)
      for (const child of children) {
        lines.push([
          parentKey,
          String(parent.id),
          childKey,
          String(child.id),
          String(child.status),
        ].map(csvCell).join(','))
      }
    }
  }
  const content = `\uFEFF${lines.join('\n')}`
  return { filename: `${parentKey}_cross_module.csv`, content }
}

/** 跨模块数据回写检查：确认源模块记录前检查依赖模块状态 */
export function checkCrossModuleHold(
  targetKey: string,
  targetId: number,
): { ok: boolean; message: string } {
  const meta = moduleMeta(targetKey)
  const rows = listRows(targetKey)
  const index = rows.findIndex(row => Number(row.id) === targetId)
  if (index < 0) {
    return { ok: false, message: `没有找到编号为 ${targetId} 的记录` }
  }
  const row = rows[index]
  for (const otherMeta of MODULE_BY_KEY.values()) {
    if (otherMeta.hold && otherMeta.hold.source === targetKey) {
      const otherRows = listRows(otherMeta.key)
      const linkValue = String(row[otherMeta.hold.match_field] ?? '')
      const blocked = otherRows.some(
        r => String(r[otherMeta.hold!.match_field] ?? '') === linkValue && r.status === otherMeta.hold!.source_status
      )
      if (blocked) {
        return { ok: false, message: `存在依赖 ${otherMeta.name} 模块的记录仍处于 ${otherMeta.hold.source_status} 状态` }
      }
    }
  }
  return { ok: true, message: '所有跨模块依赖已满足' }
}

/** 安全过滤：检查 localStorage 中保存的格式合法性 */
export function validateStorageFormat(key: string): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const raw = localStorage.getItem(key)
  if (raw === null) {
    return { ok: true, issues: [] } // 不存在不报错
  }
  // JSON 格式校验
  try {
    JSON.parse(raw)
  } catch (e) {
    issues.push(`键 "${key}" 的数据无法解析为 JSON：${e}`)
    return { ok: false, issues }
  }
  const data = JSON.parse(raw)
  // 如果是数组，校验每个条目
  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      const item = data[i]
      if (typeof item !== 'object' || item === null) {
        issues.push(`键 "${key}" 第 ${i} 条记录不是有效对象`)
        continue
      }
      // 检查是否存在注入风险字段
      if (typeof item['刊号'] === 'string' && /[<>"'{}]/.test(item['刊号'])) {
        issues.push(`键 "${key}" 第 ${i} 条记录的刊号包含特殊字符`)
      }
      if (typeof item['通报标题'] === 'string' && item['通报标题'].length > 500) {
        issues.push(`键 "${key}" 第 ${i} 条记录的通报标题超长`)
      }
      if (typeof item['备注'] === 'string' && /<script/i.test(item['备注'])) {
        issues.push(`键 "${key}" 第 ${i} 条记录的备注疑似包含脚本注入`)
      }
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 安全过滤：公开映射访问审计 */
export function auditAccessMap(): { totalKeys: number; safeKeys: number; riskyKeys: string[] } {
  let totalKeys = 0
  let safeKeys = 0
  const riskyKeys: string[] = []

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key) continue
    totalKeys++

    const raw = localStorage.getItem(key)
    if (raw === null) { safeKeys++; continue }

    // 大小检查
    if (raw.length > 1024 * 1024) {
      riskyKeys.push(`${key} (过大: ${(raw.length / 1024).toFixed(1)}KB)`)
      continue
    }

    // JSON 格式检查
    try {
      JSON.parse(raw)
    } catch {
      riskyKeys.push(`${key} (JSON解析失败)`)
      continue
    }

    safeKeys++
  }

  return { totalKeys, safeKeys, riskyKeys }
}
