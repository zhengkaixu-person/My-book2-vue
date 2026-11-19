import { defineStore } from 'pinia'
import { ref } from 'vue'
export const useAuthStore = defineStore('auth', () => {
  const username = ref(''), pendingRecoveryCode = ref(''), recoveryUsername = ref(''), recoveryProof = ref(''), resetCode = ref('')
  function signIn(name: string) { username.value = name }
  function signOut() { username.value = ''; pendingRecoveryCode.value = ''; recoveryUsername.value = ''; recoveryProof.value = ''; resetCode.value = '' }
  return { username, pendingRecoveryCode, recoveryUsername, recoveryProof, resetCode, signIn, signOut }
})
