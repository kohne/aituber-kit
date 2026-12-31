import { useEffect, useState, type RefObject } from 'react'

import { AssistantTextScroller } from '@/features/assistantText/scroller'
import homeStore from '@/features/stores/home'
import settingsStore from '@/features/stores/settings'

const UPDATE_INTERVAL_MS = 200

/** 文字の位置から表示行を調べる関数を作る。まだ表示されていなければ null */
const createLineFinder = (element: HTMLElement) => {
  const node = element.firstChild
  const lineHeight = parseFloat(getComputedStyle(element).lineHeight)
  if (!(node instanceof Text) || !(lineHeight > 0)) return null

  const top = element.getBoundingClientRect().top
  const range = document.createRange()
  return (index: number) => {
    // 行末の空白などは大きさを持たないので、手前の文字の行とみなす
    for (let i = Math.min(index, node.length - 1); i >= 0; i--) {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const rect = range.getClientRects()[0]
      if (rect?.height) {
        return Math.max(
          0,
          Math.floor((rect.top + rect.height / 2 - top) / lineHeight)
        )
      }
    }
    return 0
  }
}

type Params = {
  /** 文字だけを入れた要素 */
  contentRef: RefObject<HTMLElement>
  /** 回答を区別する値。変わると先頭から表示する */
  messageId: string
  /** 欄に入る行数 */
  visibleLines: number
  /** 表示中かどうか。隠れている間は動かさない */
  enabled: boolean
  /** まだ見せていない行が残っているかどうかを知らせる */
  onHasMoreChange: (hasMore: boolean) => void
}

/** 回答欄に入りきらない文字を読み上げに合わせて送り、一番上に表示する行を返す */
export const useAssistantTextScroll = ({
  contentRef,
  messageId,
  visibleLines,
  enabled,
  onHasMoreChange,
}: Params): number => {
  const [position, setPosition] = useState({ messageId, topLine: 0 })

  useEffect(() => {
    if (!enabled) return

    const scroller = new AssistantTextScroller()
    const update = () => {
      const element = contentRef.current
      const lineAt = element && createLineFinder(element)
      if (!lineAt) return

      const { activeSpeech, isSpeaking, chatProcessing } = homeStore.getState()
      const { topLine, hasMore } = scroller.update({
        now: performance.now(),
        text: element.textContent ?? '',
        visibleLines,
        lineAt,
        speech: activeSpeech,
        waiting:
          (isSpeaking || chatProcessing) &&
          settingsStore.getState().selectVoice !== 'none',
      })
      setPosition((prev) =>
        prev.messageId === messageId && prev.topLine === topLine
          ? prev
          : { messageId, topLine }
      )
      onHasMoreChange(hasMore)
    }

    const timer = setInterval(update, UPDATE_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [contentRef, messageId, visibleLines, enabled, onHasMoreChange])

  return position.messageId === messageId ? position.topLine : 0
}
