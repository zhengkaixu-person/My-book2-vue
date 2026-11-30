import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { getCurrentUser } from '../services/auth'
const TOKEN_KEY = 'paperspace.access-token'
export const useAuthStore = defineStore('auth', () => {
  const username = ref(''), pendingRecoveryCode = ref(''), recoveryUsername = ref(''), recoveryProof = ref(''), resetCode = ref('')
  let storedToken = ''
  try { storedToken = localStorage.getItem(TOKEN_KEY) || '' } catch { /* 存储不可用时仍允许当前页面登录 */ }
  const token = ref(storedToken), userId = ref<number | null>(null), signingOut = ref(false)
  let restored = false
  watch(token, value => {
    try { if (value) localStorage.setItem(TOKEN_KEY, value); else localStorage.removeItem(TOKEN_KEY) } catch { /* 浏览器可能禁止持久化 */ }
  }, { flush: 'sync' })
  async function restore() {
    if (restored || !token.value || username.value) return
    restored = true
    const accessToken = token.value
    const user = await getCurrentUser(accessToken)
    if (token.value !== accessToken) return
    if (!user || !user.username || user.id == null) { signOut(); throw new Error('登录用户信息无效，请重新登录') }
    signIn(user, accessToken)
  }
  function signIn(user: { id: number; username: string }, accessToken: string) { username.value = user.username; userId.value = user.id; token.value = accessToken }
  function signOut() { username.value = ''; token.value = ''; userId.value = null; pendingRecoveryCode.value = ''; recoveryUsername.value = ''; recoveryProof.value = ''; resetCode.value = '' }
  return { token, userId, username, signingOut, restore, pendingRecoveryCode, recoveryUsername, recoveryProof, resetCode, signIn, signOut }
})
