import { useEffect, useRef, useState } from 'react'

import homeStore, { type HomeState } from '@/features/stores/home'

/**
 * 音声の生成を待つ上限。生成に失敗すると isSpeaking が true のまま残ることが
 * あるので、これを過ぎても再生が始まらなければ、読み上げはないものとして扱う
 */
const SPEECH_START_TIMEOUT_MS = 30000

type SpeechPhase = 'idle' | 'waiting' | 'playing'

/**
 * isSpeaking は、前の文の後始末で、次の文の音声を生成している間に false に戻る
 * ことがある。まだ読み上げていない回答は、処理中（chatProcessing）の間も待つ
 */
const getSpeechPhase = (state: HomeState, spoken: boolean): SpeechPhase => {
  if (state.activeSpeech) return 'playing'
  return state.isSpeaking || (state.chatProcessing && !spoken)
    ? 'waiting'
    : 'idle'
}

/**
 * 回答欄を一定時間後に隠すかどうかを返す。
 *
 * 時間は、読み上げが終わってから（読み上げがなければ表示してから）数える。
 * 新しい回答（messageKey の変化）が届くと再び表示する。
 *
 * @param messageKey 表示中の回答を区別する値
 * @param seconds 隠すまでの秒数。0 なら隠さない
 * @param paused true の間は隠さない（false になってから数え始める）
 */
export const useAssistantTextAutoHide = (
  messageKey: string,
  seconds: number,
  paused = false
): boolean => {
  // 読み上げを始めた回答
  const spokenKeyRef = useRef<string | null>(null)
  const [hiddenKey, setHiddenKey] = useState<string | null>(null)

  useEffect(() => {
    if (!(seconds > 0)) return

    let timer: ReturnType<typeof setTimeout> | undefined
    let hidden = false
    let phase: SpeechPhase | undefined

    const update = (state: HomeState) => {
      const spoken = spokenKeyRef.current === messageKey
      const nextPhase = getSpeechPhase(state, spoken)
      if (nextPhase === phase) return
      phase = nextPhase

      clearTimeout(timer)
      if (phase === 'playing') {
        // 音声の生成に時間がかかり、読み上げより先に隠れていたら表示し直す。
        // 読み上げ済みの回答は、次の回答の音声が始まっても表示しない
        if (hidden && !spoken) {
          hidden = false
          setHiddenKey(null)
        }
        spokenKeyRef.current = messageKey
      } else if (!hidden && !paused) {
        timer = setTimeout(
          () => {
            hidden = true
            setHiddenKey(messageKey)
          },
          seconds * 1000 + (phase === 'waiting' ? SPEECH_START_TIMEOUT_MS : 0)
        )
      }
    }

    update(homeStore.getState())
    const unsubscribe = homeStore.subscribe(update)

    return () => {
      clearTimeout(timer)
      unsubscribe()
      if (hidden) setHiddenKey(null)
    }
  }, [messageKey, seconds, paused])

  return seconds > 0 && hiddenKey === messageKey
}
