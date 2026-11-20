<script setup lang="ts">
import { Plus, Upload, MoreHorizontal, LogOut, Menu, Pencil, Trash2 } from 'lucide-vue-next'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatTime } from '../utils/format'
import BaseModal from '../components/BaseModal.vue'
const { auth, projects, active, selected, menu, error, busy, mobileOpen, dialog, openProject, openDialog, closeDialog, confirmDialog, logout } = useWorkspace()
</script>
<template>
  <div class="workspace" @click="menu = ''">
    <div v-if="mobileOpen" class="sidebar-scrim" @click="mobileOpen = false"></div>
    <aside class="sidebar" :class="{ open: mobileOpen }">
      <RouterLink class="brand" to="/workspace">▧ <span>纸间</span></RouterLink><p class="sidebar-tagline muted">把零散的想法，连成知识。</p>
      <button class="btn primary sidebar-action" @click="openDialog('create')"><Plus :size="16"/>新建项目</button>
      <RouterLink class="btn dark sidebar-action" to="/workspace/import" @click="mobileOpen = false"><Upload :size="15"/>导入 Markdown</RouterLink>
      <div class="sidebar-list-title"><span>我的项目 {{ String(projects.items.length).padStart(2, '0') }}</span><span>最近更新 ↓</span></div>
      <nav class="project-list" aria-label="项目列表">
        <p v-if="projects.loading" class="muted small">正在加载项目…</p>
        <p v-else-if="!projects.items.length" class="muted small empty-sidebar">还没有项目<br>从第一篇笔记开始吧。</p>
        <div v-for="p in projects.sorted" :key="p.id" class="project-row" :class="{ active: active?.id === p.id, selected: selected === p.id }" @click="selected = p.id" @dblclick="openProject(p.id)" @keydown.enter="openProject(p.id)" tabindex="0" :aria-label="p.title">
          <div class="project-info"><strong>{{ p.title }}</strong><small>{{ formatTime(p.updatedAt) }}</small></div>
          <button class="icon-button project-more" :aria-label="'管理 ' + p.title" @click.stop="menu = menu === p.id ? '' : p.id"><MoreHorizontal :size="17"/></button>
          <div v-if="menu === p.id" class="dropdown" @click.stop><button @click="openProject(p.id)">打开项目</button><button @click="openDialog('rename', p.id)"><Pencil :size="14"/>重命名</button><button class="danger-text" @click="openDialog('delete', p.id)"><Trash2 :size="14"/>删除项目</button></div>
        </div>
      </nav>
      <small class="muted sidebar-hint">双击项目，打开笔记</small>
      <footer class="sidebar-footer"><span class="avatar">{{ auth.username.slice(0, 1).toUpperCase() }}</span><span>{{ auth.username }}</span><button class="icon-button" aria-label="退出登录" title="退出登录" @click="logout"><LogOut :size="16"/></button></footer>
    </aside>
    <main class="workspace-main">
      <header class="workspace-header"><button class="icon-button mobile-menu" aria-label="展开项目列表" @click="mobileOpen = true"><Menu :size="20"/></button><RouterLink to="/workspace">我的空间</RouterLink><span>/</span><span>{{ active?.title || ($route.path.endsWith('/import') ? '导入 Markdown' : '首页') }}</span><span class="header-status" :class="{ 'danger-text': projects.status === 'error' }">{{ active ? ({ saved: '✓ 已暂存', saving: '正在暂存…', error: '暂存失败 · 请重试' }[projects.status]) : '每一次记录，都值得留下' }}</span></header>
      <p class="memory-notice">账号与已导入笔记保存在服务器；其他笔记操作与后续编辑暂存于当前页面。刷新后需重新登录。</p>
      <p v-if="error && !dialog.mode" class="error content">{{ error }}</p>
      <RouterView v-slot="{ Component }"><component :is="Component" :key="$route.fullPath" /></RouterView>
    </main>
    <BaseModal v-if="dialog.mode" :title="dialog.mode === 'create' ? '新建项目' : dialog.mode === 'rename' ? '重命名项目' : '删除这个项目？'" @close="closeDialog">
      <form class="stack" @submit.prevent="confirmDialog">
        <template v-if="dialog.mode !== 'delete'"><p class="muted">用一个清晰的名字，{{ dialog.mode === 'create' ? '开始新的记录。' : '整理你的记录。' }}</p><label>项目名称<input v-model="dialog.name" maxlength="80" placeholder="输入项目名称" required></label></template>
        <template v-else><p>即将删除「{{ dialog.name }}」及其中的全部内容。</p><p class="muted">删除后不可恢复。其他笔记中的关联文字将保留，并提示目标项目已删除。</p></template>
        <p v-if="error" class="error" role="alert">{{ error }}</p><div class="modal-actions"><button type="button" class="btn secondary" :disabled="busy" @click="closeDialog">取消</button><button class="btn" :class="dialog.mode === 'delete' ? 'danger' : 'primary'" :disabled="busy">{{ busy ? '处理中…' : dialog.mode === 'delete' ? '确认删除' : dialog.mode === 'rename' ? '保存名称' : '创建并打开' }}</button></div>
      </form>
    </BaseModal>
  </div>
</template>
