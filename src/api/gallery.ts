import { queryOptions } from '@tanstack/react-query'
import type { CostumeItem, PortraitItem, PoseGroup, PoseItem } from '@/types/gallery'

export const ANGLES = ['正面', '俯视', '仰视', '侧面', '斜侧'] as const

export const PREFERRED_POSE_LINE_ORDER = [
  '全身单人・标准系',
  '上半身单人',
  '全身单人・性感系',
  '双人缠绵',
] as const

export const NSFW_POSE_SYSTEMS = new Set(['全身单人・性感系', '双人缠绵'])
export const NSFW_COSTUME_CATEGORIES = new Set(['内衣・睡衣', '性感穿搭'])

export function isNsfwPoseSystem(system: string): boolean {
  return NSFW_POSE_SYSTEMS.has(system)
}

export function isNsfwPose(item: PoseItem | PoseGroup): boolean {
  const sys = '体系' in item ? item.体系 : item.system
  return NSFW_POSE_SYSTEMS.has(sys)
}

/** 体系名以「双人」开头即为双人姿势（不硬编码具体体系名，以后新增双人体系自动生效）。 */
export function isDuoPoseSystem(system: string | undefined | null): boolean {
  return typeof system === 'string' && system.startsWith('双人')
}

export function isDuoPose(item: PoseItem | PoseGroup | null | undefined): boolean {
  if (!item) return false
  const sys = '体系' in item ? item.体系 : item.system
  return isDuoPoseSystem(sys)
}

/** 明确标为男性的单人体（如「全身单人・男士」）。 */
export const MALE_POSE_SYSTEMS = new Set(['全身单人・男士'])

export type PoseGender = 'all' | 'female' | 'male'

/**
 * 姿势体系归属的性别（纯函数，供姿势库性别筛选复用）。
 * - 「全身单人・男士」→ 男性；
 * - 双人体（体系以「双人」开头，如双人缠绵）→ 'duo'，男女双人，不属于单人男女，只在「全部」下出现；
 * - 其余单人体（如上半身单人、全身单人・标准系、全身单人・性感系）→ 女性。
 */
export function poseGenderOfSystem(system: string): PoseGender | 'duo' {
  if (MALE_POSE_SYSTEMS.has(system)) return 'male'
  if (isDuoPoseSystem(system)) return 'duo'
  return 'female'
}

/** 该体系是否属于指定性别筛选（'all' 不限）。 */
export function poseSystemMatchesGender(system: string, gender: PoseGender): boolean {
  return gender === 'all' || poseGenderOfSystem(system) === gender
}

export function isNsfwCostumeCategory(category: string): boolean {
  return NSFW_COSTUME_CATEGORIES.has(category)
}

/** 服装的二级分类（小类）：优先读「子分类」字段；老数据/外站数据没有该字段时，
    去掉「分类」里的男女前缀（「男装・」「女装・」）后即为小类。 */
export function costumeSubcategoryOf(item: CostumeItem): string {
  if (item.子分类) return item.子分类
  return item.分类.replace(/^(男装・|女装・)/, '')
}

/** 服装的顶层性别分类：只取「男士穿搭」「女士穿搭」。
    costume-zh.json 已在 2026-12-04 改成该值；其它来源按以下规则推导：
    - 分类带「男装・」前缀 → 男士穿搭；带「女装・」→ 女士穿搭；
    - Shisei 按标签里的「男装」/「女装」；
    - 其余（gia 写实/动漫、CharaDB 均为女装，数据里 0 条男装指标）→ 女士穿搭。 */
export function costumeGenderOf(item: CostumeItem): '男士穿搭' | '女士穿搭' {
  if (item.分类 === '男士穿搭' || item.分类 === '女士穿搭') return item.分类
  if (item.分类.startsWith('男装・')) return '男士穿搭'
  if (item.分类.startsWith('女装・')) return '女士穿搭'
  if ((item.标签 || []).includes('男装')) return '男士穿搭'
  return '女士穿搭'
}

export function isNsfwCostume(item: CostumeItem): boolean {
  return Boolean(item.敏感) || NSFW_COSTUME_CATEGORIES.has(costumeSubcategoryOf(item))
}

export function buildPoseGroups(items: PoseItem[]): { items: PoseItem[]; groups: PoseGroup[]; lines: string[] } {
  const rawLines = [...new Set(items.map((x) => x.体系))]
  const lines = rawLines.sort((a, b) => {
    const ia = PREFERRED_POSE_LINE_ORDER.indexOf(a as (typeof PREFERRED_POSE_LINE_ORDER)[number])
    const ib = PREFERRED_POSE_LINE_ORDER.indexOf(b as (typeof PREFERRED_POSE_LINE_ORDER)[number])
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
  })
  const groupMap = new Map<string, PoseGroup>()
  const groups: PoseGroup[] = []

  for (const item of items) {
    const key = `${item.体系}|${item.姿势编号 || item.id}`
    let group = groupMap.get(key)
    if (!group) {
      group = {
        key,
        system: item.体系,
        number: item.姿势编号,
        name: item.姿势名称,
        category: item.分类,
        items: [],
        angles: {},
        order: [],
      }
      groupMap.set(key, group)
      groups.push(group)
    }
    group.items.push(item)
    if (item.角度 && !group.angles[item.角度]) {
      group.angles[item.角度] = item
    }
  }

  groups.sort((a, b) => lines.indexOf(a.system) - lines.indexOf(b.system) || String(a.number).localeCompare(String(b.number)))
  for (const group of groups) {
    group.order = ANGLES.map((a) => group.angles[a]).filter(Boolean)
    for (const item of group.items) {
      if (!group.order.includes(item)) group.order.push(item)
    }
  }

  return { items, groups, lines }
}

export const posesQuery = queryOptions({
  queryKey: ['gallery', 'poses'],
  staleTime: Infinity,
  queryFn: async () => {
    const res = await fetch('/data/pose-zh.json')
    if (!res.ok) throw new Error(`加载姿势数据失败: HTTP ${res.status}`)
    const data = (await res.json()) as PoseItem[]
    return buildPoseGroups(data)
  },
})

export const costumesQuery = queryOptions({
  queryKey: ['gallery', 'costumes'],
  staleTime: Infinity,
  queryFn: async () => {
    const lists = await Promise.all(['/data/costume-zh.json', '/data/costume-anime-zh.json', '/data/costume-gia-anime-zh.json', '/data/costume-shisei-zh.json'].map(async (url) => {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`加载服装数据失败: HTTP ${res.status}`)
      return (await res.json()) as CostumeItem[]
    }))
    return lists.flat()
  },
})

export const portraitsQuery = queryOptions({
  queryKey: ['gallery', 'portraits'],
  staleTime: Infinity,
  queryFn: async () => {
    const res = await fetch('/data/portrait-zh.json')
    if (!res.ok) throw new Error(`加载人像数据失败: HTTP ${res.status}`)
    return (await res.json()) as PortraitItem[]
  },
})
