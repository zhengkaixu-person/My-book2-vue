import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '../../src/services/markdown'
describe('Markdown 导入', () => {
  it('提取 YAML 字段、正文结构与可编辑表格', () => {
    const result = parseMarkdown('---\ntitle: 索引\ntags: [数据库, 学习]\nsummary: 简介\n---\n# 正文\n\n| 字段 | 值 |\n|---|---|\n| id | 1 |', 'file.md')
    expect(result.title).toBe('索引'); expect(result.tags).toEqual(['数据库', '学习']); expect(result.summary).toBe('简介'); expect(result.html).toContain('<table>')
  })
  it('回退到一级标题或文件名，损坏的 YAML 保留正文', () => {
    expect(parseMarkdown('# 一级标题\n正文', 'file.md').title).toBe('一级标题')
    expect(parseMarkdown('只有正文', 'file.md').title).toBe('file')
    const broken = parseMarkdown('---\ntitle: [坏数据\n---\n正文', 'broken.md')
    expect(broken.warnings).toHaveLength(1); expect(broken.html).toContain('坏数据')
  })
  it('本地图片保留占位，关联仅匹配唯一项目，代码不被误关联', () => {
    const result = parseMarkdown('![说明](./image.png)\n\n[[唯一]] [[重名]] [[缺失]]\n\n`[[唯一]]`', 'test.md', [{ id: 'one', title: '唯一' }, { id: 'a', title: '重名' }, { id: 'b', title: '重名' }])
    expect(result.missingImages).toBe(1); expect(result.html).toContain('图片待补充')
    expect(result.links).toEqual(['唯一']); expect(result.html).toContain('/workspace/project/one')
    expect(result.warnings.join()).toContain('项目名称重复'); expect(result.warnings.join()).toContain('未找到')
    expect(result.html).toContain('<code>[[唯一]]</code>')
  })
  it('不执行导入文件中的 HTML 或危险链接', () => {
    const result = parseMarkdown('<script>alert(1)</script>\n\n[危险](javascript:alert(1))\n\n<img src=x onerror=alert(1)>', 'unsafe.md')
    expect(result.html).not.toContain('<script>'); expect(result.html).not.toContain('href="javascript:')
    expect(result.html).not.toContain('<img')
  })
})
