import type { EntryRow } from '@/data/types'

export const MODULE = 'term_dict'
export const ENTITY = '术语对照'
export const NAME = '术语对照'
export const OPERATION_TERM = "定稿术语对照"
export const FIELDS = ["中文术语", "英文术语", "刊号", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["中文术语", "英文术语", "刊号"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"定稿术语对照": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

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

/** 检查术语对照与引用文献的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherPublishNums = new Set(otherModuleRows.map(r => String(r['刊号'] ?? '')))
  for (const row of rows) {
    const publishNum = String(row['刊号'] ?? '')
    if (publishNum && !otherPublishNums.has(publishNum)) {
      issues.push(`术语对照刊号 ${publishNum} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 术语对照业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 中英文术语不能相同
  const cn = (values['中文术语'] ?? '').trim()
  const en = (values['英文术语'] ?? '').trim()
  if (cn && en && cn === en) {
    issues.push('中文术语和英文术语不能完全相同')
  }
  // 英文术语应包含英文字母
  if (en && !/[a-zA-Z]/.test(en)) {
    issues.push(`英文术语 "${en}" 未包含英文字母`)
  }
  // 中文术语应包含中文字符
  if (cn && !/[\u4e00-\u9fff]/.test(cn)) {
    issues.push(`中文术语 "${cn}" 未包含中文字符`)
  }
  // 术语长度限制
  if (cn && cn.length > 60) {
    issues.push('中文术语不能超过 60 个字符')
  }
  if (en && en.length > 120) {
    issues.push('英文术语不能超过 120 个字符')
  }
  return issues
}
