import type { EntryRow } from '@/data/types'

export const MODULE = 'figure'
export const ENTITY = '附图索引'
export const NAME = '附图索引'
export const OPERATION_TERM = "定稿附图索引"
export const FIELDS = ["附图编号", "图题文字", "刊号", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["附图编号", "图题文字", "刊号"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"定稿附图索引": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}

/** 检查附图索引与技术通报的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherPublishNums = new Set(otherModuleRows.map(r => String(r['刊号'] ?? '')))
  for (const row of rows) {
    const publishNum = String(row['刊号'] ?? '')
    if (publishNum && !otherPublishNums.has(publishNum)) {
      issues.push(`附图编号 ${row['附图编号']} 引用的刊号 ${publishNum} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 附图索引业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  const figId = (values['附图编号'] ?? '').trim()
  if (figId && !/^FIG-\d{2,}$/.test(figId)) {
    issues.push(`附图编号 "${figId}" 格式不正确，应为 FIG- 后跟至少两位数字`)
  }
  const caption = (values['图题文字'] ?? '').trim()
  if (caption && caption.length < 4) {
    issues.push('图题文字过于简短，至少需要 4 个字符')
  }
  return issues
}
