import {
  AssistantTextScroller,
  type ScrollInput,
} from '@/features/assistantText/scroller'

// 1行10文字、欄は4行
const lineAt = (index: number) => Math.floor(index / 10)
const sentence = (char: string, length: number) => char.repeat(length)

const create = () => {
  const scroller = new AssistantTextScroller()
  return (input: Partial<ScrollInput> & { now: number; text: string }) =>
    scroller.update({
      visibleLines: 4,
      lineAt,
      speech: null,
      waiting: false,
      ...input,
    })
}

describe('AssistantTextScroller', () => {
  it('欄に入るうちは動かさない', () => {
    const update = create()
    const text = sentence('あ', 40)
    expect(update({ now: 0, text, speech: { id: '1', text } })).toEqual({
      topLine: 0,
      hasMore: false,
    })
    expect(update({ now: 60000, text })).toEqual({ topLine: 0, hasMore: false })
  })

  it('文が書き足されるたび、読み始めた文が見えるところまで送る', () => {
    const update = create()
    let text = ''
    const tops = ['あ', 'い', 'う', 'え'].map((char, i) => {
      const spoken = sentence(char, 20)
      text += spoken
      // 書き足されただけでは動かさず、読み始めたら送る
      const before = update({ now: i * 5000, text, waiting: true })
      const after = update({
        now: i * 5000 + 1000,
        text,
        speech: { id: `${i}`, text: spoken },
      })
      return [before.topLine, after.topLine]
    })
    expect(tops).toEqual([
      [0, 0],
      [0, 0],
      [0, 2],
      [2, 4],
    ])
  })

  it('先に全文が届いていても、読んでいる文に合わせる', () => {
    const update = create()
    const parts = ['あ', 'い', 'う', 'え'].map((c) => sentence(c, 20))
    const text = parts.join('')
    const tops = parts.map(
      (spoken, i) =>
        update({ now: i * 3000, text, speech: { id: `${i}`, text: spoken } })
          .topLine
    )
    expect(tops).toEqual([0, 0, 2, 4])
  })

  it('同じ文が繰り返されても、続きの方に合わせる', () => {
    const update = create()
    const spoken = sentence('あ', 30)
    const text = spoken + sentence('い', 30) + spoken
    update({ now: 0, text, speech: { id: '1', text: spoken } })
    update({ now: 1, text, speech: { id: '2', text: sentence('い', 30) } })
    expect(
      update({ now: 2, text, speech: { id: '3', text: spoken } }).topLine
    ).toBe(5)
  })

  it('1文が欄より長ければ、読む速さに合わせて送り、読み終わりに最後まで見せる', () => {
    const update = create()
    const text = sentence('あ', 80)
    const speech = { id: '1', text }
    expect(update({ now: 0, text, speech }).topLine).toBe(0)
    // 7文字/秒なので、5秒で35文字（4行目）
    expect(update({ now: 5000, text, speech })).toEqual({
      topLine: 1,
      hasMore: true,
    })
    // 目安より早く読み終わった
    expect(update({ now: 6000, text })).toEqual({ topLine: 4, hasMore: false })
  })

  it('読み上げがなければ、文字だけで最後まで送る', () => {
    const update = create()
    const text = sentence('あ', 80)
    expect(update({ now: 0, text })).toEqual({ topLine: 0, hasMore: true })
    update({ now: 1500, text })
    expect(update({ now: 6500, text }).topLine).toBe(1)
    expect(update({ now: 14000, text })).toEqual({ topLine: 4, hasMore: false })
  })

  it('音声の生成中は待ち、始まらなければ文字だけで送る', () => {
    const update = create()
    const text = sentence('あ', 80)
    const input = { text, waiting: true }
    update({ now: 0, ...input })
    expect(update({ now: 14900, ...input }).topLine).toBe(0)
    update({ now: 15000, ...input })
    expect(update({ now: 27000, ...input }).topLine).toBe(4)
  })

  it('表示と違う文が読まれても、続きを読んでいるとみなす', () => {
    const update = create()
    const text = sentence('あ', 40) + sentence('A', 20)
    update({ now: 0, text, speech: { id: '1', text: sentence('あ', 40) } })
    expect(
      update({ now: 1, text, speech: { id: '2', text: sentence('エ', 20) } })
        .topLine
    ).toBe(2)
  })
})
