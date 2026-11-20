let sequence = 0
const pagePrefix = Date.now().toString(36)

// 仅用于当前页面的思维导图节点标识，与后端项目 ID 无关。
export function createNodeId(): string {
  return `node-${pagePrefix}-${++sequence}`
}
