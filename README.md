# 纸间 · 个人笔记网站（前端）
基于 Figma 原型实现的 Vue 3 + TypeScript + Vite 项目。

## 运行
```sh
npm install
npm run dev
```
访问 http://127.0.0.1:5173/ 。首次使用创建账号；首页可添加示例笔记。

## 分层
- `src/views`：页面模板，仅调用 hooks、绑定状态和事件。
- `src/components`：弹窗与思维导图等展示组件。
- `src/hooks`：useAuth、useWorkspace、useNoteEditor、useMarkdownImport、useMindMap 等页面及交互逻辑。
- `src/stores`：Pinia 管理账号、项目、导入草稿、全局提示。
- `src/services`：账号操作、临时数据访问、Markdown 解析；后续在此接入后端。
- `src/stores/memory.ts`：账号和笔记的临时内存数据，不写入浏览器存储。
- `src/editor`：富文本编辑器扩展，思维导图作为正文节点存储。
- `src/utils`：时间格式和示例笔记。

## 功能
账号名密码注册与登录、重复账号校验、恢复码找回和轮换；项目创建/重命名/删除/排序；富文本和表格；图片选择/粘贴/调整宽度；嵌入式思维导图；选中文字右键关联项目；Markdown 导入及字段预览；自动保存与失败重试；手机布局。

账号、项目和登录状态只保存在 Pinia 内存中。密码与恢复码在临时数据中使用 PBKDF2 加盐派生值，恢复码原文仅在生成后的当前页面展示。已移除保持登录功能。

## 当前范围
这是可操作的前端内存预览版本，尚未连接后端。账号校验和数据隔离用于演示，不能替代服务端鉴权。页面内切换路由可以保留数据，刷新、关闭页面或重新打开网站后，账号、笔记和登录状态都会清空。不使用 IndexedDB、localStorage 或 sessionStorage。多个标签页之间的数据互不共享，持久化与版本冲突校验留待后端实现。

旧版本在浏览器中创建过的数据库不会被这次代码修改自动删除，但应用不再访问它。需要清理时，可在开发者工具的 Application → IndexedDB 中手动删除 keyval-store。

Markdown 支持标准结构、表格、YAML title/tags/summary 与 [[项目名]] 关联。缺失本地图片显示占位；名称重复和缺失的关联提示手动处理。Mermaid 保留代码，暂不自动转换为导图。新项目保留原 MD 文件，追加导入只追加正文。

## 验证
```sh
npm run build
npm test
npm run test:e2e
```
端到端测试使用本机 Microsoft Edge；没有安装时，可修改 playwright.config.ts 的 channel 并安装 Playwright Chromium。
测试截图在 .artifacts，失败跟踪在 test-results。
