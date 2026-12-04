import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { buildRecipePrompt } from '../src/services/aiGenerator'
import type { RecipeState } from '../src/types/gallery'

// 双人服装槽 costume2 的提示词回归测试（2026-11-24 修「双人男性没有衣服」bug 时加）。
// 2026-11-24 白模关节防护：姿势条款加了关节白色贴片防护（白模/深度图/上传四分支），
// 因此单人提示词的姿势条款随之更新（其余条款与改动前一字相同）；双人必须按人分开写服装、写明性别。
// 2026-11-25 身体结构防护：姿势条款 guard 之后加了肢体结构防护（单人短句、双人「各归各人」），
// 白斑防护原样保留；单人提示词的姿势条款再随之更新（其余条款仍与改动前一字相同）。
// 2026-11-25 姿势服从：姿势条款开头改成「必须严格按图摆出这个姿势」作首要指令，白斑与结构防护只作后面的约束
// （否定句放前面会让模型回避姿势图：00:05 第三次生成「双腿搭肩俯身压上」直接丢了，变成普通合影站姿）；
// 姿势条款开头因此再变，其余条款仍与改动前一字相同。
// 2026-11-25 白斑防护改正面表述：修白斑之前姿势是对的、只有白贴片，修了白斑之后六次生成每次坏法
// 都不一样，否定句太重（「绝不能」「不能有」「不能带」）疑似冲淡了姿势服从；白斑防护改成只说正面要求
// （关节处是真实的皮肤、自然肤色和质感），服从打头、结构防护、真人收尾都保留；
// 姿势条款因此再变，其余条款仍与改动前一字相同。
// 2026-11-25 退回修白斑之前：一步一步排查的第一步，姿势条款恢复成 11 月 21 日备份里的旧写法，
// 白斑防护、肢体防护、「必须严格按图摆出」打头全部删掉，只留「图只是动作示意」；其余条款一字不动，
// 测试期望按退回后的状态改（防护句不存在了，相关断言也相应改掉，不留断言不存在内容的测试）。

const femalePortrait = { id: 'f71f980dde3', 分区: '正脸参考', 发长: '短发', 发型名称: '波波头', 标题: '波波头・深棕', 宽: 1122, 高: 1402, 字节数: 1, 精选: false, 热门: true, 缩略图: 'thumbs/portrait/f71f980dde3.webp', 原图: 'img/portrait/f71f980dde3.webp', 检索: '' } as unknown as RecipeState['portrait']
const malePortrait = { id: 'custom_character_import_20261108_soft_bright_male', 分区: '男性参考', 发长: '短发', 发型名称: '男士短发・凌乱', 标题: '柔和提亮的男士肖像', 宽: 1122, 高: 1402, 字节数: 1, 精选: false, 热门: false, 缩略图: 'thumbs/portrait/m.webp', 原图: 'img/portrait/m.webp', 检索: '' } as unknown as RecipeState['portrait']
const femaleCostume = { id: 'c1', 分类: '内衣・睡衣', 服装名称: '荷叶边吊带衫', 标签: ['荷叶边'], 关键词: 'ruffled camisole lace', 缩略图: 'thumbs/costume/c1.webp', 预览图: 'img/costume/c1.webp', 原图: 'img/costume/c1.webp', 检索: '' } as unknown as RecipeState['costume']
const maleCostume = { id: 'custom_costume_male_001', 分类: '男士穿搭', 服装名称: '男士黑色礼服套装', 标签: ['黑色', '礼服'], 关键词: 'male black formal suit', 缩略图: 'thumbs/costume/m1.webp', 预览图: 'img/costume/m1.webp', 原图: 'img/costume/m1.webp', 检索: '' } as unknown as RecipeState['costume']
// 新增的男士底裤条目：库里没有配图，三个图片字段都是空字符串。
const underwear = { id: 'custom_costume_male_underwear_001', 分类: '男士穿搭', 服装名称: '男士底裤・仅一条内裤', 标签: ['男士', '底裤', '平角内裤', '仅一条内裤', '赤裸上身', '贴身'], 关键词: "male photographic men's boxer briefs only one pair of underwear bare chest topless no shirt no pants adult male underwear product photo no person", 缩略图: '', 预览图: '', 原图: '', 检索: '' } as unknown as RecipeState['costume']
const duoPose = { id: 'pair60_P018_front', 体系: '双人缠绵', 姿势编号: 'P018', 分类: '骑乘位', 姿势名称: '背向・坐于腰上', 角度: '正面', 缩略图: 'thumbs/pair60.webp', 原图: 'img/pair60.png', 检索: '' } as unknown as RecipeState['pose']
const singlePose = { id: 's1', 体系: '全身单人・标准系', 姿势编号: 'S001', 分类: '站姿', 姿势名称: '自然站立', 角度: '正面', 缩略图: 'thumbs/s1.webp', 原图: 'img/s1.png', 检索: '' } as unknown as RecipeState['pose']

const duoMixed = { portrait: femalePortrait, portrait2: malePortrait, costume: femaleCostume, costume2: maleCostume, pose: duoPose, extraImages: [] } as unknown as RecipeState
const duoUnderwear = { portrait: femalePortrait, portrait2: malePortrait, costume: femaleCostume, costume2: underwear, pose: duoPose, extraImages: [] } as unknown as RecipeState
const duoOneCostume = { portrait: femalePortrait, portrait2: malePortrait, costume: femaleCostume, costume2: null, pose: duoPose, extraImages: [] } as unknown as RecipeState
const single = { portrait: femalePortrait, portrait2: null, costume: femaleCostume, costume2: null, pose: singlePose, extraImages: [] } as unknown as RecipeState
const singleUnderwear = { portrait: malePortrait, portrait2: null, costume: underwear, costume2: null, pose: singlePose, extraImages: [] } as unknown as RecipeState
const singleDepth = { ...single, pose: { ...singlePose, useDepth: true } } as unknown as RecipeState
const singleUploadPose = { ...single, pose: { ...singlePose, source: 'upload' } } as unknown as RecipeState
const duoDepth = { ...duoMixed, pose: { ...duoPose, useDepth: true } } as unknown as RecipeState
const duoUploadPose = { ...duoMixed, pose: { ...duoPose, source: 'upload' } } as unknown as RecipeState

test('双人混合：两人各有服装条款、性别写明、男性发型简短正确', () => {
  const prompt = buildRecipePrompt(duoMixed, 'realistic', [])
  assert.ok(prompt.startsWith('请根据提供的 3 张参考图，'), '双人仍只送 3 张图')
  assert.ok(prompt.includes('• 人物 1（女性）：图1中的人物，保持其脸型、五官、发型（波波头・深棕）和发色一致'), '人物 1 为女性，发型为标题')
  assert.ok(prompt.includes('穿着下方“服装 1”条款所述的服装。'), '人物 1 引用服装 1')
  assert.ok(prompt.includes('• 人物 2（男性）：图2中的人物，保持其脸型、五官、发型（男士短发・凌乱）和发色一致'), '人物 2 为男性，发型是短发型名')
  assert.ok(!prompt.includes('柔和提亮'), '男性标题不得残留在提示词里')
  assert.ok(prompt.includes('穿着下方“服装 2”条款所述的服装。'), '人物 2 引用服装 2')
  assert.ok(prompt.includes('• 双人对应：图1是人物 1（女性）、图2是人物 2（男性）'), '双人对应条款带性别')
  assert.ok(prompt.includes('• 服装 1：人物 1穿着参考服装（参考名称：荷叶边吊带衫，关键词：ruffled camisole lace）'), '服装 1 是女装')
  assert.ok(prompt.includes('• 服装 2：人物 2穿着参考服装（参考名称：男士黑色礼服套装，关键词：male black formal suit）'), '服装 2 是男装')
  assert.ok(!prompt.includes('两人穿着参考服装'), '共用服装条款已删除')
})

test('双人只填服装 1：人物 2 保留原有服装，不出现服装 2 条款', () => {
  const prompt = buildRecipePrompt(duoOneCostume, 'realistic', [])
  assert.ok(prompt.includes('• 服装 1：人物 1穿着参考服装（参考名称：荷叶边吊带衫'), '服装 1 仍在')
  assert.ok(!prompt.includes('服装 2'), '没有服装 2 条款')
  assert.ok(prompt.includes('保留图2人物原有可见服装与配饰，不复制姿势参考图的服装或白模外观。'), '人物 2 保留原有服装')
})

test('双人服装 2 选男士底裤：仅穿底裤、上身赤裸，性别仍是男性', () => {
  const prompt = buildRecipePrompt(duoUnderwear, 'realistic', [])
  assert.ok(prompt.includes('• 人物 2（男性）：图2中的人物'), '人物 2 性别仍是男性')
  assert.ok(prompt.includes('• 服装 2：人物 2穿着参考服装（参考名称：男士底裤・仅一条内裤，关键词：male photographic men\'s boxer briefs only one pair of underwear bare chest topless no shirt no pants'), '服装 2 是仅一条底裤，关键词带 bare chest')
  assert.ok(prompt.includes('• 服装 1：人物 1穿着参考服装（参考名称：荷叶边吊带衫'), '服装 1 的女装条款没被串换')
})

// 单人提示词全文（女人像 + 女装 + 单人姿势）：2026-11-25 姿势条款退回修白斑之前的旧写法，其余条款与改动前一字相同。
const expectedSingle = [
  '请根据提供的 3 张参考图，生成一张完整的真实人物照片：',
  '• 人物：图1中的人物，保持其脸型、五官、发型（波波头・深棕）和发色一致。人物的肤色必须与图一人物一致，所有裸露皮肤（包括服装镂空处露出的皮肤）必须与脸部肤色统一，统一后的肤色与质感按风格要求呈现。',
  '• 服装：让人物穿上图2中展示的整套服装和配饰（参考名称：荷叶边吊带衫），每件单品的颜色、款式、面料与配饰都以图2为准，名称仅作辅助说明。',
  '• 姿势：按照图3中人体模型的动作和镜头角度摆姿势（自然站立，正面）；图3只是动作示意，最终画面中的人物是真人，皮肤真实自然，穿着图2的服装。',
  '• 风格：写实商业摄影级质感，85mm 人像镜头，自然柔和光影，真实肌肤纹理与织物细节，8k 高清画质。 人物比例协调，手部与五官自然，光影统一。',
  '画面中没有任何文字、标志或水印。',
].join('\n')

test('单人有图服装：提示词与改动前一字相同', () => {
  assert.equal(buildRecipePrompt(single, 'realistic', []), expectedSingle)
})

test('单人选无图底裤：纯文字服装条款，姿势仍为图2，不悬空引用图2服装', () => {
  const prompt = buildRecipePrompt(singleUnderwear, 'realistic', [])
  assert.ok(prompt.startsWith('请根据提供的 2 张参考图，'), '无图服装不占图序号，只送人像+姿势')
  assert.ok(prompt.includes('• 服装：让人物穿上参考服装（参考名称：男士底裤・仅一条内裤，关键词：male photographic men\'s boxer briefs only one pair of underwear bare chest topless no shirt no pants'), '纯文字条款，按名称+关键词')
  assert.ok(!prompt.includes('图2中展示的整套服装'), '不引用不存在的图2服装')
  assert.ok(!prompt.includes('穿着图2的服装'), '姿势条款不悬空引用图2服装')
  assert.ok(prompt.includes('按照图2中人体模型的动作和镜头角度摆姿势（自然站立，正面）；图2只是动作示意'), '姿势是图2，退回旧写法')
  assert.ok(prompt.includes('发型（男士短发・凌乱）'), '男性单人发型也用短发型名')
})

// 姿势条款已退回修白斑之前（2026-11-25，一步一步排查的第一步）：
// 白斑防护、肢体防护、「必须严格按图摆出」打头全部删掉，恢复成 11 月 21 日备份里的旧写法；
// 旧写法不区分白模/深度图，上传分支只说「仅参考姿势与构图」。
// 以下断言按退回后的状态写：姿势条款就是旧写法全文，不含任何防护句。
const removedPhrases = [
  '必须严格按图',
  '关节处和全身皮肤都是真实的皮肤',
  '各归各人',
  '不许出现多余的肢体',
  '绝不能',
  '白色贴片',
]

const oldPoseLineSingle = '• 姿势：按照图3中人体模型的动作和镜头角度摆姿势（自然站立，正面）；图3只是动作示意，最终画面中的人物是真人，皮肤真实自然，穿着图2的服装。'
const oldPoseLineSingleUpload = '• 姿势：按照图3中的人物动作和镜头角度摆姿势；仅参考姿势与构图，不复制图3人物的外观与服装，最终画面中的人物是真人，皮肤真实自然，穿着图2的服装。'
const oldPoseLineDuo = '• 姿势：按照图3中人体模型的动作和镜头角度摆姿势（背向・坐于腰上，正面）；图3只是动作示意，最终画面中的人物是真人，皮肤真实自然。'
const oldPoseLineDuoUpload = '• 姿势：按照图3中的人物动作和镜头角度摆姿势；仅参考姿势与构图，不复制图3人物的外观与服装，最终画面中的人物是真人，皮肤真实自然。'

const poseLineOf = (recipe: RecipeState) => buildRecipePrompt(recipe, 'realistic', []).split('\n').find((line) => line.startsWith('• 姿势：'))!

const assertNoGuardPhrases = (poseLine: string) => {
  for (const phrase of removedPhrases) assert.ok(!poseLine.includes(phrase), `退回后姿势条款不应含「${phrase}」`)
}

test('姿势条款已退回修白斑之前：白模单人/双人都是旧写法，无防护句', () => {
  assert.equal(poseLineOf(single), oldPoseLineSingle)
  assert.equal(poseLineOf(duoMixed), oldPoseLineDuo)
  assertNoGuardPhrases(poseLineOf(single))
  assertNoGuardPhrases(poseLineOf(duoMixed))
})

test('姿势深度图：旧写法不区分深度图/白模', () => {
  assert.equal(poseLineOf(singleDepth), oldPoseLineSingle)
  assert.equal(poseLineOf(duoDepth), oldPoseLineDuo)
  assertNoGuardPhrases(poseLineOf(singleDepth))
  assertNoGuardPhrases(poseLineOf(duoDepth))
})

test('姿势上传：旧写法上传分支', () => {
  assert.equal(poseLineOf(singleUploadPose), oldPoseLineSingleUpload)
  assert.equal(poseLineOf(duoUploadPose), oldPoseLineDuoUpload)
  assertNoGuardPhrases(poseLineOf(singleUploadPose))
  assertNoGuardPhrases(poseLineOf(duoUploadPose))
})

test('数据：20 条男性人像发型名全是短男士发型名，无标题残留', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const portraits = JSON.parse(readFileSync(join(root, 'data/portrait-zh.json'), 'utf-8')) as Array<Record<string, string>>
  const males = portraits.filter((p) => p['分区'] === '男性参考')
  // 2026-12-04 WaveSpeed 合并后：原 20 条 custom 男性人像 + 107 条 WaveSpeed 男士人像
  assert.equal(males.length, 127)
  const customMales = males.filter((p) => p.id.startsWith('custom_character_'))
  assert.equal(customMales.length, 20)
  const names = customMales.map((p) => p['发型名称'])
  assert.equal(new Set(names).size, 20, '20 个发型名互不相同')
  for (const p of customMales) {
    assert.ok(p['发型名称'].startsWith('男士'), `${p.id} 发型名应以“男士”开头`)
    assert.notEqual(p['发型名称'], p['标题'], `${p.id} 发型名不得等于标题`)
    assert.ok(p['检索'].includes(p['发型名称']), `${p.id} 检索应含新发型名`)
  }
  const expected = ['男士短发・凌乱', '男士自然中分', '男士黑发中分', '男士湿发卷发', '男士栗棕短发・侧分', '男士短发・后梳', '男士短卷发・渐短', '男士短发・层次', '男士短碎发', '男士短密卷发', '男士短卷发・浓密', '男士棕色短发・侧分', '男士短发・蓬松', '男士金色短发・侧分', '男士清爽短发', '男士温柔中分', '男士寸头', '男士商务短发', '男士卷发', '男士长发']
  assert.deepEqual([...names].sort(), [...expected].sort())
})

test('数据：男士底裤条目已移除（无配图、三个图片字段全空，2026-12-03 F-02），meta 计数 1720/123', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const costumes = JSON.parse(readFileSync(join(root, 'data/costume-zh.json'), 'utf-8')) as Array<Record<string, unknown>>
  assert.equal(costumes.length, 1720) // 2026-12-04：1420（F-02 后）+ 300 WaveSpeed
  const entry = costumes.find((c) => c.id === 'custom_costume_male_underwear_001') as Record<string, unknown> | undefined
  assert.equal(entry, undefined, '底裤条目已移除（图在三份本地备份与服务器上都找不到，无图可补）')
  const meta = JSON.parse(readFileSync(join(root, 'data/costume-meta-zh.json'), 'utf-8')) as { total: number; 各分类数量: Record<string, number> }
  assert.equal(meta.total, 1720) // 2026-12-04：1420（F-02 后）+ 300 WaveSpeed
  assert.equal(meta['各分类数量']['男士穿搭'], 123) // 2026-12-04 整理：顶层只剩男士/女士穿搭，男士 13 定制 + 110 WaveSpeed = 123
})
