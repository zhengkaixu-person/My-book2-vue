import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useAuthStore = defineStore('auth', () => {
  const username = ref(''), pendingRecoveryCode = ref(''), recoveryUsername = ref(''), recoveryProof = ref(''), resetCode = ref('')
  const token = ref(''), userId = ref<number | null>(null)
  function signIn(user: { id: number; username: string }, accessToken: string) { username.value = user.username; userId.value = user.id; token.value = accessToken }
  function signOut() { username.value = ''; token.value = ''; userId.value = null; pendingRecoveryCode.value = ''; recoveryUsername.value = ''; recoveryProof.value = ''; resetCode.value = '' }
  return { token, userId, username, pendingRecoveryCode, recoveryUsername, recoveryProof, resetCode, signIn, signOut }
})
