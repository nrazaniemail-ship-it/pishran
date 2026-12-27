import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listProjects, type FeasibilityProject } from './projectRepository'

/** TanStack Query key of the local project list; every screen reads the same cache entry. */
export const PROJECTS_QUERY_KEY = ['projects'] as const

type ProjectsUpdate = FeasibilityProject[] | ((current: FeasibilityProject[]) => FeasibilityProject[])

/**
 * The project list as a TanStack Query cache entry. `setProjects` writes straight into the cache (optimistic updates after
 * create / rename / delete), `reloadProjects` re-reads the local store.
 */
export function useProjects(enabled: boolean) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: PROJECTS_QUERY_KEY, queryFn: listProjects, enabled, staleTime: Infinity })
  const setProjects = useCallback((update: ProjectsUpdate) => {
    client.setQueryData<FeasibilityProject[]>(PROJECTS_QUERY_KEY, current => typeof update === 'function' ? update(current ?? []) : update)
  }, [client])
  const reloadProjects = useCallback(async () => {
    const next = await listProjects()
    setProjects(next)
    return next
  }, [setProjects])
  return { projects: query.data ?? [], setProjects, reloadProjects, isLoading: query.isLoading }
}
