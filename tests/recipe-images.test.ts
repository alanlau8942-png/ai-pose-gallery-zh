import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasPoseDepthMap, poseImagePath, poseThumbPath } from '../src/lib/recipeImages'
import type { PoseItem } from '../src/types/gallery'

// 2026-12-04 回归：WaveSpeed 姿势没有深度图。深度模式下 poseThumbPath /
// poseImagePath 曾把路径改写成 thumbs/depth/wavespeed-pose/*（不存在），
// nginx 又把 404 回落成 index.html，浏览器拿到 HTML 当图片解码，
// 全站 2946 张 WaveSpeed 姿势在用户手机上全是破图（WS189-192 实测）。
// 没有深度图的姿势必须回落白模图。

const wsPose = {
  id: 'ws_couple-tiptoe-kiss_front_3d',
  体系: '双人・WaveSpeed 3D素体',
  姿势编号: 'WS189',
  分类: '情侣双人',
  姿势名称: '踮脚亲吻',
  角度: '正面',
  缩略图: 'thumbs/wavespeed-pose/e8cd9942-a824-4022-a054-09ec0c3030e2.webp',
  原图: 'img/wavespeed-pose/e8cd9942-a824-4022-a054-09ec0c3030e2.webp',
  检索: '',
} as unknown as PoseItem

const originalPose = {
  id: 'pose_0001',
  体系: '全身单人・标准系',
  姿势编号: 'P001',
  分类: '站立',
  姿势名称: '站姿',
  角度: '正面',
  缩略图: 'thumbs/pose_0001.webp',
  原图: 'img/pose_0001.png',
  检索: '',
} as unknown as PoseItem

test('WaveSpeed 姿势没有深度图：深度模式也回落白模路径', () => {
  assert.equal(hasPoseDepthMap(wsPose), false)
  assert.equal(poseThumbPath(wsPose, true), 'thumbs/wavespeed-pose/e8cd9942-a824-4022-a054-09ec0c3030e2.webp')
  assert.equal(poseImagePath(wsPose, true), 'img/wavespeed-pose/e8cd9942-a824-4022-a054-09ec0c3030e2.webp')
  // useDepth 存在 recipe 里时同样回落
  assert.equal(poseThumbPath({ ...wsPose, useDepth: true } as PoseItem), 'thumbs/wavespeed-pose/e8cd9942-a824-4022-a054-09ec0c3030e2.webp')
})

test('体系含 WaveSpeed 但 id 不是 ws_ 开头时同样没有深度图', () => {
  const odd = { ...wsPose, id: 'something-else' } as unknown as PoseItem
  assert.equal(hasPoseDepthMap(odd), false)
  assert.equal(poseThumbPath(odd, true), 'thumbs/wavespeed-pose/e8cd9942-a824-4022-a054-09ec0c3030e2.webp')
})

test('原版姿势深度模式仍走 depth 路径，白模模式走原路径', () => {
  assert.equal(hasPoseDepthMap(originalPose), true)
  assert.equal(poseThumbPath(originalPose, true), 'thumbs/depth/pose_0001.webp')
  assert.equal(poseImagePath(originalPose, true), 'img/depth/pose_0001.webp')
  assert.equal(poseThumbPath(originalPose, false), 'thumbs/pose_0001.webp')
  assert.equal(poseImagePath(originalPose, false), 'img/pose_0001.png')
})

test('上传姿势永远走原路径', () => {
  const uploaded = { ...originalPose, source: 'upload' } as unknown as PoseItem
  assert.equal(poseThumbPath(uploaded, true), 'thumbs/pose_0001.webp')
  assert.equal(poseImagePath(uploaded, true), 'img/pose_0001.png')
})
