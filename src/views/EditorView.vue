<script setup lang="ts">
import { EditorContent } from '@tiptap/vue-3'
import { Bold, Italic, Underline, ImagePlus, GitBranch, List, ListOrdered, Quote, Undo2, Redo2, Upload, ArrowLeft, Link } from 'lucide-vue-next'
import { useNoteEditor } from '../hooks/useNoteEditor'
import { useWorkspaceActions } from '../hooks/useWorkspace'
import { formatTime } from '../utils/format'
import BaseModal from '../components/BaseModal.vue'
const { editor, project, store, context, linkModal, query, targetId, selectedText, linkProjects, imageModal, imageData, imageError, imageBusy, retry, onContextMenu, hideContext, openLink, confirmLink, unlink, openCurrentLink, openImage, chooseImage, insertImage, addMindMap, resizeImage } = useNoteEditor()
const { openDialog } = useWorkspaceActions()
</script>
<template>
  <section v-if="project" class="content editor-content">
    <div v-if="editor" class="editor-toolbar" role="toolbar" aria-label="编辑工具栏">
      <button class="toolbar-text" :class="{ active: editor.isActive('heading') }" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()">标题 ▾</button><i></i>
      <button class="icon-button" :class="{ active: editor.isActive('bold') }" aria-label="加粗" @click="editor.chain().focus().toggleBold().run()"><Bold :size="16"/></button>
      <button class="icon-button" :class="{ active: editor.isActive('italic') }" aria-label="斜体" @click="editor.chain().focus().toggleItalic().run()"><Italic :size="16"/></button>
      <button class="icon-button" :class="{ active: editor.isActive('underline') }" aria-label="下划线" @click="editor.chain().focus().toggleUnderline().run()"><Underline :size="16"/></button><i></i>
      <button class="icon-button" aria-label="无序列表" @click="editor.chain().focus().toggleBulletList().run()"><List :size="17"/></button><button class="icon-button" aria-label="有序列表" @click="editor.chain().focus().toggleOrderedList().run()"><ListOrdered :size="17"/></button><button class="icon-button" aria-label="引用" @click="editor.chain().focus().toggleBlockquote().run()"><Quote :size="16"/></button><i></i>
      <button class="btn dark compact" @click="openImage"><ImagePlus :size="15"/>插入图片</button><button class="btn dark compact" @click="addMindMap"><GitBranch :size="15"/>思维导图</button>
      <span class="toolbar-spacer"></span><button class="icon-button" aria-label="撤销" :disabled="!editor.can().undo()" @click="editor.chain().focus().undo().run()"><Undo2 :size="16"/></button><button class="icon-button" aria-label="重做" :disabled="!editor.can().redo()" @click="editor.chain().focus().redo().run()"><Redo2 :size="16"/></button>
    </div>
    <div v-if="editor?.isActive('image')" class="image-size-controls"><span class="muted small">图片宽度</span><button v-for="width in ['25%','50%','75%','100%']" :key="width" class="btn secondary compact" @click="resizeImage(width)">{{ width }}</button><button class="btn secondary compact danger-text" @click="editor.chain().focus().deleteSelection().run()">删除图片</button></div>
    <h1 class="note-title" title="点击修改名称" @click="openDialog('rename', project.id)">{{ project.title }}</h1>
    <div class="note-meta"><span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span><span>个人笔记</span><span>最后更新于{{ formatTime(project.updatedAt).replace('更新', '') }}</span><button v-if="store.status === 'error'" class="text-link danger-text" @click="retry">重试保存</button></div>
    <EditorContent :editor="editor" @contextmenu="onContextMenu"/>
    <p class="editor-hint muted">选中文字后右键，可关联到其他项目。内容仅在当前页面暂存，刷新后清空。</p>
    <Teleport to="body"><div v-if="context.open" class="context-menu" :style="{ left: context.x + 'px', top: context.y + 'px' }" @click.stop><small class="muted">已选中「{{ selectedText.slice(0, 20) }}」</small><button @click="openLink"><Link :size="15"/>{{ context.linked ? '修改关联' : '关联项目' }}</button><button v-if="context.linked" @click="openCurrentLink">打开关联项目</button><button v-if="context.linked" @click="unlink">取消关联</button><button @click="hideContext">关闭菜单</button></div></Teleport>
    <BaseModal v-if="linkModal" title="关联到项目" @close="linkModal = false"><div class="stack"><p class="muted">将选中文字「{{ selectedText }}」连接到另一个项目。</p><label>搜索项目<input v-model="query" placeholder="搜索项目名称"></label><div class="link-project-list"><button v-for="p in linkProjects" :key="p.id" class="link-project-option" :class="{ active: targetId === p.id }" @click="targetId = p.id"><strong>{{ p.title }}</strong><small>{{ formatTime(p.updatedAt) }}</small></button><p v-if="!linkProjects.length" class="muted">没有可关联的项目，请先创建其他项目。</p></div><p class="muted small">关联后，点击文字即可打开目标项目。</p><div class="modal-actions"><button class="btn secondary" @click="linkModal = false">取消</button><button class="btn primary" :disabled="!targetId" @click="confirmLink">确认关联</button></div></div></BaseModal>
    <BaseModal v-if="imageModal" title="插入图片" wide @close="imageModal = false"><div class="stack"><p class="muted">上传图片，让记录更直观。</p><div class="upload-zone" @dragover.prevent @drop.prevent="chooseImage"><img v-if="imageData" :src="imageData" alt="待插入图片预览" class="upload-preview"><template v-else><Upload :size="30" :stroke-width="1.3"/><h3>拖拽图片到这里，或点击选择图片</h3><p class="muted small">支持 JPG、PNG、WebP，单张不超过 10 MB。</p></template><label class="btn dark file-button">{{ imageBusy ? '正在读取…' : '选择图片' }}<input type="file" accept="image/jpeg,image/png,image/webp" @change="chooseImage"></label></div><p v-if="imageError" class="error" role="alert">{{ imageError }}</p><div class="modal-actions"><button class="btn secondary" @click="imageModal = false">取消</button><button class="btn primary" :disabled="!imageData || imageBusy" @click="insertImage">插入到笔记</button></div></div></BaseModal>
  </section>
  <section v-else class="content empty-state"><h2>{{ store.loading ? '正在加载笔记…' : '项目不存在或已被删除' }}</h2><RouterLink to="/workspace" class="text-link"><ArrowLeft :size="16"/>返回首页</RouterLink></section>
</template>
