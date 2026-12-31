import type { CSSProperties } from 'react'

/** 回答欄を独自デザインにしたときの値の範囲（設定画面・環境変数・読み込みで共通） */
export const ASSISTANT_TEXT_LIMITS = {
  assistantTextHideSeconds: { min: 0, max: 60 },
  assistantTextMaxLines: { min: 1, max: 12 },
  assistantTextFontSize: { min: 12, max: 72 },
  assistantTextOutlineWidth: { min: 0, max: 8 },
  assistantTextBackgroundOpacity: { min: 0, max: 100 },
  assistantTextBorderRadius: { min: 0, max: 60 },
  assistantTextMaxWidth: { min: 300, max: 1900 },
  assistantTextBottomOffset: { min: 0, max: 1000 },
} as const

export type AssistantTextNumberKey = keyof typeof ASSISTANT_TEXT_LIMITS

export const ASSISTANT_TEXT_DESIGN_DEFAULTS = {
  assistantTextFontSize: 24,
  assistantTextColor: '#ffffff',
  assistantTextOutlineWidth: 0,
  assistantTextOutlineColor: '#000000',
  assistantTextBackgroundColor: '#14182a',
  assistantTextBackgroundOpacity: 70,
  assistantTextBorderRadius: 20,
  assistantTextMaxWidth: 760,
  assistantTextBottomOffset: 104,
  assistantTextNameColor: '#5b6ee1',
}

export type AssistantTextDesign = typeof ASSISTANT_TEXT_DESIGN_DEFAULTS

export const isHexColor = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

export const parseColor = (value: string | undefined, fallback: string) =>
  isHexColor(value) ? value : fallback

export const parseLimitedNumber = (
  key: AssistantTextNumberKey,
  value: string | undefined,
  fallback: number
) => {
  const parsed = value?.trim() ? Number(value) : NaN
  if (!Number.isFinite(parsed)) return fallback
  const { min, max } = ASSISTANT_TEXT_LIMITS[key]
  return Math.min(max, Math.max(min, parsed))
}

const toRgba = (hex: string, alpha: number) => {
  const value = parseInt(hex.slice(1), 16)
  return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

/** 文字の縁取り。OBS の古いブラウザでも出るように、影を円周に並べて作る */
const createOutline = (width: number, color: string) =>
  width <= 0
    ? 'none'
    : Array.from({ length: 16 }, (_, i) => {
        const angle = (Math.PI * 2 * i) / 16
        const x = (Math.cos(angle) * width).toFixed(2)
        const y = (Math.sin(angle) * width).toFixed(2)
        return `${x}px ${y}px 0 ${color}`
      }).join(', ')

export const createAssistantTextStyles = (
  design: AssistantTextDesign,
  variant: 'bubble' | 'borderless'
): Record<'frame' | 'panel' | 'name' | 'text', CSSProperties> => {
  const alpha = design.assistantTextBackgroundOpacity / 100
  const background = toRgba(design.assistantTextBackgroundColor, alpha)
  const outline = design.assistantTextOutlineWidth
  const nameSize = Math.max(11, Math.round(design.assistantTextFontSize / 2))
  const text: CSSProperties = {
    color: design.assistantTextColor,
    fontSize: design.assistantTextFontSize,
    textShadow: createOutline(outline, design.assistantTextOutlineColor),
    // 行数制限のはみ出し防止で縁取りが欠けないようにする
    padding: outline,
  }

  if (variant === 'borderless') {
    return {
      frame: {
        background: `linear-gradient(to top, ${background}, ${toRgba(design.assistantTextBackgroundColor, 0)})`,
        paddingBottom: design.assistantTextBottomOffset,
      },
      panel: { maxWidth: design.assistantTextMaxWidth },
      name: { color: design.assistantTextNameColor, fontSize: nameSize },
      // 標準の行の高さは固定なので、文字の大きさに合わせる
      text: {
        ...text,
        lineHeight: 1.7,
        '--line': '1.7em',
      } as CSSProperties,
    }
  }

  return {
    frame: {
      maxWidth: design.assistantTextMaxWidth,
      marginBottom: design.assistantTextBottomOffset,
    },
    panel: {
      background,
      borderColor: 'transparent',
      borderRadius: design.assistantTextBorderRadius,
      boxShadow: alpha === 0 ? 'none' : undefined,
      // 独自デザインでは背景をぼかさない（描画の負荷も下がる）
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
    name: {
      backgroundColor: design.assistantTextNameColor,
      fontSize: nameSize,
    },
    text,
  }
}
