export function sampleContent(targetId: string) {
  return { type: 'doc', content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '01  记录，让想法变得清晰' }] },
    { type: 'paragraph', content: [{ type: 'text', text: '一个好的笔记空间，应该让记录自然发生。把文字、图片与思维导图放在一起，再通过项目关联，让分散的知识形成自己的脉络。' }] },
    { type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: '了解数据存储时，可以回顾 ' }, { type: 'text', text: 'MySQL 学习笔记 ↗', marks: [{ type: 'link', attrs: { href: '/workspace/project/' + targetId } }] }, { type: 'text', text: '，把知识连接起来。' }] }] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '02  用思维导图整理结构' }] },
    { type: 'mindMap', attrs: { tree: { id: 'root', text: '我的笔记网站', children: [{ id: 'one', text: '记录内容 · 文字 / 图片', children: [] }, { id: 'two', text: '组织信息 · 项目 / MD 导入', children: [] }, { id: 'three', text: '连接知识 · 文字关联项目', children: [] }] } } },
    { type: 'paragraph', content: [{ type: 'text', text: '提示：选中文字后右键，可关联到其他项目。内容仅在当前页面暂存，刷新后清空。' }] },
  ] }
}
