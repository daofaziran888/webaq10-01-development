import type { EntryRow } from '@/data/types'

export const MODULE = 'bulletin'
export const ENTITY = '技术通报'
export const NAME = '技术通报'
export const OPERATION_TERM = "定稿"
export const FIELDS = ["通报标题", "技术领域", "刊号", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["通报标题", "技术领域", "刊号"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"定稿": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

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

/** 检查技术通报与通报范围的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherPublishNums = new Set(otherModuleRows.map(r => String(r['刊号'] ?? '')))
  for (const row of rows) {
    const publishNum = String(row['刊号'] ?? '')
    if (publishNum && !otherPublishNums.has(publishNum)) {
      issues.push(`技术通报刊号 ${publishNum} 在关联模块中不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 技术通报业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  // 刊号格式：必须以 TN- 开头后跟年份和序列号
  const publishNum = (values['刊号'] ?? '').trim()
  if (publishNum && !/^TN-\d{4}-\d{3,}$/.test(publishNum)) {
    issues.push(`刊号 "${publishNum}" 格式不正确，应为 TN-年份-序号`)
  }
  // 技术领域必须为已知领域
  const knownFields = ['网络安全', '系统漏洞', '加密算法', '协议分析', '逆向工程', '威胁情报', '访问控制', '审计追踪', '数据保护', '身份认证']
  const field = (values['技术领域'] ?? '').trim()
  if (field && !knownFields.includes(field)) {
    issues.push(`技术领域 "${field}" 不在已知范围：${knownFields.join('、')}`)
  }
  // 通报标题长度限制
  const title = (values['通报标题'] ?? '').trim()
  if (title && title.length < 6) {
    issues.push('通报标题过于简短，至少需要 6 个字符')
  }
  if (title && title.length > 200) {
    issues.push('通报标题超出 200 字符限制')
  }
  // 同一刊号不能重复
  if (publishNum && allRows[MODULE]) {
    const duplicates = allRows[MODULE].filter(r => String(r['刊号'] ?? '') === publishNum)
    if (duplicates.length >= 1) {
      issues.push(`刊号 ${publishNum} 已存在技术通报，不能重复创建`)
    }
  }
  return issues
}
