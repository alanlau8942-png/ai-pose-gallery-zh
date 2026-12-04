import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import { CopyIcon, DicesIcon, LoaderCircleIcon, PersonStandingIcon, ShirtIcon, SparklesIcon, Trash2Icon, UserRoundIcon, XIcon } from 'lucide-react'
import { toast } from '@/lib/notifications'
import { costumesQuery, isDuoPose, portraitsQuery, posesQuery } from '@/api/gallery'
import { hasPoseDepthMap, poseThumbPath, referenceImageUrl } from '@/lib/recipeImages'
import { workflowIdentity } from '@/lib/comfyWorkflowParameters'
import { Button } from '@/components/ui/button'
import { buildRecipePrompt } from '@/services/aiGenerator'
import { useStudio } from '@/store/studioStore'

export function RecipeDock() {
  const { pathname } = useLocation()
  const { recipe, apiConfig, isGenerating, setPortrait, setPortrait2, setCostume, setCostume2, setPose, toggleRecipePoseDepth, clearRecipe, randomizeRecipe } = useStudio()
  const qc = useQueryClient()
  const isDuo = isDuoPose(recipe.pose)
  const extraCount = (recipe.extraImages || []).length
  const workflowImages = apiConfig.activeProvider === 'comfyui' && recipe.workflowImagesIdentity === workflowIdentity(apiConfig.comfyuiParams.workflowJson) ? Object.values(recipe.workflowImages || {}) : []
  const count = [recipe.portrait, isDuo ? recipe.portrait2 : null, recipe.costume, isDuo ? recipe.costume2 : null, recipe.pose].filter(Boolean).length + extraCount + workflowImages.length

  // 在合成台、设置页、指南页隐藏底部悬浮栏，避免与页面内组件重复
  if (pathname.startsWith('/studio') || pathname.startsWith('/settings') || pathname.startsWith('/guide')) {
    return null
  }

  const handleRandom = async () => {
    const [posesRes, costumes, portraits] = await Promise.all([
      qc.ensureQueryData(posesQuery),
      qc.ensureQueryData(costumesQuery),
      qc.ensureQueryData(portraitsQuery),
    ])
    randomizeRecipe({
      poses: posesRes.items,
      costumes,
      portraits,
    })
  }

  const handleCopyPrompt = async () => {
    const text = buildRecipePrompt(recipe, apiConfig.stylePreset, workflowImages)
    await navigator.clipboard.writeText(text)
    toast.success('已复制提示词')
  }

  return (
    <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto mt-4 w-full max-w-5xl [@media(max-height:30rem)]:static">
      <div className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-card/95 p-2 shadow-lg backdrop-blur-md @3xl/main:flex-row @3xl/main:items-center @3xl/main:justify-between sm:px-3.5 sm:py-2.5">
        <div className="grid min-w-0 max-w-full flex-1 grid-cols-3 gap-1.5 sm:gap-2">
          {/* Slot 1: Portrait（双人姿势时下面再挂一个人像 2） */}
          <div className="relative flex min-w-0 flex-col flex-wrap items-start gap-1.5 rounded-xl bg-muted/80 p-1.5 @md/main:flex-row @md/main:items-center sm:gap-2 sm:p-2">
            {recipe.portrait ? (
              <>
                <img
                  src={referenceImageUrl(recipe.portrait.缩略图)}
                  alt={recipe.portrait.标题}
                  className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                />
                <div className="min-w-0 max-w-full flex-1">
                  <div className="truncate text-[11px] font-medium sm:text-xs">{isDuo ? `人像 1 · ${recipe.portrait.发型名称}` : recipe.portrait.发型名称}</div>
                </div>
                <button
                  type="button"
                  aria-label="清除人像 1 参考图"
                  onClick={() => setPortrait(null)}
                  className="absolute top-1 right-1 shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground @md/main:static"
                >
                  <XIcon className="size-3" />
                </button>
              </>
            ) : (
              <Link to="/portraits" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                  <UserRoundIcon className="size-3.5" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">{isDuo ? '人像 1' : '人像'}</span>
              </Link>
            )}
            {isDuo && (
              recipe.portrait2 ? (
                <div className="flex min-w-0 w-full basis-full items-center gap-1.5 border-t border-border/50 pt-1.5">
                  <img
                    src={referenceImageUrl(recipe.portrait2.缩略图)}
                    alt={recipe.portrait2.标题}
                    className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                  />
                  <div className="min-w-0 max-w-full flex-1">
                    <div className="truncate text-[11px] font-medium sm:text-xs">人像 2 · {recipe.portrait2.发型名称}</div>
                  </div>
                  <button
                    type="button"
                    aria-label="清除人像 2 参考图"
                    onClick={() => setPortrait2(null)}
                    className="shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              ) : (
                <Link to="/portraits" className="flex min-w-0 w-full basis-full items-center gap-1.5 border-t border-border/50 pt-1.5 text-muted-foreground hover:text-foreground">
                  <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                    <UserRoundIcon className="size-3.5" />
                  </div>
                  <span className="truncate text-[11px] sm:text-xs">人像 2</span>
                </Link>
              )
            )}
          </div>

          {/* Slot 2: Costume（双人姿势时下面再挂一个服装 2） */}
          <div className="relative flex min-w-0 flex-col flex-wrap items-start gap-1.5 rounded-xl bg-muted/80 p-1.5 @md/main:flex-row @md/main:items-center sm:gap-2 sm:p-2">
            {recipe.costume ? (
              <>
                {recipe.costume.缩略图 ? (
                  <img
                    src={referenceImageUrl(recipe.costume.缩略图)}
                    alt={recipe.costume.服装名称}
                    className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                  />
                ) : (
                  <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                    <ShirtIcon className="size-3.5" />
                  </div>
                )}
                <div className="min-w-0 max-w-full flex-1">
                  <div className="truncate text-[11px] font-medium sm:text-xs">{isDuo ? `服装 1 · ${recipe.costume.服装名称}` : recipe.costume.服装名称}</div>
                </div>
                <button
                  type="button"
                  aria-label="清除服装参考图"
                  onClick={() => setCostume(null)}
                  className="absolute top-1 right-1 shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground @md/main:static"
                >
                  <XIcon className="size-3" />
                </button>
              </>
            ) : (
              <Link to="/costumes" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                  <ShirtIcon className="size-3.5" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">{isDuo ? '服装 1' : '服装'}</span>
              </Link>
            )}
            {isDuo && (
              recipe.costume2 ? (
                <div className="flex min-w-0 w-full basis-full items-center gap-1.5 border-t border-border/50 pt-1.5">
                  {recipe.costume2.缩略图 ? (
                    <img
                      src={referenceImageUrl(recipe.costume2.缩略图)}
                      alt={recipe.costume2.服装名称}
                      className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                    />
                  ) : (
                    <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                      <ShirtIcon className="size-3.5" />
                    </div>
                  )}
                  <div className="min-w-0 max-w-full flex-1">
                    <div className="truncate text-[11px] font-medium sm:text-xs">服装 2 · {recipe.costume2.服装名称}</div>
                  </div>
                  <button
                    type="button"
                    aria-label="清除服装 2 参考图"
                    onClick={() => setCostume2(null)}
                    className="shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" />
                  </button>
                </div>
              ) : (
                <Link to="/costumes" className="flex min-w-0 w-full basis-full items-center gap-1.5 border-t border-border/50 pt-1.5 text-muted-foreground hover:text-foreground">
                  <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                    <ShirtIcon className="size-3.5" />
                  </div>
                  <span className="truncate text-[11px] sm:text-xs">服装 2</span>
                </Link>
              )
            )}
          </div>

          {/* Slot 3: Pose */}
          <div className="relative flex min-w-0 flex-col items-start gap-1.5 rounded-xl bg-muted/80 p-1.5 @md/main:flex-row @md/main:items-center sm:gap-2 sm:p-2">
            {recipe.pose ? (
              <>
                <img
                  src={referenceImageUrl(poseThumbPath(recipe.pose))}
                  alt={recipe.pose.姿势名称}
                  className="h-8 w-7 shrink-0 rounded-md object-cover sm:h-10 sm:w-8"
                />
                <div className="min-w-0 max-w-full flex-1">
                  <div className="truncate text-[11px] font-medium sm:text-xs" title={recipe.pose.姿势名称}>{recipe.pose.姿势名称}</div>
                  {recipe.pose.source !== 'upload' && hasPoseDepthMap(recipe.pose) && (
                    <button
                      type="button"
                      onClick={toggleRecipePoseDepth}
                      className="mt-0.5 inline-flex items-center gap-1 rounded bg-background/80 px-1 py-0.5 text-[10px] leading-none text-muted-foreground hover:text-foreground"
                    >
                      <span className={!recipe.pose.useDepth ? 'font-semibold text-foreground' : ''}>白模</span>
                      <span>/</span>
                      <span className={recipe.pose.useDepth ? 'font-semibold text-primary' : ''}>深度</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="清除姿势参考图"
                  onClick={() => setPose(null)}
                  className="absolute top-1 right-1 shrink-0 rounded-full p-0.5 text-muted-foreground hover:text-foreground @md/main:static"
                >
                  <XIcon className="size-3" />
                </button>
              </>
            ) : (
              <Link to="/poses" className="flex min-w-0 max-w-full flex-1 items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <div className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md bg-background/80 sm:h-10 sm:w-8">
                  <PersonStandingIcon className="size-3.5" />
                </div>
                <span className="truncate text-[11px] sm:text-xs">姿势</span>
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={handleRandom}>
            <DicesIcon className="size-3.5" />
            随机
          </Button>
          {count > 0 && (
            <>
              <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs" aria-label="复制提示词" onClick={handleCopyPrompt}>
                <CopyIcon className="size-3.5" />
                <span className="hidden md:inline">复制词</span>
              </Button>
              <Button variant="ghost" size="icon" className="size-8" aria-label="清空参考图" onClick={clearRecipe}>
                <Trash2Icon className="size-3.5" />
              </Button>
            </>
          )}
          <Button size="sm" className="h-8 px-3 text-xs" asChild>
            <Link to="/studio">
              {isGenerating ? (
                <>
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                  生成中…
                </>
              ) : (
                <>
                  <SparklesIcon className="size-3.5" />
                  合成 ({count})
                </>
              )}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
