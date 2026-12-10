export interface ChatTemplate {
  id: string
  title: string
  text: string
  group: string
}

export interface ChatTemplateLibrary {
  items: ChatTemplate[]
  groups: string[]
}

export type ChatTemplateAction =
  | ({ action: 'save'; id?: string } & Omit<ChatTemplate, 'id'>)
  | { action: 'remove'; id: string }
  | { action: 'saveGroup'; group: string; previous?: string }
  | { action: 'removeGroup'; group: string }
  | { action: 'moveGroup'; group: string; offset: -1 | 1 }
  | { action: 'moveTemplate'; id: string; offset: -1 | 1 }

export const chatTemplateTitleLimit = 100
export const chatTemplateGroupLimit = 60
