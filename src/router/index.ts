import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
export const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/', redirect: '/workspace' },
  { path: '/auth/:mode(login|register|recover|reset|recovery-code|reset-success)', component: () => import('../views/AuthView.vue'), meta: { public: true } },
  { path: '/workspace', component: () => import('../views/WorkspaceView.vue'), children: [
    { path: '', component: () => import('../views/HomeView.vue') },
    { path: 'project/:id', component: () => import('../views/EditorView.vue') },
    { path: 'import', component: () => import('../views/ImportView.vue') },
  ] }, { path: '/:pathMatch(.*)*', redirect: '/' },
] })
router.beforeEach(to => {
  const auth = useAuthStore()
  if (!to.meta.public && !auth.username) return '/auth/login'
  if (to.path === '/auth/reset' && !auth.recoveryProof) return '/auth/recover'
  if (to.path === '/auth/recovery-code' && !auth.pendingRecoveryCode) return auth.username ? '/workspace' : '/auth/register'
  if (to.path === '/auth/reset-success' && !auth.resetCode) return '/auth/login'
})
