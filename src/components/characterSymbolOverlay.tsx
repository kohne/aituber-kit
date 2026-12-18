import { useEffect, useRef, useState } from 'react'

import settingsStore from '@/features/stores/settings'
import { characterSymbolStore } from '@/features/characterSymbol/characterSymbolStore'
import {
  CharacterHeadAnchor,
  fallbackAnchor,
  getCharacterHeadAnchor,
} from '@/features/characterSymbol/characterAnchor'
import { CharacterSymbolType } from '@/features/characterSymbol/characterSymbolTypes'

/**
 * 記号ごとの置き場所。頭のてっぺん中央からのずれ（dx: 右向き, dy: 下向き）と大きさを、
 * 頭の幅を 1 とした割合で書く。
 */
export const SYMBOL_LAYOUT: Record<
  CharacterSymbolType,
  { dx: number; dy: number; size: number }
> = {
  idea: { dx: 0.62, dy: -0.15, size: 0.75 }, // 頭の右上に電球
  notice: { dx: 0.66, dy: 0.05, size: 0.6 }, // 頭の右に「！」
  down: { dx: 0, dy: 0.32, size: 0.95 }, // 額から顔の上半分に縦線
  laugh: { dx: 0.66, dy: -0.12, size: 0.7 }, // 頭の右上に音符
  anger: { dx: 0.42, dy: 0.02, size: 0.42 }, // 頭の右上の角に怒りマーク
  sweat: { dx: 0.6, dy: 0.28, size: 0.45 }, // こめかみの横に汗
  shy: { dx: 0, dy: 0.62, size: 0.9 }, // 両頬（画像の左右に赤み）
  love: { dx: 0.64, dy: -0.15, size: 0.65 }, // 頭の右上にハート
}

const LEAVE_MS = 300

export type SymbolPlacement = {
  left: number
  top: number
  size: number
}

/** 頭の位置と設定から、記号の置き場所（左上の座標と一辺の長さ, px）を出す */
export const placeCharacterSymbol = (
  type: CharacterSymbolType,
  anchor: CharacterHeadAnchor,
  options: { scale: number; offsetX: number; offsetY: number; flip: boolean }
): SymbolPlacement => {
  const layout = SYMBOL_LAYOUT[type]
  const size = Math.max(8, anchor.unit * layout.size * options.scale)
  const dx = (options.flip ? -layout.dx : layout.dx) + options.offsetX
  const dy = layout.dy + options.offsetY
  const cx = anchor.x + dx * anchor.unit
  const cy = anchor.y + dy * anchor.unit
  return { left: cx - size / 2, top: cy - size / 2, size }
}

/**
 * キャラクターの頭の横に、閃き・気づき・落ち込みの記号を重ねて出す。
 * モデルの位置や大きさが変わっても追いかけるよう、出ている間は毎フレーム位置を測り直す。
 */
const CharacterSymbolOverlay = () => {
  const current = characterSymbolStore((s) => s.current)
  const images = settingsStore((s) => s.characterSymbolImages)
  const durationMs = settingsStore((s) => s.characterSymbolDurationMs)
  const flip = settingsStore((s) => s.characterSymbolFlip)
  const shown = current
  // 消え始めた記号の key（タイマーの中でだけ更新する）
  const [leavingKey, setLeavingKey] = useState<number | null>(null)
  const leaving = shown !== null && leavingKey === shown.key
  const boxRef = useRef<HTMLDivElement>(null)

  // 出す・消すのタイミング
  useEffect(() => {
    if (!current) return
    const leaveTimer = setTimeout(() => setLeavingKey(current.key), durationMs)
    const endTimer = setTimeout(() => {
      if (characterSymbolStore.getState().current?.key === current.key) {
        characterSymbolStore.setState({ current: null })
      }
    }, durationMs + LEAVE_MS)
    return () => {
      clearTimeout(leaveTimer)
      clearTimeout(endTimer)
    }
  }, [current, durationMs])

  // 出ている間はキャラクターの頭を追いかける
  useEffect(() => {
    if (!shown) return
    let frame = 0
    const follow = () => {
      const box = boxRef.current
      if (box) {
        const ss = settingsStore.getState()
        const anchor =
          getCharacterHeadAnchor() ??
          fallbackAnchor(window.innerWidth, window.innerHeight)
        const p = placeCharacterSymbol(shown.type, anchor, {
          scale: ss.characterSymbolScale,
          offsetX: ss.characterSymbolOffsetX,
          offsetY: ss.characterSymbolOffsetY,
          flip: ss.characterSymbolFlip,
        })
        box.style.transform = `translate(${p.left}px, ${p.top}px)`
        box.style.width = `${p.size}px`
        box.style.height = `${p.size}px`
        box.style.visibility = 'visible'
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [shown])

  if (!shown) return null

  return (
    <div
      className={`pointer-events-none fixed inset-0 overflow-hidden ${
        shown.preview ? 'z-[50]' : 'z-[15]'
      }`}
      aria-hidden="true"
      data-testid="character-symbol-overlay"
    >
      <div
        ref={boxRef}
        className="absolute left-0 top-0"
        style={{ visibility: 'hidden' }}
      >
        <div
          key={shown.key}
          className={`character-symbol h-full w-full ${
            leaving ? 'character-symbol-leave' : 'character-symbol-enter'
          }`}
          data-symbol={shown.type}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[shown.type]}
            alt=""
            draggable={false}
            className="h-full w-full select-none object-contain"
            style={flip ? { transform: 'scaleX(-1)' } : undefined}
          />
        </div>
      </div>
    </div>
  )
}

export default CharacterSymbolOverlay
