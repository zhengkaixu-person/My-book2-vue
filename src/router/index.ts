import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useProjectsStore } from '../stores/projects'
import { useUiStore } from '../stores/ui'
import { errorMessage } from '../utils/format'
export const router = createRouter({ history: createWebHistory(), routes: [
  { path: '/', redirect: '/workspace' },
  { path: '/auth/:mode(login|register|recover|reset|recovery-code|reset-success)', component: () => import('../views/AuthView.vue'), meta: { public: true } },
  { path: '/workspace', component: () => import('../views/WorkspaceView.vue'), children: [
    { path: '', component: () => import('../views/HomeView.vue') },
    { path: 'project/:id', component: () => import('../views/EditorView.vue') },
    { path: 'import', component: () => import('../views/ImportView.vue') },
  ] }, { path: '/:pathMatch(.*)*', redirect: '/' },
] })
router.beforeEach(async to => {
  const auth = useAuthStore()
  try { await auth.restore() }
  catch (error) { useUiStore().notify(errorMessage(error)) }
  if (to.path === '/auth/login' && auth.token && auth.username && !auth.signingOut) return '/workspace'
  if (!to.meta.public && (!auth.token || !auth.username)) return '/auth/login'
  if (to.path === '/auth/reset' && !auth.recoveryProof) return '/auth/recover'
  if (to.path === '/auth/recovery-code' && !auth.pendingRecoveryCode) return auth.username ? '/workspace' : '/auth/register'
  if (to.path === '/auth/reset-success' && !auth.resetCode) return '/auth/login'
})
router.beforeResolve(async to => {
  if (to.meta.public) return
  try {
    const projects = useProjectsStore()
    await projects.load()
    if (to.params.id) await projects.open(String(to.params.id))
  } catch (error) {
    useUiStore().notify(errorMessage(error))
    if (!useAuthStore().token) return '/auth/login'
    if (to.params.id) return '/workspace'
  }
})
