/** 読み上げの速さの目安（文字/ミリ秒）。1文が欄より長いときと、音声がないときに使う */
const CHARS_PER_MS = 7 / 1000
/** 読み上げが始まらないとき、文字だけで送り始めるまでの時間 */
const SILENT_START_MS = 1500
/** 音声の生成中なら、読み上げが始まるのをこの時間まで待つ */
const WAITING_START_MS = 15000

export type ScrollInput = {
  now: number
  text: string
  /** 欄に入る行数 */
  visibleLines: number
  /** 文字の位置から、それが何行目に表示されているかを返す（0始まり） */
  lineAt: (index: number) => number
  /** 再生中の発話 */
  speech: { id: string; text: string } | null
  /** 音声の生成待ちかどうか */
  waiting: boolean
}

export type ScrollResult = {
  /** 一番上に表示する行 */
  topLine: number
  /** まだ表示していない行が下に残っている */
  hasMore: boolean
}

type Segment = {
  speechId: string | null
  start: number
  end: number
  startedAt: number
}

/**
 * 回答欄に入りきらない文字を、読み上げに合わせて送る位置を決める。
 * 1つの回答につき1つ作り、一定間隔で update を呼ぶ。
 */
export class AssistantTextScroller {
  private topLine = 0
  private segment: Segment | null = null
  /** ここまで読み上げた位置 */
  private cursor = 0
  private silentSince: number | null = null

  update(input: ScrollInput): ScrollResult {
    const { now, visibleLines, lineAt, speech, waiting } = input
    const text = input.text.trimEnd()
    if (!text) return { topLine: 0, hasMore: false }

    const lastLine = lineAt(text.length - 1)
    const maxTopLine = Math.max(0, lastLine - visibleLines + 1)

    if (speech) {
      this.silentSince = null
      if (this.segment?.speechId !== speech.id) {
        this.segment = this.locate(text, speech, now)
        this.cursor = this.segment.end
      }
      this.follow(this.segment, input, false)
    } else {
      if (this.segment?.speechId) {
        // 読み終わった文は、最後の行まで見せる
        this.follow(this.segment, input, true)
        this.segment = null
      }
      this.silentSince ??= now
      const delay = waiting ? WAITING_START_MS : SILENT_START_MS
      if (!this.segment && this.topLine < maxTopLine) {
        if (now - this.silentSince >= delay) {
          this.segment = {
            speechId: null,
            start: Math.min(this.cursor, text.length - 1),
            end: text.length,
            startedAt: now,
          }
        }
      }
      if (this.segment) {
        this.segment.end = text.length
        this.follow(this.segment, input, false)
      }
    }

    // 文字の大きさや横幅が変わって行数が減ったとき
    this.topLine = Math.min(this.topLine, maxTopLine)
    return { topLine: this.topLine, hasMore: this.topLine < maxTopLine }
  }

  private locate(
    text: string,
    speech: { id: string; text: string },
    now: number
  ): Segment {
    const spoken = speech.text.trim()
    let start = text.indexOf(spoken, this.cursor)
    // 読み替えなどで表示と違う文が読まれたときは、続きを読んでいるとみなす
    if (start < 0) start = Math.min(this.cursor, text.length - 1)
    return {
      speechId: speech.id,
      start,
      end: Math.min(text.length, start + Math.max(1, spoken.length)),
      startedAt: now,
    }
  }

  private follow(segment: Segment, input: ScrollInput, finished: boolean) {
    const { now, visibleLines, lineAt } = input
    const startLine = lineAt(segment.start)
    const endLine = lineAt(segment.end - 1)
    const bottomAligned = Math.max(0, endLine - visibleLines + 1)

    if (finished || endLine - startLine < visibleLines) {
      if (startLine < this.topLine && !finished) this.topLine = startLine
      else this.topLine = Math.max(this.topLine, bottomAligned)
      return
    }

    // 1文が欄より長い。読んでいる行の次の行までが見えるように送る
    const read = Math.floor((now - segment.startedAt) * CHARS_PER_MS)
    const readingLine = lineAt(Math.min(segment.start + read, segment.end - 1))
    const target = Math.min(
      bottomAligned,
      Math.max(startLine, readingLine - Math.max(0, visibleLines - 2))
    )
    // 音声がないときは、すでに送った分より前には戻さない
    this.topLine = segment.speechId ? target : Math.max(this.topLine, target)
  }
}
