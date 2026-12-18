import settingsStore from '@/features/stores/settings'
import {
  CharacterSymbolType,
  resolveCharacterSymbolSound,
} from './characterSymbolTypes'

let playing: HTMLAudioElement | null = null

/**
 * 記号に合わせて効果音を鳴らす。記号を出すのと同じ瞬間（発話の再生開始）に呼ぶ。
 * 同じページから鳴らすので、キャラクターの声と同じ出力（OBS ならブラウザソースの音声）に乗る。
 * 前の効果音が鳴っていれば止めてから鳴らす。
 */
export const playCharacterSymbolSound = (type: CharacterSymbolType) => {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return
  const state = settingsStore.getState()
  const sound = resolveCharacterSymbolSound(type, {
    masterVolume: state.characterSymbolSoundVolume,
    sounds: state.characterSymbolSounds ?? {},
    volumes: state.characterSymbolSoundVolumes ?? {},
  })
  stopCharacterSymbolSound()
  if (!sound) return
  const audio = new Audio(sound.src)
  audio.volume = sound.volume
  playing = audio
  const release = () => {
    if (playing === audio) playing = null
  }
  audio.addEventListener('ended', release)
  try {
    const result = audio.play()
    // 自動再生の制限や読めないファイルでは鳴らさないだけにする
    if (result && typeof result.catch === 'function') result.catch(release)
  } catch {
    release()
  }
}

/** 鳴っている効果音を止める（停止ボタンなど） */
export const stopCharacterSymbolSound = () => {
  const audio = playing
  playing = null
  if (!audio) return
  try {
    audio.pause()
  } catch {
    // 止められなくても続ける
  }
}
