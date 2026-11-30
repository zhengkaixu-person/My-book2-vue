import type { JSONContent } from '@tiptap/vue-3'
export interface MindNode { id: string; text: string; children: MindNode[]; collapsed?: boolean }
export interface Project { id: string; parentId?: string | null; owner: string; title: string; summary: string; tags: string[]; content: JSONContent | string; createdAt: number; updatedAt: number; version?: number }
export type SaveStatus = 'loaded' | 'dirty' | 'saved' | 'saving' | 'error'
