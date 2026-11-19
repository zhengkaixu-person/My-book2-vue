import type { JSONContent } from '@tiptap/vue-3'
export interface MindNode { id: string; text: string; children: MindNode[]; collapsed?: boolean }
export interface Project { id: string; owner: string; title: string; summary: string; tags: string[]; content: JSONContent | string; createdAt: number; updatedAt: number; originalMarkdown?: string }
export interface Account { username: string; salt: string; passwordHash: string; recoveryHash: string }
export type SaveStatus = 'saved' | 'saving' | 'error'
