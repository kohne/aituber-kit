import { act, render, screen } from '@testing-library/react'

import CharacterSymbolOverlay, {
  placeCharacterSymbol,
} from '@/components/characterSymbolOverlay'
import {
  characterSymbolStore,
  clearCharacterSymbol,
  showCharacterSymbol,
} from '@/features/characterSymbol/characterSymbolStore'
import {
  anchorFromImageRect,
  anchorFromModelBounds,
  containRect,
  fallbackAnchor,
} from '@/features/characterSymbol/characterAnchor'
import settingsStore from '@/features/stores/settings'
import { CHARACTER_SYMBOLS } from '@/features/characterSymbol/characterSymbolTypes'

describe('placeCharacterSymbol', () => {
  const anchor = { x: 500, y: 200, unit: 100 }
  const base = { scale: 1, offsetX: 0, offsetY: 0, flip: false }

  it('電球は頭の右上に置く', () => {
    const p = placeCharacterSymbol('idea', anchor, base)
    expect(p.size).toBeCloseTo(75)
    expect(p.left + p.size / 2).toBeCloseTo(562)
    expect(p.top + p.size / 2).toBeCloseTo(185)
  })

  it('左右反転と位置・大きさの調整が効く', () => {
    const p = placeCharacterSymbol('notice', anchor, {
      scale: 2,
      offsetX: 0.1,
      offsetY: -0.5,
      flip: true,
    })
    expect(p.size).toBeCloseTo(120)
    expect(p.left + p.size / 2).toBeCloseTo(500 + (-0.66 + 0.1) * 100)
    expect(p.top + p.size / 2).toBeCloseTo(200 + (0.05 - 0.5) * 100)
  })

  it('すべての記号に置き場所がある', () => {
    for (const type of CHARACTER_SYMBOLS) {
      const p = placeCharacterSymbol(type, anchor, base)
      expect(p.size).toBeGreaterThan(0)
      expect(Number.isFinite(p.left) && Number.isFinite(p.top)).toBe(true)
    }
  })

  it('照れの斜線は頬（頭のてっぺんより下）に置く', () => {
    const p = placeCharacterSymbol('shy', anchor, base)
    expect(p.left + p.size / 2).toBeCloseTo(500)
    expect(p.top + p.size / 2).toBeGreaterThan(anchor.y + 0.4 * anchor.unit)
  })

  it('縦線は顔の上半分にかかる', () => {
    const p = placeCharacterSymbol('down', anchor, base)
    expect(p.left + p.size / 2).toBeCloseTo(500)
    expect(p.top + p.size / 2).toBeGreaterThan(anchor.y)
  })
})

describe('characterAnchor', () => {
  it('containRect は縦横比を保って中央に収める', () => {
    expect(
      containRect({ left: 0, top: 0, width: 1000, height: 500 }, 100, 100)
    ).toEqual({
      left: 250,
      top: 0,
      width: 500,
      height: 500,
    })
  })

  it('Live2D のモデル範囲から頭の上を出す', () => {
    const a = anchorFromModelBounds(
      { x: 100, y: 50, width: 200, height: 600 },
      { left: 10, top: 20, width: 500, height: 500 },
      1000
    )!
    // 表示上は半分の大きさ
    expect(a.x).toBeCloseTo(10 + (100 + 100) * 0.5)
    expect(a.y).toBeCloseTo(20 + 50 * 0.5)
    expect(a.unit).toBeGreaterThan(0)
  })

  it('PNGTuber の画像枠から頭の上を出す', () => {
    const a = anchorFromImageRect({
      left: 0,
      top: 100,
      width: 400,
      height: 400,
    })!
    expect(a.x).toBeCloseTo(200)
    expect(a.y).toBeGreaterThan(100)
    expect(a.unit).toBeGreaterThan(0)
  })

  it('位置がわからないときは画面中央の上寄り', () => {
    const a = fallbackAnchor(1000, 800)
    expect(a.x).toBe(500)
    expect(a.y).toBeLessThan(400)
  })
})

describe('characterSymbolStore', () => {
  beforeEach(() => {
    characterSymbolStore.setState({ current: null })
    settingsStore.setState({ characterSymbolEnabled: true })
  })

  it('記号がオフなら出さないが、試すボタン（force）なら出す', () => {
    settingsStore.setState({ characterSymbolEnabled: false })
    showCharacterSymbol('idea')
    expect(characterSymbolStore.getState().current).toBeNull()
    showCharacterSymbol('idea', { force: true })
    expect(characterSymbolStore.getState().current).toMatchObject({
      type: 'idea',
      preview: true,
    })
  })

  it('同じ記号を続けて出すと key が変わる', () => {
    showCharacterSymbol('down')
    const first = characterSymbolStore.getState().current?.key
    showCharacterSymbol('down')
    expect(characterSymbolStore.getState().current?.key).not.toBe(first)
    clearCharacterSymbol()
    expect(characterSymbolStore.getState().current).toBeNull()
  })
})

describe('CharacterSymbolOverlay', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    characterSymbolStore.setState({ current: null })
    settingsStore.setState({
      characterSymbolEnabled: true,
      characterSymbolDurationMs: 1000,
      characterSymbolFlip: false,
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('記号を出して、表示時間のあとで消す', () => {
    render(<CharacterSymbolOverlay />)
    expect(screen.queryByTestId('character-symbol-overlay')).toBeNull()

    act(() => showCharacterSymbol('notice'))
    const overlay = screen.getByTestId('character-symbol-overlay')
    const symbol = overlay.querySelector('[data-symbol="notice"]')
    expect(symbol).not.toBeNull()
    expect(symbol?.className).toContain('character-symbol-enter')
    expect(overlay.querySelector('img')?.getAttribute('src')).toBe(
      '/symbols/notice.svg'
    )

    act(() => {
      jest.advanceTimersByTime(1000)
    })
    expect(
      screen
        .getByTestId('character-symbol-overlay')
        .querySelector('[data-symbol]')?.className
    ).toContain('character-symbol-leave')

    act(() => {
      jest.advanceTimersByTime(300)
    })
    expect(screen.queryByTestId('character-symbol-overlay')).toBeNull()
    expect(characterSymbolStore.getState().current).toBeNull()
  })

  it('次の記号が来たら前の記号の消去タイマーでは消えない', () => {
    render(<CharacterSymbolOverlay />)
    act(() => showCharacterSymbol('idea'))
    act(() => {
      jest.advanceTimersByTime(900)
    })
    act(() => showCharacterSymbol('down'))
    act(() => {
      jest.advanceTimersByTime(500)
    })
    const overlay = screen.getByTestId('character-symbol-overlay')
    expect(overlay.querySelector('[data-symbol="down"]')?.className).toContain(
      'character-symbol-enter'
    )
  })
})
