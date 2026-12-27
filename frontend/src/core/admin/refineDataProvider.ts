import type { DataProvider } from '@refinedev/core'
import { createProject, deleteProject, listProjects, updateProject, type FeasibilityProject } from '../projects/projectRepository'

/**
 * Refine data provider over the local-first stores. The app has no remote API: every resource reads and writes
 * IndexedDB / localStorage through the existing repositories, so `useList`, `useOne`, `useCreate` ... work unchanged
 * against the same data the wizard edits.
 */
type Row = Record<string, unknown>
const asRow = (project: FeasibilityProject) => project as unknown as Row

function unsupported(resource: string): never {
  throw new Error(`Resource "${resource}" is not available through the local data provider`)
}

export const localDataProvider = {
  getApiUrl: () => 'local://pishran',
  getList: async ({ resource, pagination }: { resource: string; pagination?: { current?: number; pageSize?: number; mode?: string } }) => {
    if (resource !== 'projects') return unsupported(resource)
    const all = (await listProjects()).map(asRow)
    if (pagination?.mode === 'off') return { data: all, total: all.length }
    const pageSize = pagination?.pageSize ?? 10, current = pagination?.current ?? 1
    return { data: all.slice((current - 1) * pageSize, current * pageSize), total: all.length }
  },
  getOne: async ({ resource, id }: { resource: string; id: string | number }) => {
    if (resource !== 'projects') return unsupported(resource)
    const found = (await listProjects()).find(project => project.id === String(id))
    if (!found) throw new Error('Project not found')
    return { data: asRow(found) }
  },
  create: async ({ resource, variables }: { resource: string; variables: unknown }) => {
    if (resource !== 'projects') return unsupported(resource)
    return { data: asRow(await createProject(variables as Parameters<typeof createProject>[0])) }
  },
  update: async ({ resource, id, variables }: { resource: string; id: string | number; variables: unknown }) => {
    if (resource !== 'projects') return unsupported(resource)
    return { data: asRow(await updateProject(String(id), variables as Parameters<typeof updateProject>[1])) }
  },
  deleteOne: async ({ resource, id }: { resource: string; id: string | number }) => {
    if (resource !== 'projects') return unsupported(resource)
    await deleteProject(String(id))
    return { data: { id } as Row }
  },
} as unknown as DataProvider
