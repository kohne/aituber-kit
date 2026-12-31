import { useMemo, useRef, useState, type CSSProperties, type Ref } from 'react'
import { useShallow } from 'zustand/react/shallow'

import homeStore from '@/features/stores/home'
import settingsStore from '@/features/stores/settings'
import { ALL_EMOTION_TAGS } from '@/features/messages/messages'
import { createAssistantTextStyles } from '@/features/assistantText/design'
import { useAssistantTextAutoHide } from '@/hooks/useAssistantTextAutoHide'
import { useAssistantTextScroll } from '@/hooks/useAssistantTextScroll'

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const emotionPattern = new RegExp(
  `\\[(${ALL_EMOTION_TAGS.map(escapeRegExp).join('|')})\\]`,
  'gi'
)

const HIDE_TRANSITION = 'opacity 0.5s ease-out, visibility 0.5s'

/** 独自デザインが無効なら undefined（標準の見た目のまま） */
const useCustomStyles = () => {
  const enabled = settingsStore((s) => s.assistantTextCustomDesign)
  const variant = settingsStore((s) => s.assistantTextStyle)
  const design = settingsStore(
    useShallow((s) => ({
      assistantTextFontSize: s.assistantTextFontSize,
      assistantTextColor: s.assistantTextColor,
      assistantTextOutlineWidth: s.assistantTextOutlineWidth,
      assistantTextOutlineColor: s.assistantTextOutlineColor,
      assistantTextBackgroundColor: s.assistantTextBackgroundColor,
      assistantTextBackgroundOpacity: s.assistantTextBackgroundOpacity,
      assistantTextBorderRadius: s.assistantTextBorderRadius,
      assistantTextMaxWidth: s.assistantTextMaxWidth,
      assistantTextBottomOffset: s.assistantTextBottomOffset,
      assistantTextNameColor: s.assistantTextNameColor,
    }))
  )

  return useMemo(
    () => (enabled ? createAssistantTextStyles(design, variant) : undefined),
    [enabled, design, variant]
  )
}

type ScrollProps = {
  messageId: string
  /** 一番上に表示する行 */
  topLine: number
  contentRef: Ref<HTMLDivElement>
}

type ScrollableTextProps = {
  message: string
  /** 行の高さは、leading などとあわせて --line にも入れておく */
  className: string
  style?: CSSProperties
  scroll?: ScrollProps
}

/** 決まった行数だけを見せ、topLine で送る */
const ScrollableText = ({
  message,
  className,
  style,
  scroll,
}: ScrollableTextProps) => {
  const maxLines = settingsStore((s) => s.assistantTextMaxLines)
  const padding = Number(style?.padding ?? 0)

  return (
    <div
      className={`overflow-hidden ${className}`}
      style={{
        ...style,
        maxHeight: `calc(var(--line) * ${maxLines} + ${padding * 2}px)`,
      }}
    >
      <div
        // 別の回答に変わったときは、送った位置から戻る動きを見せない
        key={scroll?.messageId}
        ref={scroll?.contentRef}
        style={{
          transform: scroll?.topLine
            ? `translateY(calc(var(--line) * ${-scroll.topLine}))`
            : undefined,
          transition: 'transform 0.4s ease-out',
        }}
      >
        {message}
      </div>
    </div>
  )
}

type ViewProps = {
  message: string
  hidden?: boolean
  /** 設定画面の見本。画面下に固定せず、その場に表示する */
  preview?: boolean
  scroll?: ScrollProps
}

export const AssistantTextView = ({
  message,
  hidden = false,
  preview = false,
  scroll,
}: ViewProps) => {
  const characterName = settingsStore((s) => s.characterName)
  const showCharacterName = settingsStore((s) => s.showCharacterName)
  const assistantTextStyle = settingsStore((s) => s.assistantTextStyle)
  const showPresetQuestions = settingsStore((s) => s.showPresetQuestions)
  const presetQuestions = settingsStore((s) => s.presetQuestions)
  const customStyles = useCustomStyles()

  // Check if preset questions should be shown AND there are actual questions
  const shouldShowPresetQuestions =
    showPresetQuestions && presetQuestions.length > 0
  const sanitizedMessage = message
    .replace(emotionPattern, '')
    .replace(/\[motion:[^\]]*\]/gi, '')

  const frameStyle: CSSProperties = {
    ...customStyles?.frame,
    ...(preview && {
      position: 'relative',
      marginBottom: 0,
      paddingBottom: assistantTextStyle === 'borderless' ? 24 : 0,
    }),
    ...(hidden && {
      opacity: 0,
      visibility: 'hidden',
      transition: HIDE_TRANSITION,
    }),
  }

  if (assistantTextStyle === 'borderless') {
    return (
      <div
        className={`aurora-scrim pointer-events-none absolute bottom-0 left-0 z-10 w-full px-4 pt-16 ${shouldShowPresetQuestions ? 'pb-[150px] sm:pb-[182px]' : 'pb-[86px] sm:pb-[104px]'}`}
        style={frameStyle}
        aria-hidden={hidden || undefined}
        data-testid={preview ? 'assistant-text-preview' : 'assistant-text'}
      >
        <div
          className="animate-aurora-bubble-in mx-auto flex w-full max-w-[760px] flex-col items-center gap-1.5"
          style={customStyles?.panel}
        >
          {showCharacterName && (
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.34em] text-white/65"
              style={customStyles?.name}
            >
              {characterName}
            </span>
          )}
          <ScrollableText
            message={sanitizedMessage}
            className="text-center text-base font-medium leading-[1.7] text-white [--line:1.7em] [text-shadow:0_2px_12px_rgba(0,0,0,0.6)] sm:text-lg sm:[--line:1.75rem]"
            style={customStyles?.text}
            scroll={scroll}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className={`absolute bottom-0 left-1/2 z-10 flex w-full max-w-[680px] -translate-x-1/2 justify-center px-3 ${shouldShowPresetQuestions ? 'mb-[150px] sm:mb-[182px]' : 'mb-[86px] sm:mb-[104px]'}`}
      style={frameStyle}
      aria-hidden={hidden || undefined}
      data-testid={preview ? 'assistant-text-preview' : 'assistant-text'}
    >
      <div
        className="animate-aurora-bubble-in aurora-glass-bubble flex w-full flex-col items-start gap-1.5 rounded-[20px] px-[22px] pb-4 pt-3.5"
        style={customStyles?.panel}
      >
        {showCharacterName && (
          <span
            className="rounded-full bg-primary px-2.5 py-[3px] text-[11px] font-bold tracking-[0.06em] text-white"
            style={customStyles?.name}
          >
            {characterName}
          </span>
        )}
        <ScrollableText
          message={sanitizedMessage}
          className="text-base font-medium leading-[1.75] text-[var(--aurora-text-strong)] [--line:1.75em]"
          style={customStyles?.text}
          scroll={scroll}
        />
      </div>
    </div>
  )
}

export const AssistantText = ({ message }: { message: string }) => {
  const hideSeconds = settingsStore((s) => s.assistantTextHideSeconds)
  // 同じ文が続けて届いても別の回答として扱えるように、IDも使って区別する
  const messageId = homeStore(
    (s) => s.chatLog.findLast((m) => m.role === 'assistant')?.id ?? ''
  )
  const maxLines = settingsStore((s) => s.assistantTextMaxLines)
  const contentRef = useRef<HTMLDivElement>(null)
  // まだ見せていない行が残っている間は消さない
  const [hasMore, setHasMore] = useState(false)
  const hidden = useAssistantTextAutoHide(
    `${messageId}\n${message}`,
    hideSeconds,
    hasMore
  )
  const topLine = useAssistantTextScroll({
    contentRef,
    messageId,
    visibleLines: maxLines,
    enabled: !hidden,
    onHasMoreChange: setHasMore,
  })

  return (
    <AssistantTextView
      message={message}
      hidden={hidden}
      scroll={{ messageId, topLine, contentRef }}
    />
  )
}
