import { computed, reactive, ref, watch } from 'vue'
import type { ComputedRef } from 'vue'

type Field = 'username' | 'password' | 'confirm' | 'code'
type AuthForm = Record<Field, string>

export function useAuthValidation(mode: ComputedRef<string>, form: AuthForm) {
  const submitted = ref(false)
  const touched = reactive<Record<Field, boolean>>({ username: false, password: false, confirm: false, code: false })
  const messages = computed<Record<Field, string>>(() => {
    const result: Record<Field, string> = { username: '', password: '', confirm: '', code: '' }
    if (['login', 'register', 'recover'].includes(mode.value)) {
      if (!form.username.trim()) result.username = '请填写账号名'
      else if (mode.value === 'register' && form.username.trim().length > 24) {
        result.username = '账号名不能超过 24 个字符'
      }
    }
    if (['login', 'register', 'reset'].includes(mode.value) && !form.password) {
      result.password = mode.value === 'reset' ? '请设置新的密码' : '请填写密码'
    }
    if (['register', 'reset'].includes(mode.value)) {
      if (form.password && (form.password.length < 8 || new TextEncoder().encode(form.password).length > 72)) result.password = '密码至少 8 个字符，且不能超过 72 字节'
      if (!form.confirm) result.confirm = '请再次输入密码'
      else if (form.confirm !== form.password) result.confirm = '两次密码不一致，请检查后重试'
    }
    if (mode.value === 'recover' && !form.code.trim()) result.code = '请填写注册时保存的恢复码'
    return result
  })
  const fieldErrors = computed(() => Object.fromEntries(
    Object.entries(messages.value).map(([field, message]) => [field, submitted.value || touched[field as Field] ? message : '']),
  ) as Record<Field, string>)

  function touchField(field: Field) { touched[field] = true }
  function validate() { submitted.value = true; return Object.values(messages.value).every(message => !message) }

  watch(mode, () => {
    submitted.value = false
    for (const field of Object.keys(touched) as Field[]) touched[field] = false
  })
  return { fieldErrors, touchField, validate }
}
