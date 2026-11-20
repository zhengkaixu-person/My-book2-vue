# 纸间 · 个人笔记网站（前端）
基于 Figma 原型实现的 Vue 3 + TypeScript + Vite 项目。

## 运行
```sh
npm install
npm run dev
```
访问 http://127.0.0.1:8088/ 。同一局域网可通过本机局域网 IP 的 8088 端口访问。首次使用创建账号；首页可添加示例笔记。

## 分层
- `src/views`：页面模板，仅调用 hooks、绑定状态和事件。
- `src/components`：弹窗与思维导图等展示组件。
- `src/hooks`：useAuth、useWorkspace、useNoteEditor、useMarkdownImport、useMindMap 等页面及交互逻辑。
- `src/stores`：Pinia 管理账号、项目、导入草稿、全局提示。
- `src/services`：账号操作、项目列表与正文读取、Markdown 上传及本地预览、临时数据访问。
- `src/stores/memory.ts`：笔记的临时内存数据，不写入浏览器存储。
- `src/services/auth.ts`：对接 User 接口；`http.ts` 统一处理超时、错误和 Bearer Token。
- `src/editor`：富文本编辑器扩展，思维导图作为正文节点存储。
- `src/utils`：时间格式和示例笔记。

## 功能
账号名密码注册与登录、重复账号校验、恢复码找回和轮换；项目创建/重命名/删除/排序；富文本和表格；图片选择/粘贴/调整宽度；嵌入式思维导图；选中文字右键关联项目；Markdown 导入及字段预览；自动保存与失败重试；手机布局。

账号注册、登录、用户查询和恢复码重置已接入真实后端。前端不再生成密码哈希、恢复码或模拟账号。Token 与登录用户信息只保存在 Pinia 内存中，刷新后需要重新登录；账号本身仍在后端数据库中。

## 当前范围
开发时请先手动启动后端 http://localhost:8082，再启动前端。Vite 将 /api/* 代理到后端对应路径，无需修改后端跨域配置。部署时需要配置同样的反向代理，或通过 VITE_API_BASE_URL 指定 API 基址并配置后端跨域。

注册成功后先保存恢复码，再前往登录，不模拟自动登录。登录收到 Token 后使用 POST /users/getUser 获取用户。公开接口不携带旧 Token；恢复码按原样提交，重置接口再次提交恢复码。密码原样发送，注册与重置校验至少8个字符、UTF-8不超过72字节。

当前没有后端退出接口，退出只清除前端会话，不会撤销已签发JWT。不使用 IndexedDB、localStorage 或 sessionStorage。后端已知问题以 ../docs/api/User接口文档.md 为准，此次未修改后端。

项目列表已接入 POST /projects/getList；打开服务端笔记时接入 POST /projects/getProjectById?projectId=...，携带 Bearer Token，兼容 contentJson 为 JSON 字符串的响应。刷新并重新登录后，可恢复服务器上的列表和正文。当前会话内已打开正文会保留本地编辑，避免切换页面时覆盖草稿。新建项目调用 POST /projects/new，项目 ID 由后端返回；上传结果也直接使用后端 ID，前端不再生成项目 UUID。重命名、删除以及编辑后的保存仍是内存操作，不能视为已写回后端。

旧版本在浏览器中创建过的数据库不会被这次代码修改自动删除，但应用不再访问它。需要清理时，可在开发者工具的 Application → IndexedDB 中手动删除 keyval-store。

Markdown 导入新建已接入 POST /markdown/upload，发送原始文件的 multipart 请求，不传 projectId；最大 10MB，最终内容与标题以服务端解析为准。原 MD 与解析正文由后端保存，追加导入暂未开放。本地预览支持表格、YAML title/tags/summary 与 [[项目名]]，服务端是否支持这些结构以实际转换器为准。Mermaid 保留代码，暂不自动转换为导图。

## 验证
```sh
npm run build
npm test
npm run test:e2e
```
常规端到端测试使用本机 Microsoft Edge 和接口桩，不向真实数据库写入账号。显式设置 RUN_LIVE_MARKDOWN=1 时，额外运行真实上传、读取正文和重新登录恢复的联调测试，会创建独立测试账号及一篇笔记。没有安装 Edge 时，可修改 playwright.config.ts 的 channel 并安装 Playwright Chromium。
测试截图在 .artifacts，失败跟踪在 test-results。
