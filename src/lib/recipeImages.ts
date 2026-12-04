import type { CostumeItem, PortraitItem, PoseItem, RecipeState } from '@/types/gallery'

export function referenceImageUrl(src: string): string {
  return /^(data:|blob:|https?:\/\/|\/)/i.test(src) ? src : `/${src}`
}

/**
 * 该姿势是否有深度图变体。
 * 深度图只为原版姿势（1439 条 + 110 条 custom）生成过；WaveSpeed 姿势
 * （id 以 ws_ 开头、体系含 WaveSpeed）从未生成深度图。深度模式下对
 * WaveSpeed 姿势改写路径会指向不存在的 thumbs/depth/wavespeed-pose/*
 * / img/depth/wavespeed-pose/*，nginx 又把 404 回落成 index.html，
 * 浏览器拿到 HTML 当图片解码 → 全站 WaveSpeed 姿势破图（2026-12-04 实测）。
 * 没有深度图的姿势一律回落白模图。
 */
export function hasPoseDepthMap(pose: PoseItem): boolean {
  if (typeof pose.id === 'string' && pose.id.startsWith('ws_')) return false
  if (typeof pose.体系 === 'string' && pose.体系.includes('WaveSpeed')) return false
  return true
}

export function poseThumbPath(pose: PoseItem, useDepth = Boolean(pose.useDepth)): string {
  const raw = pose.缩略图
  if (pose.source === 'upload' || !useDepth || !hasPoseDepthMap(pose) || /^(data:|blob:|https?:\/\/)/i.test(raw)) return raw
  const clean = raw.replace(/^\/+/, '')
  if (clean.startsWith('thumbs/depth/')) return raw
  if (clean.startsWith('thumbs/')) {
    return `thumbs/depth/${clean.slice('thumbs/'.length).replace(/\.(jpe?g|png)$/i, '.webp')}`
  }
  return raw
}

export function poseImagePath(pose: PoseItem, useDepth = Boolean(pose.useDepth)): string {
  const raw = pose.原图 || pose.缩略图
  if (pose.source === 'upload' || !useDepth || !hasPoseDepthMap(pose) || /^(data:|blob:|https?:\/\/)/i.test(raw)) return raw
  const clean = raw.replace(/^\/+/, '')
  if (clean.startsWith('img/depth/')) return raw
  if (clean.startsWith('img/')) {
    return `img/depth/${clean.slice('img/'.length).replace(/\.(png|jpe?g)$/i, '.webp')}`
  }
  return raw
}

export function uploadedReferences(name: string, url: string, width: number, height: number, bytes: number) {
  const base = { id: crypto.randomUUID(), source: 'upload' as const, 原图: url, 缩略图: url, 检索: name }
  const portrait: PortraitItem = {
    ...base, 分区: '上传', 发长: '', 发型名称: name, 标题: name,
    宽: width, 高: height, 字节数: bytes, 精选: false, 热门: false,
  }
  const costume: CostumeItem = {
    ...base, 分类: '上传', 服装名称: name, 标签: [], 关键词: '', 预览图: url,
  }
  const pose: PoseItem = {
    ...base, 体系: '上传', 姿势编号: '', 分类: '上传', 姿势名称: name, 角度: '',
  }
  return { portrait, costume, pose }
}

export function recipeBackup(recipe: RecipeState): RecipeState {
  return {
    portrait: recipe.portrait?.source === 'upload' ? null : recipe.portrait,
    portrait2: recipe.portrait2?.source === 'upload' ? null : recipe.portrait2,
    costume: recipe.costume?.source === 'upload' ? null : recipe.costume,
    costume2: recipe.costume2?.source === 'upload' ? null : recipe.costume2,
    pose: recipe.pose?.source === 'upload' ? null : recipe.pose,
    extraImages: [],
    workflowImages: {},
  }
}
