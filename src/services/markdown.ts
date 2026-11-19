import MarkdownIt from 'markdown-it'
import { parse } from 'yaml'
import DOMPurify from 'dompurify'
import type { Project } from '../types'
export interface MarkdownResult { title: string; tags: string[]; summary: string; html: string; warnings: string[]; links: string[]; missingImages: number; body: string }
const md = new MarkdownIt({ html: false, linkify: true, breaks: true })
export function parseMarkdown(raw: string, filename: string, projects: Pick<Project, 'id' | 'title'>[] = []): MarkdownResult {
  const warnings: string[] = [], links: string[] = []
  let body = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'), metadata: Record<string, unknown> = {}
  const front = body.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)
  if (front) {
    try { const parsed: unknown = parse(front[1]!); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) metadata = parsed as Record<string, unknown>; else warnings.push('文件头格式不正确，已保留原文。') }
    catch { warnings.push('YAML 文件头无法识别，已保留在正文中。') }
    if (!warnings.length) body = body.slice(front[0].length)
  }
  const title = typeof metadata.title === 'string' && metadata.title.trim() ? metadata.title.trim() : body.match(/^#\s+(.+)$/m)?.[1]?.trim() || filename.replace(/\.md$/i, '')
  const tags = Array.isArray(metadata.tags) ? metadata.tags.filter((v): v is string => typeof v === 'string') : typeof metadata.tags === 'string' ? metadata.tags.split(/[,，]/).map(t => t.trim()).filter(Boolean) : []
  const summary = typeof metadata.summary === 'string' ? metadata.summary : ''
  const html = DOMPurify.sanitize(md.render(body))
  const document = new DOMParser().parseFromString(html, 'text/html')
  let missingImages = 0
  for (const image of document.querySelectorAll('img')) {
    const src = image.getAttribute('src') || ''
    if (!/^https?:\/\//i.test(src) && !/^data:image\/(png|jpeg|webp);base64,/i.test(src)) {
      missingImages++; const placeholder = document.createElement('p'); placeholder.textContent = '[图片待补充：' + (image.getAttribute('alt') || src) + ']'; image.replaceWith(placeholder)
    }
  }
  if (missingImages) warnings.push(`${missingImages} 张本地图片缺失，导入后保留文字占位，可重新插入图片。`)
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walker.nextNode()) { const n = walker.currentNode as Text; if (!n.parentElement?.closest('pre,code,a')) texts.push(n) }
  for (const text of texts) {
    const value = text.textContent || '', matches = [...value.matchAll(/\[\[([^\]]+)\]\]/g)]
    if (!matches.length) continue
    const fragment = document.createDocumentFragment(); let cursor = 0
    for (const match of matches) {
      fragment.append(value.slice(cursor, match.index)); const name = match[1]!.trim(), candidates = projects.filter(p => p.title === name)
      if (candidates.length === 1) { const a = document.createElement('a'); a.href = '/workspace/project/' + candidates[0]!.id; a.textContent = name; fragment.append(a); links.push(name) }
      else { fragment.append('[待关联：' + name + ']'); warnings.push(candidates.length ? '项目名称重复，需手动关联：' + name : '未找到关联项目：' + name) }
      cursor = match.index! + match[0].length
    }
    fragment.append(value.slice(cursor)); text.replaceWith(fragment)
  }
  for (const code of document.querySelectorAll('pre code.language-mermaid')) {
    warnings.push('Mermaid 图表已保留为代码，可在编辑器中手动添加可编辑思维导图。')
    code.parentElement?.setAttribute('title', 'Mermaid 原始代码')
  }
  return { title, tags, summary, html: DOMPurify.sanitize(document.body.innerHTML), warnings, links, missingImages, body }
}
