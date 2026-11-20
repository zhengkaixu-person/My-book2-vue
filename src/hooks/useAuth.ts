import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { loginAccount, registerAccount, verifyRecovery, resetAccount, usernameExists } from '../services/auth'
import { useAuthValidation } from './useAuthValidation'
export function useAuth() {
  const route = useRoute(), router = useRouter(), auth = useAuthStore(), ui = useUiStore()
  const mode = computed(() => String(route.params.mode)), error = ref(''), busy = ref(false), copied = ref(false)
  const form = reactive({ username: '', password: '', confirm: '', code: '', saved: false })
  const formElement = useTemplateRef<HTMLFormElement>('authForm')
  const { fieldErrors, touchField, validate } = useAuthValidation(mode, form)
  const title = computed(() => ({ login: '欢迎回来', register: '创建你的账号', recover: '找回密码', reset: '重新设置密码', 'recovery-code': '账号创建成功', 'reset-success': '密码已重置' }[mode.value]))
  const subtitle = computed(() => ({ login: '登录后，继续你的记录。', register: '从第一篇笔记开始，建立自己的知识空间。', recover: '输入账号名和注册时保存的恢复码。', reset: '恢复码验证成功，设置新的登录密码。', 'recovery-code': '请保存你的恢复码', 'reset-success': '请保存新恢复码，然后使用新密码登录。' }[mode.value]))
  const code = computed(() => mode.value === 'reset-success' ? auth.resetCode : auth.pendingRecoveryCode)
  watch(mode, () => { error.value = ''; form.password = ''; form.confirm = ''; form.saved = false; copied.value = false })
  async function submit() {
    if (busy.value) return
    error.value = ''
    if (!validate()) {
      await nextTick()
      formElement.value?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
      return
    }
    busy.value = true
    try {
      if (mode.value === 'login') { const session = await loginAccount(form.username, form.password); auth.signIn(session.user, session.token); form.password = ''; await router.push('/workspace') }
      else if (mode.value === 'register') {
        if (form.password !== form.confirm) throw new Error('两次输入的密码不一致')
        if (await usernameExists(form.username)) throw new Error('该账号名已被使用，请更换一个')
        const result = await registerAccount(form.username, form.password)
        auth.pendingRecoveryCode = result.recoveryCode; auth.recoveryUsername = result.username; await router.push('/auth/recovery-code')
      } else if (mode.value === 'recover') { auth.recoveryUsername = await verifyRecovery(form.username, form.code); auth.recoveryProof = form.code; await router.push('/auth/reset') }
      else if (mode.value === 'reset') {
        if (!form.password) throw new Error('请输入新密码')
        if (form.password !== form.confirm) throw new Error('两次输入的密码不一致')
        const result = await resetAccount(auth.recoveryUsername, auth.recoveryProof, form.password); auth.resetCode = result.recoveryCode; auth.recoveryUsername = result.username; auth.recoveryProof = ''; await router.push('/auth/reset-success')
      } else {
        if (!form.saved) throw new Error('请先保存恢复码并勾选确认')
        form.username = auth.recoveryUsername
        auth.pendingRecoveryCode = ''; auth.resetCode = ''; await router.push('/auth/login')
      }
    } catch (e) { error.value = e instanceof Error ? e.message : '操作失败，请重试' } finally { busy.value = false }
  }
  async function copyCode() { try { await navigator.clipboard.writeText(code.value); copied.value = true; ui.notify('恢复码已复制') } catch { error.value = '复制失败，请手动选择并保存恢复码' } }
  return { mode, form, error, busy, title, subtitle, auth, code, copied, fieldErrors, touchField, submit, copyCode }
}
