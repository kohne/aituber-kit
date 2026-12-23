/**
 * 配信画面の演出タグ（`[効果音:拍手]`・`[画像:クリスマスツリー]` など）の除去。
 *
 * 演出そのもの（OBSで画像・動画を出す、効果音を鳴らす）は、応答文を受け取った
 * 外部の進行役（stella-director）が行う。AITuberKitは声・表情・字幕に出さないよう
 * 取り除くだけで、chatLogと応答コールバックの本文にはタグを残す。
 *
 * 書式はstella-directorの effects.py（EFFECT_TAG / _KIND_WORDS）に合わせること。
 */
const KIND_WORDS = [
  '画像',
  'image',
  'img',
  '動画',
  'video',
  'movie',
  '効果音',
  'sound',
  'se',
  '演出',
  'effect',
]

const kinds = KIND_WORDS.join('|')
const kindPrefixes = [
  ...new Set(
    KIND_WORDS.flatMap((word) =>
      Array.from(word, (_, index) => word.slice(0, index + 1))
    )
  ),
].join('|')

const effectTag = new RegExp(
  `\\[\\s*(?:${kinds})\\s*[:：]\\s*[^\\[\\]\\n]{1,40}?\\s*\\]`,
  'giu'
)
// 種類と区切りまで書かれ、閉じかっこがまだ無いタグ
const unclosedTag = `\\[\\s*(?:${kinds})\\s*[:：]\\s*[^\\[\\]\\n]{0,40}\\s*`
const unclosedTagAtEnd = new RegExp(`${unclosedTag}$`, 'iu')
// 続きが届けば演出タグになりうる末尾（`[` だけの場合を含む）
const partialTagAtEnd = new RegExp(
  `(?:${unclosedTag}|\\[\\s*(?:(?:${kinds})\\s*|${kindPrefixes})?)$`,
  'iu'
)

/**
 * 少しずつ届く文から演出タグを取り除く。タグの途中で分かれて届いた末尾は、
 * 演出タグかどうか決まるまで保留する。それ以外の角かっこはそのまま通す。
 *
 * 行頭や空白の直後のタグは、後ろの空白・改行ごと取り除く（タグだけの行が
 * 空行として残り、文の区切りに影響しないようにするため）。
 */
export class EffectTagFilter {
  private pending = ''
  private lastChar = ''
  private skipSpace = false

  push(text: string): string {
    const { output, rest } = this.removeTags(this.pending + text)
    const partial = rest.match(partialTagAtEnd)?.[0] ?? ''
    this.pending = partial
    return output + this.emit(rest.slice(0, rest.length - partial.length))
  }

  /** 保留を確定して初期状態へ戻す。途中で切れた演出タグは捨てる */
  flush(): string {
    const output = this.emit(this.pending.replace(unclosedTagAtEnd, ''))
    this.pending = ''
    this.lastChar = ''
    this.skipSpace = false
    return output
  }

  private removeTags(input: string): { output: string; rest: string } {
    let output = ''
    let position = 0
    for (const match of input.matchAll(effectTag)) {
      output += this.emit(input.slice(position, match.index))
      if (/^\s?$/.test(this.lastChar)) this.skipSpace = true
      position = match.index + match[0].length
    }
    return { output, rest: input.slice(position) }
  }

  private emit(text: string): string {
    const output = this.skipSpace ? text.trimStart() : text
    if (output) {
      this.skipSpace = false
      this.lastChar = output.slice(-1)
    }
    return output
  }
}

/**
 * 表示用に演出タグを取り除く。応答の途中で末尾に見えている書きかけのタグも隠す。
 */
export const stripEffectTags = (text: string): string => {
  const output = new EffectTagFilter().push(text)
  // `[` だけでは演出タグと決められないので、表示では隠さない
  const bracket = text.match(/\[\s*$/)?.[0] ?? ''
  return output + bracket
}
