
import { renderBulletin } from './bulletin.js';

/* ---------- 注入检测模式 ---------- */
const INJECTION_PATTERNS = [
  { name: 'script标签注入', pattern: /<script\b/i, severity: 'critical' },
  { name: 'on事件处理器', pattern: /\bon\w+\s*=/i, severity: 'critical' },
  { name: 'javascript协议', pattern: /javascript\s*:/i, severity: 'critical' },
  { name: 'HTML标签注入', pattern: /<\s*(iframe|object|embed|link|meta)\b/i, severity: 'high' },
  { name: 'CSS表达式注入', pattern: /expression\s*\(/i, severity: 'high' },
  { name: 'eval调用', pattern: /\beval\s*\(/i, severity: 'medium' },
];

/* ---------- bulletin 编辑保留 ---------- */
const draft = document.querySelector('#draft');
const article = document.querySelector('#published');
if (draft && article) {
  draft.value = localStorage.getItem('field-bulletin') ?? '<p>编辑部值班通告</p>';
  renderBulletin(article, draft.value);
  document.querySelector('#save').addEventListener('click', () => {
    localStorage.setItem('field-bulletin', draft.value);
    renderBulletin(article, draft.value);
  });
}

/* ---------- 安全扫描 ---------- */

function getNestedValue(obj, path) {
  try {
    return path.reduce((acc, key) => (acc && typeof acc === 'object' ? acc[key] : undefined), obj);
  } catch { return undefined; }
}

function findInjectionsInValue(key, value, prefix) {
  const results = [];
  if (typeof value === 'string') {
    for (const injection of INJECTION_PATTERNS) {
      if (injection.pattern.test(value)) {
        results.push({
          key,
          type: injection.name,
          severity: injection.severity,
          path: prefix,
          excerpt: value.substring(0, 100),
        });
      }
    }
  } else if (typeof value === 'object' && value !== null) {
    for (const [subKey, subValue] of Object.entries(value)) {
      results.push(...findInjectionsInValue(key, subValue, `${prefix}.${subKey}`));
    }
  }
  return results;
}

export function scanStorageKey(key) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { key, jsonValid: false, error: '键不存在', injections: [] };
    let parsed;
    try { parsed = JSON.parse(raw); } catch {
      return { key, jsonValid: false, error: 'JSON格式损坏', rawSnippet: raw.substring(0, 50), injections: [] };
    }
    const injections = findInjectionsInValue(key, parsed, key);
    return { key, jsonValid: true, injections, parsedType: typeof parsed };
  } catch (e) {
    return { key, jsonValid: false, error: `读取异常: ${e.message}`, injections: [] };
  }
}

export function scanAllStorage() {
  const results = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key) results.push(scanStorageKey(key));
  }
  return results;
}

export function auditAccessMap() {
  const KNOWN_PREFIXES = ['techbulletin-desk:', 'field-bulletin', 'security_scan_history'];
  const MAX_SIZE = 100 * 1024;
  const result = { totalKeys: localStorage.length, safeKeys: 0, riskyKeys: 0, unknownPrefixKeys: [], largeKeys: [], byPrefix: {} };
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const value = localStorage.getItem(key) ?? '';
    const sizeBytes = new Blob([value]).size;
    const known = KNOWN_PREFIXES.some(p => key.startsWith(p));
    if (!known) { result.unknownPrefixKeys.push(key); result.riskyKeys++; }
    else result.safeKeys++;
    if (sizeBytes > MAX_SIZE) result.largeKeys.push({ key, sizeBytes });
    const prefix = known ? (KNOWN_PREFIXES.find(p => key.startsWith(p)) || 'other') : 'unknown';
    result.byPrefix[prefix] = (result.byPrefix[prefix] ?? 0) + 1;
  }
  return result;
}

/* ---------- 扫描历史 ---------- */
function loadScanHistory() {
  try {
    return JSON.parse(localStorage.getItem('security_scan_history') ?? '[]');
  } catch { return []; }
}

function saveScanToHistory(scanData) {
  const history = loadScanHistory();
  history.push({ time: new Date().toISOString(), ...scanData });
  if (history.length > 20) history.shift();
  localStorage.setItem('security_scan_history', JSON.stringify(history));
}

/* ---------- 看板渲染 ---------- */

function renderSummaryCards(scanResults, audit) {
  const totalKeys = audit.totalKeys;
  const jsonInvalid = scanResults.filter(r => !r.jsonValid).length;
  const totalInjections = scanResults.reduce((sum, r) => sum + r.injections.length, 0);
  const criticalCount = scanResults.reduce((sum, r) => sum + r.injections.filter(i => i.severity === 'critical').length, 0);
  const highCount = scanResults.reduce((sum, r) => sum + r.injections.filter(i => i.severity === 'high').length, 0);
  const mediumCount = scanResults.reduce((sum, r) => sum + r.injections.filter(i => i.severity === 'medium').length, 0);
  const complianceRate = totalKeys > 0 ? ((totalKeys - jsonInvalid - totalInjections) / totalKeys * 100).toFixed(1) : '100.0';

  const cards = [
    { label: '存储键总数', value: totalKeys, cls: 'ok' },
    { label: 'JSON损坏', value: jsonInvalid, cls: jsonInvalid > 0 ? 'critical' : 'ok' },
    { label: '注入风险数', value: totalInjections, cls: totalInjections > 0 ? 'critical' : 'ok' },
    { label: '严重(Critical)', value: criticalCount, cls: 'critical' },
    { label: '高危(High)', value: highCount, cls: 'high' },
    { label: '中危(Medium)', value: mediumCount, cls: 'medium' },
    { label: '格式合规率', value: complianceRate + '%', cls: parseFloat(complianceRate) >= 95 ? 'ok' : 'high' },
    { label: '风险键', value: audit.riskyKeys, cls: audit.riskyKeys > 0 ? 'critical' : 'ok' },
  ];

  const container = document.querySelector('#summaryCards');
  if (!container) return;
  container.innerHTML = cards.map(c =>
    `<div class="card"><h3>${c.label}</h3><div class="value ${c.cls}">${c.value}</div></div>`
  ).join('');
}

function renderJSONResults(scanResults) {
  const container = document.querySelector('#jsonResults');
  if (!container) return;
  const invalid = scanResults.filter(r => !r.jsonValid);
  if (invalid.length === 0) {
    container.innerHTML = '<p style="color:#27ae60">所有 localStorage 键 JSON 格式合法。</p>';
    return;
  }
  container.innerHTML = `
    <p style="color:#e74c3c;margin-bottom:12px">发现 ${invalid.length} 个 JSON 格式损坏的键：</p>
    <table><thead><tr><th>键名</th><th>错误</th><th>内容截取</th></tr></thead>
    <tbody>${invalid.map(r =>
      `<tr><td>${escapeHTML(r.key)}</td><td style="color:#e74c3c">${escapeHTML(r.error)}</td><td>${escapeHTML(r.rawSnippet ?? '')}</td></tr>`
    ).join('')}</tbody></table>
  `;
}

let currentSeverity = 'all';
let xssSearchTerm = '';

function renderXSSTable(allInjections) {
  const tbody = document.querySelector('#xssTable tbody');
  if (!tbody) return;
  let filtered = allInjections;
  if (currentSeverity !== 'all') filtered = filtered.filter(i => i.severity === currentSeverity);
  if (xssSearchTerm) {
    const term = xssSearchTerm.toLowerCase();
    filtered = filtered.filter(i => i.key.toLowerCase().includes(term) || i.type.toLowerCase().includes(term) || i.path.toLowerCase().includes(term));
  }
  filtered.sort((a, b) => {
    const order = { critical: 0, high: 1, medium: 2, low: 3 };
    return (order[a.severity] ?? 4) - (order[b.severity] ?? 4);
  });
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="color:#27ae60;text-align:center">无匹配的注入风险。</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(i =>
    `<tr class="issue-row"><td>${escapeHTML(i.key)}</td><td>${escapeHTML(i.type)}</td><td><span class="severity-${i.severity}">${i.severity}</span></td><td>${escapeHTML(i.path)}</td></tr>
     <tr class="detail-row"><td colspan="4"><code>${escapeHTML(i.excerpt)}</code></td></tr>`
  ).join('');
}

function renderAuditResults(audit) {
  const container = document.querySelector('#auditResults');
  if (!container) return;
  const parts = [];
  const total = audit.totalKeys || 0;
  parts.push(`<p>总计 <strong>${total}</strong> 个键，安全 <strong>${audit.safeKeys ?? 0}</strong>，风险 <strong>${audit.riskyKeys ?? 0}</strong></p>`);

  if ((audit.largeKeys ?? []).length > 0) {
    parts.push(`<div style="margin-top:12px"><strong>大型键告警（>100KB）：</strong></div>`);
    parts.push(audit.largeKeys.map(lk =>
      `<div class="large-key-warn">键 <strong>${escapeHTML(lk.key)}</strong> 大小 ${(lk.sizeBytes / 1024).toFixed(1)} KB &mdash; 建议清理</div>`
    ).join(''));
  }

  if ((audit.unknownPrefixKeys ?? []).length > 0) {
    parts.push(`<div style="margin-top:12px"><strong style="color:#e74c3c">未知前缀键 (${audit.unknownPrefixKeys.length})：</strong></div>`);
    parts.push(`<p style="word-break:break-all;font-size:12px">${audit.unknownPrefixKeys.map(escapeHTML).join(', ')}</p>`);
  }

  const bp = audit.byPrefix || {};
  const bpKeys = Object.keys(bp);
  if (bpKeys.length > 0) {
    parts.push('<div style="margin-top:12px"><strong>前缀分布：</strong></div>');
    parts.push('<table><thead><tr><th>前缀</th><th>数量</th></tr></thead><tbody>');
    parts.push(bpKeys.map(p => `<tr><td>${escapeHTML(p)}</td><td>${bp[p]}</td></tr>`).join(''));
    parts.push('</tbody></table>');

    const maxCount = Math.max(...bpKeys.map(p => bp[p]), 1);
    parts.push('<div class="module-chart">');
    parts.push(bpKeys.map(p => {
      const h = Math.max((bp[p] / maxCount) * 120, 4);
      const isRisky = p === 'unknown';
      return `<div class="module-bar" style="height:${h}px"><div class="bar${isRisky ? ' risky' : ''}" style="height:${h}px"></div><div class="label">${escapeHTML(p)}</div></div>`;
    }).join(''));
    parts.push('</div>');
  }

  container.innerHTML = parts.join('');
}

function renderComplianceResults(scanResults) {
  const container = document.querySelector('#complianceResults');
  if (!container) return;
  const total = scanResults.length;
  const jsonValid = scanResults.filter(r => r.jsonValid).length;
  const noInjection = scanResults.filter(r => r.jsonValid && r.injections.length === 0).length;
  const rate = total > 0 ? (noInjection / total * 100).toFixed(1) : '0.0';
  container.innerHTML = `
    <p>格式合规率：<strong style="font-size:24px;color:${parseFloat(rate) >= 95 ? '#27ae60' : '#e74c3c'}">${rate}%</strong></p>
    <p style="margin-top:8px;color:#666">JSON 合法: ${jsonValid}/${total} | 无注入: ${noInjection}/${total}</p>
  `;
}

function renderHistory() {
  const container = document.querySelector('#historyResults');
  if (!container) return;
  const history = loadScanHistory();
  if (history.length === 0) {
    container.innerHTML = '<p style="color:#888">暂无扫描历史。</p>';
    return;
  }
  container.innerHTML = history.slice().reverse().map((h, i) => {
    const time = new Date(h.time).toLocaleString('zh-CN');
    const injections = h.totalInjections ?? 0;
    return `<div class="history-item">
      <span class="time">${time}</span> |
      键数: ${h.totalKeys ?? '?'} |
      注入: <span class="${injections > 0 ? 'severity-critical' : 'ok'}">${injections}</span> |
      损坏: ${h.jsonInvalid ?? 0}
    </div>`;
  }).join('');
}

function renderRiskSummary(allInjections) {
  const container = document.querySelector('#riskResults');
  if (!container) return;
  const groups = { critical: [], high: [], medium: [], low: [] };
  for (const i of allInjections) {
    if (groups[i.severity]) groups[i.severity].push(i);
  }
  const parts = [];
  for (const [level, items] of Object.entries(groups)) {
    if (items.length === 0) {
      parts.push(`<p><span class="severity-${level}">${level.toUpperCase()}</span>: 0 项</p>`);
    } else {
      parts.push(`<p style="margin-top:8px"><span class="severity-${level}">${level.toUpperCase()}</span>: ${items.length} 项</p>`);
      parts.push('<table><thead><tr><th>键名</th><th>类型</th><th>路径</th></tr></thead><tbody>');
      parts.push(items.slice(0, 5).map(i =>
        `<tr><td>${escapeHTML(i.key)}</td><td>${escapeHTML(i.type)}</td><td><code>${escapeHTML(i.path)}</code></td></tr>`
      ).join(''));
      if (items.length > 5) parts.push(`<tr><td colspan="3" style="color:#888">...还有 ${items.length - 5} 项</td></tr>`);
      parts.push('</tbody></table>');
    }
  }
  container.innerHTML = parts.join('');
}

function escapeHTML(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* ---------- 主扫描流程 ---------- */
function runFullScan() {
  const scanResults = scanAllStorage();
  const audit = auditAccessMap();
  const allInjections = scanResults.filter(r => r.jsonValid).flatMap(r => r.injections);

  renderSummaryCards(scanResults, audit);
  renderJSONResults(scanResults);
  renderXSSTable(allInjections);
  renderAuditResults(audit);
  renderComplianceResults(scanResults);
  renderRiskSummary(allInjections);
  renderHistory();

  saveScanToHistory({
    totalKeys: audit.totalKeys,
    jsonInvalid: scanResults.filter(r => !r.jsonValid).length,
    totalInjections: allInjections.length,
    criticalCount: allInjections.filter(i => i.severity === 'critical').length,
    highCount: allInjections.filter(i => i.severity === 'high').length,
    riskyKeys: audit.riskyKeys,
  });

  return { scanResults, audit, allInjections };
}

/* ---------- 事件绑定 ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const result = runFullScan();

  document.querySelector('#runScan')?.addEventListener('click', () => runFullScan());

  document.querySelector('#exportReport')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({
      scanResults: result.scanResults,
      audit: result.audit,
      generatedAt: new Date().toISOString(),
    }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'security_report.json';
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  });

  document.querySelector('#exportAudit')?.addEventListener('click', () => {
    const lines = ['键名,JSON合法,注入数,严重,高危,中危'];
    for (const r of result.scanResults) {
      const crit = r.injections.filter(i => i.severity === 'critical').length;
      const high = r.injections.filter(i => i.severity === 'high').length;
      const med = r.injections.filter(i => i.severity === 'medium').length;
      lines.push(`${r.key},${r.jsonValid},${r.injections.length},${crit},${high},${med}`);
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'audit_export.csv';
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  });

  document.querySelectorAll('#xssPanel .filter-bar button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#xssPanel .filter-bar button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSeverity = btn.dataset.severity;
      renderXSSTable(result.allInjections);
    });
  });

  document.querySelector('#xssSearch')?.addEventListener('input', (e) => {
    xssSearchTerm = e.target.value;
    renderXSSTable(result.allInjections);
  });
});