<script setup lang="ts">
import { Plus, Upload, MoreHorizontal, LogOut, Menu, Pencil, Trash2, SlidersHorizontal, Check, GripVertical, ArrowDownAZ, ChevronRight, FileText, Search, X } from 'lucide-vue-next'
import { useWorkspace } from '../hooks/useWorkspace'
import { formatTime } from '../utils/format'
import BaseModal from '../components/BaseModal.vue'
const { treeRows, treeWide, toggleBranch, projectQuery, searchingProjects, matchedProjectIds, orderRows, orderDirty, draggingId, resetOrder, startOrderDrag, orderKey, saveOrder, smartOrder, auth, projects, active, selected, menu, error, busy, mobileOpen, dialog, deleteHasChildren, batchDeleteHasChildren, managing, checkedIds, allChecked, someChecked, batchConfirm, batchTargets, toggleManaging, toggleChecked, toggleAll, requestBatchDelete, closeBatchDelete, confirmBatchDelete, openProject, openDialog, closeDialog, confirmDialog, logout } = useWorkspace()
</script>
<template>
  <div class="workspace" :class="{ 'tree-wide': treeWide }" @click="menu = ''">
    <div v-if="mobileOpen" class="sidebar-scrim" @click="mobileOpen = false"></div>
    <aside class="sidebar" :class="{ open: mobileOpen }">
      <RouterLink class="brand" to="/workspace">▧ <span>纸间</span></RouterLink><p class="sidebar-tagline muted">把零散的想法，连成知识。</p>
      <button class="btn primary sidebar-action" @click="openDialog('create')"><Plus :size="16"/>新建项目</button>
      <RouterLink class="btn dark sidebar-action" to="/workspace/import" @click="mobileOpen = false"><Upload :size="15"/>导入 Markdown</RouterLink>
      <div class="sidebar-list-title project-heading">
        <span class="project-heading-label">我的项目 <span class="project-count">{{ projects.items.length }}</span></span>
        <button class="sidebar-manage" :class="{ 'is-managing': managing }" :aria-pressed="managing" :disabled="busy || searchingProjects" :title="searchingProjects ? '清空搜索后管理全部笔记' : ''" @click="toggleManaging"><Check v-if="managing" :size="13"/><SlidersHorizontal v-else :size="13"/>{{ managing ? '完成' : '管理' }}</button>
      </div>
      <div class="sidebar-search">
        <Search :size="14" aria-hidden="true" />
        <input v-model="projectQuery" type="search" aria-label="搜索笔记" placeholder="搜索笔记名称" :disabled="managing" :title="managing ? '完成管理后可搜索笔记' : ''" @keydown.esc.stop="projectQuery = ''" />
        <button v-if="projectQuery" type="button" aria-label="清空笔记搜索" @click="projectQuery = ''"><X :size="13" /></button>
      </div>
      <p v-if="searchingProjects" class="sidebar-search-count" role="status">找到 {{ matchedProjectIds.size }} 篇笔记<span v-if="matchedProjectIds.size"> · 保留上级路径</span></p>
      <div v-if="!managing" class="sidebar-sort">项目排序 <span>自定义</span></div>
      <div v-if="managing" class="batch-toolbar">
        <label class="batch-select-all"><input type="checkbox" :checked="allChecked" :indeterminate="someChecked" :disabled="busy || !projects.items.length" @change="toggleAll">全选</label>
        <span class="muted">已选 {{ checkedIds.length }} 篇</span>
        <button class="batch-delete danger-text" :disabled="busy || !checkedIds.length" @click="requestBatchDelete"><Trash2 :size="13"/>删除</button>
      </div>
      <div v-if="managing" class="order-toolbar">
        <button class="smart-order" :disabled="busy || orderRows.length < 2" title="按名称拼音、字母和数字自然排序，并保存到服务器" @click="smartOrder"><ArrowDownAZ :size="14" />智能排序<span>按名称</span></button>
        <p>拖动手柄调整同级笔记顺序</p>
        <div><button :disabled="busy || !orderDirty" @click="resetOrder">还原</button><button class="order-save" :disabled="busy || !orderDirty" @click="saveOrder">{{ busy ? '处理中…' : '保存排序' }}</button></div>
      </div>
      <nav class="project-list" aria-label="项目列表">
        <p v-if="projects.loading" class="muted small">正在加载项目…</p>
        <p v-else-if="!projects.items.length && !projects.loadError" class="muted small empty-sidebar">还没有项目<br>从第一篇笔记开始吧。</p>
        <p v-else-if="searchingProjects && !treeRows.length && !projects.loadError" class="muted small empty-sidebar">没有找到相关笔记<br>试试其他名称或清空搜索。</p>
        <div v-for="row in treeRows" :key="row.project.id" :data-project-order-id="row.project.id" :style="{ marginLeft: Math.min(row.depth, 6) * 16 + 'px' }" class="project-row" :class="{ active: active?.id === row.project.id, selected: managing ? checkedIds.includes(row.project.id) : selected === row.project.id, 'batch-mode': managing, 'order-dragging': draggingId === row.project.id, 'search-ancestor': searchingProjects && !matchedProjectIds.has(row.project.id) }" @click="managing ? toggleChecked(row.project.id) : selected = row.project.id" @dblclick="!managing && openProject(row.project.id)" @keydown.enter.prevent="managing ? toggleChecked(row.project.id) : openProject(row.project.id)" @keydown.space="managing && ($event.preventDefault(), toggleChecked(row.project.id))" tabindex="0" :aria-label="row.project.title">
          <input v-if="managing" class="project-checkbox" type="checkbox" :aria-label="'选择笔记 ' + row.project.title" :checked="checkedIds.includes(row.project.id)" :disabled="busy" @click.stop @change="toggleChecked(row.project.id)">
          <button v-if="row.hasChildren" class="tree-toggle" :aria-label="(row.expanded ? '收起 ' : '展开 ') + row.project.title" :aria-expanded="row.expanded" :disabled="managing || searchingProjects" @click.stop="toggleBranch(row.project.id)" @dblclick.stop @keydown.stop><ChevronRight :size="15" :class="{ expanded: row.expanded }" /></button>
          <span v-else class="tree-leaf" aria-hidden="true"><FileText :size="13" /></span>
          <div class="project-info"><strong>{{ row.project.title }}</strong><small>{{ formatTime(row.project.updatedAt) }}</small></div>
          <button v-if="managing" class="order-grip" :disabled="busy" :aria-label="'调整排序 ' + row.project.title" title="拖动排序，也可使用上下方向键" @pointerdown.stop="startOrderDrag($event, row.project.id)" @click.stop @keydown.stop="orderKey($event, row.project.id)"><GripVertical :size="17" /></button>
          <button v-if="!managing" class="icon-button project-more" :aria-label="'管理 ' + row.project.title" @click.stop="menu = menu === row.project.id ? '' : row.project.id"><MoreHorizontal :size="17"/></button>
          <div v-if="!managing && menu === row.project.id" class="dropdown" @click.stop><button @click="openProject(row.project.id)">打开项目</button><button @click="openDialog('rename', row.project.id)"><Pencil :size="14"/>重命名</button><button class="danger-text" @click="openDialog('delete', row.project.id)"><Trash2 :size="14"/>删除项目</button></div>
        </div>
      </nav>
      <small class="muted sidebar-hint">{{ managing ? (orderDirty ? '顺序已调整，记得保存排序' : '勾选批量删除 · 拖动手柄排序') : '双击项目，打开笔记' }}</small>
      <footer class="sidebar-footer"><span class="avatar">{{ auth.username.slice(0, 1).toUpperCase() }}</span><span>{{ auth.username }}</span><button class="icon-button" aria-label="退出登录" title="退出登录" @click="logout"><LogOut :size="16"/></button></footer>
    </aside>
    <main class="workspace-main">
      <header class="workspace-header"><button class="icon-button mobile-menu" aria-label="展开项目列表" @click="mobileOpen = true"><Menu :size="20"/></button><RouterLink to="/workspace">我的空间</RouterLink><span>/</span><span>{{ active?.title || ($route.path.endsWith('/import') ? '导入 Markdown' : '首页') }}</span><span class="header-status" :class="{ 'danger-text': projects.status === 'error' }">{{ active ? ({ loaded: '已从服务器加载', dirty: '有未保存修改', saved: '已保存到服务器', saving: '正在保存…', error: '保存失败' }[projects.status]) : '每一次记录，都值得留下' }}</span></header>
      <p v-if="error && !dialog.mode" class="error content">{{ error }}</p>
      <RouterView v-slot="{ Component }"><component :is="Component" :key="$route.fullPath" /></RouterView>
    </main>
    <BaseModal v-if="dialog.mode" :title="dialog.mode === 'create' ? '新建项目' : dialog.mode === 'rename' ? '重命名项目' : '删除这个项目？'" @close="closeDialog">
      <form class="stack" @submit.prevent="confirmDialog">
        <template v-if="dialog.mode !== 'delete'"><p class="muted">用一个清晰的名字，{{ dialog.mode === 'create' ? '开始新的记录。' : '整理你的记录。' }}</p><label>项目名称<input v-model="dialog.name" maxlength="80" placeholder="输入项目名称" required></label></template>
        <template v-else><p>即将删除「{{ dialog.name }}」及其中的全部内容。</p><p v-if="deleteHasChildren" class="danger-text">删除该文章将同步删除子文章。</p><p class="muted">删除后不可恢复。其他笔记中的关联文字将保留，并提示目标项目已删除。</p></template>
        <p v-if="error" class="error" role="alert">{{ error }}</p><div class="modal-actions"><button type="button" class="btn secondary" :disabled="busy" @click="closeDialog">取消</button><button class="btn" :class="dialog.mode === 'delete' ? 'danger' : 'primary'" :disabled="busy">{{ busy ? '处理中…' : dialog.mode === 'delete' ? '确认删除' : dialog.mode === 'rename' ? '保存名称' : '创建并打开' }}</button></div>
      </form>
    </BaseModal>
    <BaseModal v-if="batchConfirm" title="批量删除笔记" @close="closeBatchDelete">
      <div class="stack">
        <p>确定删除选中的 <strong>{{ batchTargets.length }}</strong> 篇笔记及其正文？删除后不可恢复。</p>
        <p v-if="batchDeleteHasChildren" class="danger-text">删除所选文章将同步删除其子文章。</p><ul class="batch-confirm-list"><li v-for="p in batchTargets" :key="p.id">{{ p.title }}</li></ul>
        <p class="muted small">{{ busy ? '正在删除，请稍候…' : batchDeleteHasChildren ? '请确认以上删除范围。' : '未选中的笔记不会被删除。' }}</p>
        <div class="modal-actions"><button class="btn secondary" :disabled="busy" @click="closeBatchDelete">取消</button><button class="btn danger" :disabled="busy" @click="confirmBatchDelete">{{ busy ? '正在删除…' : '确认批量删除' }}</button></div>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.sidebar-search{position:relative;display:flex;align-items:center;gap:8px;margin:0 0 12px;color:#81938a;flex-shrink:0}.sidebar-search>svg{position:absolute;left:11px;pointer-events:none}.sidebar-search input[type="search"]{min-height:36px;height:36px;padding:7px 32px 7px 33px;font-size:12px;border-color:#dfe7e2;background:#fff;border-radius:7px}.sidebar-search input::-webkit-search-cancel-button{display:none}.sidebar-search input:disabled{background:#f0f3f1;opacity:.65}.sidebar-search>button{position:absolute;right:7px;display:grid;place-items:center;width:24px;height:24px;border-radius:4px;color:#85958b}.sidebar-search>button:hover{background:#edf3ef;color:#345f52}.sidebar-search-count{margin:-3px 2px 10px;font-size:11px;color:#527b65;flex-shrink:0}.sidebar-search-count span{color:#8a978f}.project-row.search-ancestor .project-info strong{color:#7c8e82;font-weight:400}
</style>
