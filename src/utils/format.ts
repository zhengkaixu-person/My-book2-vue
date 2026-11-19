export function formatTime(time: number) {
  const delta = Date.now() - time
  if (delta < 60000) return '刚刚更新'
  const date = new Date(time), today = new Date().toDateString() === date.toDateString()
  return (today ? '今天 ' : date.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }) + ' ') + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}
export const errorMessage = (e: unknown) => e instanceof Error ? e.message : '操作失败，请重试'
