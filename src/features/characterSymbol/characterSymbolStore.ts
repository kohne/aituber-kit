import { create } from 'zustand'

import settingsStore from '@/features/stores/settings'
import { CharacterSymbolType } from './characterSymbolTypes'
import {
  playCharacterSymbolSound,
  stopCharacterSymbolSound,
} from './characterSymbolSound'

export type ActiveCharacterSymbol = {
  type: CharacterSymbolType
  /** 同じ記号を続けて出したときにアニメーションをやり直すための番号 */
  key: number
  /** 設定画面の「試す」から出したもの（設定画面の上に重ねて見せる） */
  preview?: boolean
}

type CharacterSymbolState = {
  current: ActiveCharacterSymbol | null
}

let counter = 0

export const characterSymbolStore = create<CharacterSymbolState>(() => ({
  current: null,
}))

/**
 * キャラクターに記号を出し、記号の効果音を鳴らす。設定で記号がオフなら何もしない。
 * force は設定画面の「試す」ボタン用（オフでも出す）。
 */
export const showCharacterSymbol = (
  type: CharacterSymbolType,
  { force = false }: { force?: boolean } = {}
) => {
  if (!force && !settingsStore.getState().characterSymbolEnabled) return
  counter += 1
  characterSymbolStore.setState({
    current: { type, key: counter, ...(force ? { preview: true } : {}) },
  })
  playCharacterSymbolSound(type)
}

/** 出ている記号を消し、効果音も止める（発話の停止時など） */
export const clearCharacterSymbol = () => {
  stopCharacterSymbolSound()
  if (characterSymbolStore.getState().current === null) return
  characterSymbolStore.setState({ current: null })
}
