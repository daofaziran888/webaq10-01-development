export type SectionRole = '正文' | '附图' | '公式' | '数据附表' | '引文' | '译文' | '正误'
export type Audience = '对外' | '编辑部'
export type Section = { id: string; role: SectionRole; audience: Audience; label: string; body: string }

const allowed = new Set(['P', 'EM', 'STRONG', 'BR'])
const omitContent = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'HEAD'])

function cleanNode(node: Node, parent: Node): void {
  if (node instanceof Text) {
    parent.appendChild(document.createTextNode(node.data))
    return
  }
  if (!(node instanceof HTMLElement) || omitContent.has(node.tagName)) return
  if (allowed.has(node.tagName)) {
    const clean = document.createElement(node.tagName.toLowerCase())
    parent.appendChild(clean)
    for (const child of node.childNodes) cleanNode(child, clean)
  } else {
    for (const child of node.childNodes) cleanNode(child, parent)
  }
}

export function sectionFragment(markup: string): DocumentFragment {
  const input = document.createElement('template')
  input.innerHTML = markup
  const output = document.createDocumentFragment()
  for (const node of input.content.childNodes) cleanNode(node, output)
  return output
}

export function plainSectionText(markup: string): string {
  return sectionFragment(markup).textContent?.trim() ?? ''
}

export function publicationFragment(sections: readonly Section[]): DocumentFragment {
  const result = document.createDocumentFragment()
  for (const item of sections) {
    const section = document.createElement('section')
    section.dataset.section = item.id
    const heading = document.createElement('h3')
    heading.textContent = `${item.role} · ${item.label}`
    section.append(heading, sectionFragment(item.body))
    result.append(section)
  }
  return result
}
