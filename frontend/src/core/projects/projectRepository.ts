import { localStore } from '../storage/localStore'

export type ProjectStatus = 'draft' | 'active' | 'archived'
export type ProjectTemplateId = 'raw' | 'comfar-import'

export type ComfarReferenceBaseline = {
  reportFile: string
  reportTitle: string
  description: string
  inputDate: string
  constructionStart: string
  constructionEnd: string
  constructionYears: number
  operationStart: string
  operationEnd: string
  operatingYears: number
  capacityDescription: string
  primaryCapacity: number
  secondaryCapacity?: number
  product: string
  currency: string
  accountingUnit: string
  fixedInvestment: number
  preproductionTotal: number
  preproductionNet: number
  capitalizedInterest: number
  workingCapital: number
  totalInvestment: number
  equity: number
  longTermDebt: number
  shortTermDebt: number
  totalFunding: number
  firstOperatingYear: number
  referenceYear: number
  lastOperatingYear: number
  firstYearRevenue: number
  referenceRevenue: number
  lastYearRevenue: number
  firstYearFactoryCost: number
  referenceFactoryCost: number
  lastYearFactoryCost: number
  taxPercent: number
  investmentNpvRate: number
  investmentNpv: number
  investmentIrr: number
  investmentMirr: number
  equityNpvRate: number
  equityNpv: number
  equityIrr: number
  equityMirr: number
  valuationDate: string
}


export interface FeasibilityProject {
  id: string
  name: string
  industry: string
  projectType?: string
  steelStage?: string
  templateId?: ProjectTemplateId
  capacity: string
  location: string
  status: ProjectStatus
  createdAt: string
  updatedAt: string
  sourceReport?: ComfarReferenceBaseline
}

const PROJECTS_KEY = 'projects:list:v1'

export async function listProjects(): Promise<FeasibilityProject[]> {
  const stored = (await localStore.get<FeasibilityProject[]>(PROJECTS_KEY)) ?? []
  const normalized = stored.map(project => ({
    ...project,
    templateId: project.templateId === 'comfar-import' ? 'comfar-import' as const : 'raw' as const
  }))
  if (stored.some((project, index) => project.templateId !== normalized[index].templateId)) {
    await localStore.set(PROJECTS_KEY, normalized)
  }
  return normalized
}

export async function createProject(input: Pick<FeasibilityProject, 'name' | 'industry' | 'projectType' | 'capacity' | 'location'>): Promise<FeasibilityProject> {
  const projects = await listProjects()
  const now = new Date().toISOString()
  const project: FeasibilityProject = {
    name: input.name, industry: input.industry, projectType: input.projectType,
    capacity: input.capacity, location: input.location, templateId: 'raw',
    id: crypto.randomUUID?.() ?? `project-${Date.now()}`, status: 'draft', createdAt: now, updatedAt: now
  }
  await localStore.set(PROJECTS_KEY, [project, ...projects])
  return project
}

export async function updateProject(id: string, patch: Partial<Pick<FeasibilityProject, 'name' | 'location'>>): Promise<FeasibilityProject> {
  const projects = await listProjects()
  const existing = projects.find(project => project.id === id)
  if (!existing) throw new Error('Project not found')
  const updated: FeasibilityProject = { ...existing, ...patch, updatedAt: new Date().toISOString() }
  await localStore.set(PROJECTS_KEY, projects.map(project => project.id === id ? updated : project))
  return updated
}

export async function deleteProject(id: string): Promise<void> {
  const projects = await listProjects()
  await localStore.set(PROJECTS_KEY, projects.filter(project => project.id !== id))
}

/**
 * Remove only the four bundled COMFAR demonstration projects and their own
 * feasibility/advanced-finance records. User-created projects and module data
 * are intentionally left untouched.
 */
export async function purgeRemovedCaseProjects(): Promise<FeasibilityProject[]> {
  const projects = (await localStore.get<FeasibilityProject[]>(PROJECTS_KEY)) ?? []
  const removedProjectIds = new Set([
    'comfar-hr-coil-200k',
    'comfar-hr-plate-250k',
    'comfar-cold-coil-200k',
    'comfar-integrated-steel-dri'
  ])
  const removedProjects = projects.filter(project => removedProjectIds.has(project.id))
  const remaining = projects.filter(project => !removedProjectIds.has(project.id))
  if (removedProjects.length > 0) await localStore.set(PROJECTS_KEY, remaining)

  const projectRecords = await Promise.all(removedProjects.map(async project => [
    await localStore.list('feasibility:project:' + project.id + ':'),
    await localStore.list('feasibility:advanced-finance:' + project.id + ':')
  ]))
  const exactFinanceKeys = removedProjects.flatMap(project => [
    'feasibility:project:' + project.id + ':v1',
    'feasibility:advanced-finance:' + project.id
  ])
  await Promise.all([
    ...projectRecords.flat(2).map(record => localStore.remove(record.key)),
    ...exactFinanceKeys.map(key => localStore.remove(key))
  ])
  return remaining
}
