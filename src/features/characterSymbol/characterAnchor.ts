import homeStore from '@/features/stores/home'
import settingsStore from '@/features/stores/settings'

/**
 * 画面上のキャラクターの頭の位置（ブラウザの表示座標・px）。
 * x, y は頭のてっぺんの中央、unit は頭のおおよその幅。記号の位置と大きさはこれを基準にする。
 */
export type CharacterHeadAnchor = {
  x: number
  y: number
  unit: number
}

type Rect = { left: number; top: number; width: number; height: number }

/** 表示されている枠の中に、縦横比を保って収めた画像の位置（object-contain と同じ） */
export const containRect = (
  box: Rect,
  mediaWidth: number,
  mediaHeight: number
): Rect => {
  if (!mediaWidth || !mediaHeight || !box.width || !box.height) return box
  const scale = Math.min(box.width / mediaWidth, box.height / mediaHeight)
  const width = mediaWidth * scale
  const height = mediaHeight * scale
  return {
    left: box.left + (box.width - width) / 2,
    top: box.top + (box.height - height) / 2,
    width,
    height,
  }
}

/** Live2D: モデル全体の枠の上端中央を頭のてっぺんとみなす */
export const anchorFromModelBounds = (
  bounds: { x: number; y: number; width: number; height: number },
  canvasRect: Rect,
  canvasWidth: number
): CharacterHeadAnchor | null => {
  if (!bounds.width || !bounds.height || !canvasWidth) return null
  const k = canvasRect.width / canvasWidth
  return {
    x: canvasRect.left + (bounds.x + bounds.width / 2) * k,
    y: canvasRect.top + bounds.y * k,
    unit: Math.min(bounds.width, bounds.height) * 0.38 * k,
  }
}

/** PNGTuber: 動画の絵の上端中央を頭のてっぺんとみなす */
export const anchorFromImageRect = (rect: Rect): CharacterHeadAnchor | null => {
  if (!rect.width || !rect.height) return null
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height * 0.06,
    unit: Math.min(rect.width, rect.height) * 0.3,
  }
}

/** 位置を取れないときの置き場所（画面中央の上の方） */
export const fallbackAnchor = (
  viewportWidth: number,
  viewportHeight: number
): CharacterHeadAnchor => ({
  x: viewportWidth / 2,
  y: viewportHeight * 0.18,
  unit: Math.min(viewportWidth, viewportHeight) * 0.18,
})

const live2dAnchor = (): CharacterHeadAnchor | null => {
  const model = homeStore.getState().live2dViewer
  const canvas = document.querySelector<HTMLCanvasElement>(
    'canvas[data-character-canvas="live2d"]'
  )
  if (!model || !canvas) return null
  try {
    const bounds = model.getBounds()
    return anchorFromModelBounds(
      bounds,
      canvas.getBoundingClientRect(),
      canvas.width
    )
  } catch {
    return null
  }
}

const pngTuberAnchor = (): CharacterHeadAnchor | null => {
  const frame = document.querySelector<HTMLElement>(
    '[data-character-frame="pngtuber"]'
  )
  if (!frame) return null
  const video = frame.querySelector('video')
  return anchorFromImageRect(
    containRect(
      frame.getBoundingClientRect(),
      video?.videoWidth ?? 0,
      video?.videoHeight ?? 0
    )
  )
}

/** 今のモデルの頭の位置。取れなければ null */
export const getCharacterHeadAnchor = (): CharacterHeadAnchor | null => {
  const { modelType } = settingsStore.getState()
  switch (modelType) {
    case 'live2d':
      return live2dAnchor()
    case 'pngtuber':
      return pngTuberAnchor()
    case 'livliv':
      return null
    default:
      return homeStore.getState().viewer.getHeadScreenAnchor?.() ?? null
  }
}
