<script setup lang="ts">
import { ArrowLeft, FileText, Check, ArrowRight } from 'lucide-vue-next'
import { useMarkdownImport } from '../hooks/useMarkdownImport'
const { importer, error, busy, dragging, canImport, chooseFile, preview, confirm, confirmBatch, openBatchResult, openResult, downloadOriginal } = useMarkdownImport()
</script>
<template>
 <section class="content import-content">
  <div class="section-heading"><h1>导入 Markdown</h1><RouterLink to="/workspace" class="text-link"><ArrowLeft :size="15"/>返回首页</RouterLink></div>
  <template v-if="importer.step === 'upload'">
   <p class="muted intro">支持多选或拖入多个 MD 文件，每份文件创建一篇笔记。最多20份，单份不超过10MB，合计不超过20MB。</p>
   <div class="upload-zone md-upload" :class="{ dragging }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="chooseFile">
    <FileText :size="42"/><h2>{{ importer.files.length > 1 ? `已选择 ${importer.files.length} 份文件` : importer.draft.filename || '拖拽 .md 文件到这里' }}</h2>
    <label class="btn dark file-button">选择 MD 文件<input type="file" multiple accept=".md,text/markdown" :disabled="busy" @change="chooseFile"></label>
   </div>
   <button class="btn primary" :disabled="!canImport || busy" @click="preview">下一步：查看原始文件<ArrowRight :size="15"/></button>
  </template>
  <template v-else-if="importer.step === 'preview'">
   <template v-if="importer.files.length > 1"><h3>确认导入 {{ importer.files.length }} 份文件</h3><ul class="batch-import-list"><li v-for="(file, index) in importer.files" :key="index"><FileText :size="16"/><span>{{ file.name }}</span><small class="muted">{{ (file.size / 1024).toFixed(1) }} KB</small></li></ul></template>
   <template v-else><h3>{{ importer.draft.filename }}</h3><pre class="markdown-source">{{ importer.draft.raw }}</pre>
   <button class="text-link" @click="downloadOriginal">下载原始 MD 文件</button></template>
   <p class="muted">正文、标题及存储由服务器处理。</p>
   <div class="actions"><button class="btn secondary" :disabled="busy" @click="importer.step = 'upload'">返回修改</button><button class="btn primary" :disabled="busy || importer.uncertain" @click="confirm">{{ busy ? '正在上传…' : '确认导入' }}</button></div>
  </template>
  <div v-else-if="importer.results.length" class="stack"><h2>批量导入结果</h2><p>成功 {{ importer.results.filter(r => r.success).length }} 篇，失败 {{ importer.results.filter(r => !r.success).length }} 篇</p><ul class="batch-import-list"><li v-for="item in importer.results" :key="item.index"><span>{{ item.fileName }}</span><small :class="item.success ? 'muted' : 'error'">{{ item.message }}</small><button v-if="item.success" class="text-link" :disabled="busy" @click="openBatchResult(item.projectId)">打开笔记</button></li></ul><div class="actions"><button v-if="importer.results.some(r => !r.success)" class="btn primary" :disabled="busy || importer.uncertain" @click="confirmBatch(true)">{{ busy ? '正在重试…' : '仅重试失败文件' }}</button><button class="btn secondary" :disabled="busy" @click="importer.clear">继续导入</button></div></div>
  <div v-else class="import-done"><Check :size="32"/><h2>导入成功</h2><p>服务器已保存「{{ importer.draft.title }}」</p><button class="btn primary" @click="openResult">打开导入的项目</button><button class="text-link" @click="importer.clear">继续导入</button></div>
  <p v-if="error" class="error" role="alert">{{ error }}</p>
 </section>
</template>
