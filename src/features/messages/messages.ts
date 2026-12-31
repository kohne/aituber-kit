export type Message = {
  id?: string
  role: string // "assistant" | "system" | "user";
  content?:
    | string
    | [{ type: 'text'; text: string }, { type: 'image'; image: string }] // マルチモーダル拡張
  liveTranscript?: { delta: string; start_ms: number; end_ms: number }[]
  audio?: { id: string }
  timestamp?: string
  embedding?: number[] // メモリ機能用のembedding
  userName?: string // YouTubeコメント主名
  thinking?: string // 推論/思考内容（UI表示・永続化用、LLMには送信しない）
}

export const EMOTIONS = [
  'neutral',
  'happy',
  'angry',
  'sad',
  'relaxed',
  'surprised',
] as const
export type EmotionType = (typeof EMOTIONS)[number]

/**
 * EmotionFace だけが解釈する追加の感情タグ。
 * VRM の表情プリセットには無いので VRM / Live2D では無視されるが、
 * 表示テキストからは EMOTIONS と同じように取り除く。
 */
export const EXTRA_EMOTION_TAGS = ['annoyed', 'smug'] as const
export type ExtraEmotionTag = (typeof EXTRA_EMOTION_TAGS)[number]

/** 発話テキストの先頭に付く感情タグとして認識する全ての名前。 */
export const ALL_EMOTION_TAGS = [...EMOTIONS, ...EXTRA_EMOTION_TAGS] as const

export type Talk = {
  emotion: EmotionType
  message: string
  buffer?: ArrayBuffer
  motion?: string
}

export const splitSentence = (text: string): string[] => {
  const splitMessages = text.split(/(?<=[。．！？\n])/g)
  return splitMessages.filter((msg) => msg !== '')
}
