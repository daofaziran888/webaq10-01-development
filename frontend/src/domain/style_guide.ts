import type { EntryRow } from '@/data/types'

export const MODULE = 'style_guide'
export const ENTITY = '体例规范'
export const NAME = '体例规范'
export const OPERATION_TERM = "定稿体例规范"
export const FIELDS = ["规范条目", "适用范围", "刊号", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["规范条目", "适用范围", "刊号"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"定稿体例规范": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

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

/** 检查体例规范与公式编排的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherPublishNums = new Set(otherModuleRows.map(r => String(r['刊号'] ?? '')))
  for (const row of rows) {
    const publishNum = String(row['刊号'] ?? '')
    if (publishNum && !otherPublishNums.has(publishNum)) {
      issues.push(`体例规范刊号 ${publishNum} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 体例规范业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  const entry = (values['规范条目'] ?? '').trim()
  if (entry && entry.length < 3) {
    issues.push('规范条目不能少于 3 个字符')
  }
  const scope = (values['适用范围'] ?? '').trim()
  const knownScopes = ['全文', '章节', '图表', '公式', '引用', '附录', '摘要']
  if (scope && !knownScopes.includes(scope)) {
    issues.push(`适用范围 "${scope}" 不在已知范围：${knownScopes.join('、')}`)
  }
  return issues
}
