import type { EntryRow } from '@/data/types'

export const MODULE = 'publish_log'
export const ENTITY = '发布日志'
export const NAME = '发布日志'
export const OPERATION_TERM = "定稿发布日志"
export const FIELDS = ["发布渠道", "发布日期", "刊号", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["发布渠道", "发布日期", "刊号"]
export const STATUS_ORDER = ["拟稿", "待审读", "已核准", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"定稿发布日志": "已核准", "送交审读": "待审读", "申请撤回": "已撤回"}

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

/** 检查发布日志与技术通报的跨模块引用完整性 */
export function crossReference(rows: EntryRow[], otherModuleRows: EntryRow[]): { ok: boolean; issues: string[] } {
  const issues: string[] = []
  const otherPublishNums = new Set(otherModuleRows.map(r => String(r['刊号'] ?? '')))
  for (const row of rows) {
    const publishNum = String(row['刊号'] ?? '')
    if (publishNum && !otherPublishNums.has(publishNum)) {
      issues.push(`发布日志刊号 ${publishNum} 引用的技术通报不存在`)
    }
  }
  return { ok: issues.length === 0, issues }
}

/** 发布日志业务规则校验 */
export function validateBusiness(values: Record<string, string>, allRows: Record<string, EntryRow[]>): string[] {
  const issues: string[] = []
  const missing = validate(values)
  if (missing.length) issues.push(...missing.map(f => `缺少必填字段：${f}`))
  const knownChannels = ['内部公告板', '邮件分发', '安全通报平台', '即时通讯群组', 'VPN 内网', '纸质加密件']
  const channel = (values['发布渠道'] ?? '').trim()
  if (channel && !knownChannels.includes(channel)) {
    issues.push(`发布渠道 "${channel}" 不在已知渠道：${knownChannels.join('、')}`)
  }
  const pubDate = (values['发布日期'] ?? '').trim()
  if (pubDate && !/^\d{4}-\d{2}-\d{2}$/.test(pubDate)) {
    issues.push(`发布日期 "${pubDate}" 格式不正确，应为 YYYY-MM-DD`)
  }
  return issues
}
