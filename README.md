# 纸间前端

Vue 3 + TypeScript + Tiptap，采用前后端分离。

## 运行

先启动后端 localhost:8082，再运行 pnpm dev，访问 http://127.0.0.1:8088/ 。Vite 将 /api 请求代理到后端。

## 数据来源

- 注册、登录和用户信息：后端 User 接口。
- 项目列表：POST /projects/getList，data 必须为数组，无记录返回 []，null 显示接口错误。
- 创建：POST /projects/new，项目ID由后端生成，成功后重新获取列表。
- 正文：每次打开调用 POST /projects/getProjectById?projectId=...。
- MD导入：原文件通过 multipart 上传到 /markdown/upload，由后端解析和存储。前端只显示原始文字及上传结果。
- 已移除本地笔记仓库、示例数据、Markdown业务解析、自动暂存与模拟重命名/删除。
- Pinia只承载会话和页面展示状态；编辑器保留当前输入，不生成独立的笔记存储副本。
- 重命名已接入 /projects/rename，确认成功后重新查询列表更新标题；删除入口仍禁用。正文停止修改5秒后调用 /projects/saveDocument 自动保存，也可手动保存。只在后端确认并读取到最新版本后提示成功；失败保留当前输入并支持重试。没有本地笔记存储。

## 当前后端阻塞

列表接口已恢复查询；data 为 null 时前端仍明确提示接口错误。
保存SQL已增加 project_id 条件。本次真实保存返回401，当前磁盘源码仍有表名 projecet_documents 和 update_at / updated_at 不匹配，等待后端保存正确文件并重启。前端页面测试通过不代表真实数据库写入通过。

## 验证

pnpm test / pnpm build / pnpm test:e2e。常规测试使用接口桩，不向真实数据库写入。真实上传测试仅在显式设置 RUN_LIVE_MARKDOWN=1 时执行。

## 登录状态

Token 由 Pinia auth store 统一管理，并仅将 Token 持久化到 localStorage 的 paperspace.access-token。刷新时调用 /users/getUser 验证并恢复用户信息；有效登录访问登录页会跳到首页，刷新文档页保留原路由。退出或401清除持久化Token，不保存密码、恢复码或笔记正文。

## 删除联调

删除入口已接入 POST /projects/delete，请求体为 projectId，携带 Bearer Token。取消不请求，失败保留项目；删除当前文档成功后返回首页并停止其自动保存。

后端去除重复删除正文后，批量操作已完成真实验证：选中两篇笔记删除，未选中笔记保留，刷新后结果一致；正文查询确认已删除。未修改后端代码。

## 侧栏批量管理

点击“我的项目”旁的管理进入多选，支持全选、部分选择及二次确认。批量删除只发送一次 POST /projects/batchDelete，请求体为 {"projectIds":[...]}，不再逐篇调用删除接口。失败后重新读取后端列表确认实际结果，保留仍存在的选中项供重试；未选中的笔记不会删除。是否整体回滚由后端事务决定，前端不假定失败时所有记录均未改变。管理模式中的选择仅为界面状态，不写入本地笔记存储。

设置 RUN_LIVE_BATCH_DELETE=1 可运行独立真实批量验证，创建三篇测试笔记、删除其中两篇并保留对照笔记。常规页面回归使用接口桩，不删除真实笔记。

## 重命名联调

请求体为 projectId 和 newName，携带 Bearer Token。仅依据后端列表更新名称，不修改正文。真实联调已通过：重命名返回200、刷新后名称保留、正文内容与版本号不变。RUN_LIVE_RENAME=1 可单独启用真实重命名测试，会创建独立测试账号和笔记。

批量接口真实联调已通过：一次请求删除两篇勾选笔记，保留第三篇，刷新列表和正文查询结果一致。管理入口已改为独立图标按钮，排序文字单独展示。
