import type { EntryRow } from '@/data/types'

export const MODULE = 'scope'
export const ENTITY = '通报范围'
export const NAME = '通报范围'
export const OPERATION_TERM = "划定范围"
export const FIELDS = ["分发对象", "保密等级", "刊号", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["分发对象", "保密等级", "刊号"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"划定范围": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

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

/** 检查通报范围与技术通报的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherPublishNums = new Set(otherModuleRows.map(r => String(r['刊号'] ?? '')))
  for (const row of rows) {
    const publishNum = String(row['刊号'] ?? '')
    if (publishNum && !otherPublishNums.has(publishNum)) {
      issues.push(`通报范围刊号 ${publishNum} 引用的技术通报不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 通报范围业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  const knownLevels = ['公开', '内部', '秘密', '机密', '绝密']
  const level = (values['保密等级'] ?? '').trim()
  if (level && !knownLevels.includes(level)) {
    issues.push(`保密等级 "${level}" 不在已知范围：${knownLevels.join('、')}`)
  }
  const targets = (values['分发对象'] ?? '').trim()
  if (targets && targets.length < 2) {
    issues.push('分发对象描述不能少于 2 个字符')
  }
  if (level === '绝密' && targets && targets.includes('公开')) {
    issues.push('绝密级别通报不能包含公开分发对象')
  }
  return issues
}
