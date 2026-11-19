<script setup lang="ts">
  import { Plus, Upload, ArrowUpRight, BookOpen } from 'lucide-vue-next';
  import { useWorkspaceActions } from '../hooks/useWorkspace';
  import { formatTime } from '../utils/format';
  const { auth, projects, greeting, busy, openDialog, openProject, loadSamples } =
    useWorkspaceActions();
</script>
<template>
  <section class="content home-content">
    <h1>{{ greeting }}，{{ auth.username }}</h1>
    <p class="muted intro">从一条想法开始，慢慢建立你的知识体系。</p>
    <div class="welcome-panel">
      <h2>今天，想记录些什么？</h2>
      <p class="muted">新建一个项目，或者把已有的 Markdown 笔记带进来。</p>
      <div class="actions">
        <button
          class="btn primary"
          @click="openDialog('create')"
        >
          <Plus :size="16" />新建项目</button
        ><RouterLink
          class="btn dark"
          to="/workspace/import"
          ><Upload :size="16" />导入 MD 文件</RouterLink
        >
      </div>
    </div>
    <div class="section-heading">
      <h3>最近更新</h3>
      <span class="muted small">{{ projects.items.length }} 个项目</span>
    </div>
    <div
      v-if="!projects.items.length"
      class="empty-state"
    >
      <BookOpen
        :size="36"
        :stroke-width="1.2"
      />
      <h3>你的知识花园，等待第一颗种子</h3>
      <p class="muted">点击“新建项目”开始记录，也可以先看看示例。</p>
      <button
        class="text-link"
        :disabled="busy"
        @click="loadSamples"
      >
        {{ busy ? '准备示例中…' : '添加示例笔记 →' }}
      </button>
    </div>
    <div
      v-for="p in projects.sorted"
      :key="p.id"
      class="recent-card"
      tabindex="0"
      @dblclick="openProject(p.id)"
      @keydown.enter="openProject(p.id)"
    >
      <div>
        <h3>{{ p.title }}</h3>
        <p class="muted">{{ p.summary || '还没有摘要，打开项目继续记录。' }}</p>
      </div>
      <div class="recent-meta">
        <small class="muted">{{ formatTime(p.updatedAt) }}</small
        ><button
          class="text-link"
          @click="openProject(p.id)"
        >
          打开笔记 <ArrowUpRight :size="15" />
        </button>
      </div>
    </div>
  </section>
</template>
