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
 * One-time cleanup of retired legacy project records.
 * Hash-only identifiers avoid retaining the old project labels in source code.
 */
const normalizeLegacyProjectKey = (value: string) => value.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
const hashLegacyProjectKey = (value: string) => {
  let hash = 2166136261
  const normalized = normalizeLegacyProjectKey(value)
  for (let index = 0; index < normalized.length; index += 1) {
    hash ^= normalized.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}
const retiredProjectNameHashes = new Set(['8ed4fe00', 'c686cc66', 'cc8f9036', '83746ace', '3adafd09', '8b4f0421', 'bc59aba4', '2539f5ef', '0ba54e2d', 'c3757c02', 'e6a99e35', 'f40958eb'])
const retiredProjectStageHashes = new Set(['965f8c3e', '03af782d', '83746ace', 'bc59aba4', '2539f5ef', '0ba54e2d', 'c3757c02', 'e6a99e35', 'f40958eb'])
const retiredProjectTemplateHash = 'cc307164'

export async function purgeRemovedCaseProjects(): Promise<FeasibilityProject[]> {
  // Match retired labels before listProjects normalizes every legacy record to the sole raw template.
  const projects = (await localStore.get<FeasibilityProject[]>(PROJECTS_KEY)) ?? []
  const seededComfarIds = new Set(['comfar-hr-coil-200k','comfar-hr-plate-250k','comfar-cold-coil-200k','comfar-integrated-steel-dri'])
  const isRemovedCase = (project: FeasibilityProject) =>
    seededComfarIds.has(project.id)
    || retiredProjectNameHashes.has(hashLegacyProjectKey(project.name))
    || retiredProjectStageHashes.has(hashLegacyProjectKey(project.steelStage ?? ''))
    || hashLegacyProjectKey(project.templateId ?? '') === retiredProjectTemplateHash
  const retiredProjects = projects.filter(isRemovedCase)
  const remaining = projects.filter(project => !isRemovedCase(project)).map(project => ({ ...project, templateId: 'raw' as const, sourceReport: undefined }))
  if (remaining.length !== projects.length || projects.some(project => project.templateId !== 'raw')) await localStore.set(PROJECTS_KEY, remaining)

  const [rollingRecords, processRecords, retiredModelRecords] = await Promise.all([
    localStore.list('pishran:rolling:'),
    localStore.list('process-plant:'),
    Promise.all(retiredProjects.flatMap(project => [
      localStore.list('feasibility:project:' + project.id + ':'),
      localStore.list('feasibility:advanced-finance:' + project.id + ':')
    ]))
  ])
  const retiredFinanceKeys = retiredProjects.flatMap(project => [
    'feasibility:project:' + project.id + ':v1',
    'feasibility:advanced-finance:' + project.id
  ])
  await Promise.all([
    ...rollingRecords.map(record => localStore.remove(record.key)),
    ...processRecords.map(record => localStore.remove(record.key)),
    ...retiredModelRecords.flat().map(record => localStore.remove(record.key)),
    ...retiredFinanceKeys.map(key => localStore.remove(key)),
    localStore.remove('rolling:sample:v2'),
    localStore.remove('projects:workbook-seed:v1')
  ])
  return remaining
}
