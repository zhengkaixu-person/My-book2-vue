<script setup lang="ts">
  import { useAuth } from '../hooks/useAuth';
  import { useAuthMotion } from '../hooks/useAuthMotion';
  import { ArrowRight, Check, CircleAlert, Copy } from 'lucide-vue-next';
  const {
    mode,
    form,
    error,
    busy,
    title,
    subtitle,
    auth,
    code,
    copied,
    fieldErrors,
    touchField,
    submit,
    copyCode,
  } = useAuth();
  useAuthMotion(mode);
</script>
<template>
  <div ref="authLayout" class="auth-layout">
    <aside class="auth-brand">
      <a
        class="brand"
        href="/"
        >▧ <span>纸间 <small>/ PAPERSPACE</small></span></a
      >
      <h1>让想法落在纸间，<br />让知识彼此相连。</h1>
      <p class="brand-description">文字、图片、思维导图。<br />用自己的方式，建立一座知识花园。</p>
      <div class="brand-note">
        <h3>今天，记下一个新想法</h3>
        <p>好的笔记不只保存信息，<br />也让下一次思考有迹可循。</p>
        <span>记录 <ArrowRight :size="14" /> 关联 <ArrowRight :size="14" /> 生长</span>
      </div>
    </aside>
    <main class="auth-main">
      <form
        ref="authForm"
        class="auth-form"
        novalidate
        @submit.prevent="submit"
      >
        <h2>{{ title }}</h2>
        <p class="muted">{{ subtitle }}</p>
        <label v-if="['login', 'register', 'recover'].includes(mode)"
          ><span class="auth-field-label account-label">账号名</span><input
            v-model="form.username"
            name="username"
            aria-label="账号名"
            autocomplete="username"
            placeholder="请输入账号名"
            :aria-invalid="!!fieldErrors.username"
            aria-describedby="username-feedback"
            @blur="touchField('username')"
            required
            maxlength="24"
          /><span
            id="username-feedback"
            class="field-feedback"
            aria-live="polite"
            ><template v-if="fieldErrors.username"
              ><CircleAlert
                :size="13"
                aria-hidden="true"
              />{{ fieldErrors.username }}</template
            ></span
          ></label
        >
        <label v-if="['login', 'register', 'reset'].includes(mode)"
          ><span class="auth-field-label">{{ mode === 'reset' ? '新密码' : '密码' }}</span><input
            v-model="form.password"
            name="password"
            :aria-label="mode === 'reset' ? '新密码' : '密码'"
            type="password"
            :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
            placeholder="请输入密码"
            :aria-invalid="!!fieldErrors.password"
            aria-describedby="password-feedback"
            @blur="touchField('password')"
            required
          /><span
            id="password-feedback"
            class="field-feedback"
            aria-live="polite"
            ><template v-if="fieldErrors.password"
              ><CircleAlert
                :size="13"
                aria-hidden="true"
              />{{ fieldErrors.password }}</template
            ></span
          ></label
        >
        <label v-if="['register', 'reset'].includes(mode)"
          ><span class="auth-field-label">确认密码</span><input
            v-model="form.confirm"
            name="confirm"
            aria-label="确认密码"
            type="password"
            autocomplete="new-password"
            placeholder="再次输入密码"
            :aria-invalid="!!fieldErrors.confirm"
            aria-describedby="confirm-feedback"
            @blur="touchField('confirm')"
            required
          /><span
            id="confirm-feedback"
            class="field-feedback"
            aria-live="polite"
            ><template v-if="fieldErrors.confirm"
              ><CircleAlert
                :size="13"
                aria-hidden="true"
              />{{ fieldErrors.confirm }}</template
            ></span
          ></label
        >
        <label v-if="mode === 'recover'"
          ><span class="auth-field-label">恢复码</span><input
            v-model="form.code"
            name="recovery-code"
            aria-label="恢复码"
            placeholder="输入注册时保存的完整恢复码"
            :aria-invalid="!!fieldErrors.code"
            aria-describedby="recovery-feedback"
            @blur="touchField('code')"
            required
            autocomplete="off"
          /><span
            id="recovery-feedback"
            class="field-feedback"
            aria-live="polite"
            ><template v-if="fieldErrors.code"
              ><CircleAlert
                :size="13"
                aria-hidden="true"
              />{{ fieldErrors.code }}</template
            ></span
          ></label
        >
        <template v-if="['recovery-code', 'reset-success'].includes(mode)">
          <p>账号名：{{ auth.recoveryUsername }}</p>
          <div class="recovery-code">{{ code }}</div>
          <p class="muted">
            恢复码仅在此处展示一次。请妥善保存，不要分享给他人。{{
              mode === 'reset-success' ? '原恢复码已失效。' : '忘记密码时，凭账号名和恢复码重置。'
            }}
          </p>
          <button
            class="btn secondary"
            type="button"
            @click="copyCode"
          >
            <Check
              v-if="copied"
              :size="16"
            /><Copy
              v-else
              :size="16"
            />{{ copied ? '已复制' : '复制恢复码' }}
          </button>
          <label class="checkbox"
            ><input
              v-model="form.saved"
              type="checkbox"
            />我已保存恢复码</label
          >
        </template>
        <small class="muted">刷新后自动恢复登录；登录凭据失效时需要重新登录。</small>
        <p
          v-if="error"
          class="error"
          role="alert"
        >
          {{ error }}
        </p>
        <button
          class="btn primary auth-submit"
          :disabled="busy"
        >
          {{
            busy
              ? '请稍候…'
              : {
                  login: '登录我的空间',
                  register: '创建账号',
                  recover: '验证并继续',
                  reset: '确认重置密码',
                  'recovery-code': '已保存，前往登录',
                  'reset-success': '返回登录',
                }[mode]
          }}
        </button>
        <template v-if="mode === 'login'"
          ><RouterLink
            to="/auth/recover"
            class="text-link"
            >忘记密码？使用恢复码找回</RouterLink
          ><RouterLink
            to="/auth/register"
            class="text-link"
            >还没有账号？ 创建账号</RouterLink
          ><small class="muted">你的笔记仅自己可见</small></template
        >
        <RouterLink
          v-else-if="!['recovery-code', 'reset-success'].includes(mode)"
          to="/auth/login"
          class="text-link"
          >已有账号？ 返回登录</RouterLink
        >
        <small
          v-if="mode === 'register'"
          class="muted"
          >账号名不可重复。注册成功后，请保存恢复码。</small
        >
        <small
          v-if="mode === 'recover'"
          class="muted"
          >恢复码也丢失时，暂不能自助找回密码。</small
        >
      </form>
    </main>
  </div>
</template>
