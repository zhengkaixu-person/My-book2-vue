<script setup lang="ts">
import { ArrowLeft, FileText, Check, AlertTriangle, ArrowRight } from 'lucide-vue-next'
import { useMarkdownImport } from '../hooks/useMarkdownImport'
const { importer, projects, error, busy, dragging, canImport, chooseFile, preview, confirm, openResult, downloadOriginal } = useMarkdownImport()
</script>
<template>
  <section class="content import-content" :class="{ 'preview-mode': importer.step === 'preview' }">
    <div class="section-heading"><h1>导入 Markdown</h1><RouterLink to="/workspace" class="text-link"><ArrowLeft :size="15"/>返回首页</RouterLink></div>
    <div class="import-steps"><span :class="{ current: importer.step === 'upload' }">01 上传文件</span><i></i><span :class="{ current: importer.step === 'preview' }">02 检查识别结果</span><i></i><span :class="{ current: importer.step === 'done' }">03 完成</span></div>
    <template v-if="importer.step === 'upload'">
      <p class="muted intro">把已有的记录，带进纸间。</p><div class="upload-zone md-upload" :class="{ dragging }" @dragover.prevent="dragging = true" @dragleave.prevent="dragging = false" @drop.prevent="chooseFile">
        <FileText :size="42" :stroke-width="1.2"/><h2>{{ importer.draft.filename || '拖拽 .md 文件到这里' }}</h2><p class="muted">识别标题、正文、标签和摘要，确认预览后再保存。</p><label class="btn dark file-button">{{ busy ? '正在读取…' : '选择 MD 文件' }}<input type="file" accept=".md,text/markdown" @change="chooseFile"></label><small class="muted">支持 .md 文件，最大 10 MB。本地图片可在导入后补充。</small>
      </div>
      <div class="stack import-options"><h3>导入方式</h3><div class="actions"><label class="checkbox"><input v-model="importer.draft.mode" type="radio" value="new" name="import-mode">创建新项目</label><label class="checkbox"><input v-model="importer.draft.mode" type="radio" value="append" name="import-mode" :disabled="true">追加到已有项目（暂未开放）</label></div>
      <label v-if="importer.draft.mode === 'append'">选择项目<select v-model="importer.draft.target"><option value="" disabled>请选择目标项目</option><option v-for="p in projects.sorted" :key="p.id" :value="p.id">{{ p.title }}</option></select></label>
      <button class="btn primary" :disabled="!importer.draft.filename || busy" @click="preview">下一步：预览识别结果<ArrowRight :size="15"/></button></div>
    </template>
    <template v-else-if="importer.step === 'preview'">
      <div class="import-preview-columns"><section class="import-pane"><h3>原始文件 / {{ importer.draft.filename }}</h3><pre class="markdown-source">{{ importer.draft.raw }}</pre><button class="text-link" @click="downloadOriginal">下载原始 MD 文件</button></section>
      <section class="import-pane stack"><div class="section-heading"><h3>识别结果</h3><small class="muted">本地预览，最终内容以服务端解析为准</small></div><label>项目名称<input v-model="importer.draft.title" readonly maxlength="80"></label><label>标签<input v-model="importer.draft.tags" readonly placeholder="多个标签用逗号分隔"></label><label>摘要<textarea v-model="importer.draft.summary" readonly placeholder="添加简短摘要" rows="2"></textarea></label>
        <div v-if="importer.draft.warnings.length" class="warning-box"><strong><AlertTriangle :size="15"/>待处理提示</strong><p v-for="warning in importer.draft.warnings" :key="warning">{{ warning }}</p></div>
        <p class="success small">✓ 原始 MD 将随导入保存；标签、摘要及项目关联以服务端支持为准</p><h3>正文预览</h3><div class="markdown-rendered" v-html="importer.draft.html"></div>
      </section></div>
      <div class="import-footer"><span class="muted">导入方式：{{ importer.draft.mode === 'new' ? '创建新项目' : '追加到已有项目' }}</span><div class="actions"><button class="btn secondary" :disabled="busy" @click="importer.step = 'upload'">返回修改</button><button class="btn primary" :disabled="!canImport || busy" @click="confirm">{{ busy ? '正在导入…' : '确认导入' }}</button></div></div>
    </template>
    <div v-else class="import-done"><div class="success-circle"><Check :size="32"/></div><h2>导入成功</h2><p>已{{ importer.draft.mode === 'new' ? '创建' : '更新' }}「{{ importer.draft.title }}」</p><p class="muted">原始 MD 和解析后的正文已保存到服务器。后续编辑目前仅在本次页面内暂存。</p><p v-for="warning in importer.draft.warnings" :key="warning" class="small muted">{{ warning }}</p><button class="btn primary" @click="openResult">打开导入的项目<ArrowRight :size="16"/></button><button class="text-link" @click="importer.clear">继续导入</button></div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
