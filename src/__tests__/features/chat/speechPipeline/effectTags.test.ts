import {
  EffectTagFilter,
  stripEffectTags,
} from '@/features/chat/speechPipeline/effectTags'
import { SpeechSegmenter } from '@/features/chat/speechPipeline/speechSegmenter'
import { SegmenterEvent } from '@/features/chat/speechPipeline/types'

const filterAll = (chunks: string[]) => {
  const filter = new EffectTagFilter()
  return chunks.map((chunk) => filter.push(chunk)).join('') + filter.flush()
}

const segment = (chunks: string[]) => {
  const segmenter = new SpeechSegmenter({ filterLinksForSpeech: true })
  const events: SegmenterEvent[] = []
  for (const chunk of chunks) events.push(...segmenter.push(chunk))
  events.push(...segmenter.flush())
  return {
    speech: events.flatMap((event) =>
      event.kind === 'speech'
        ? [
            {
              text: event.text,
              emotionTag: event.emotionTag,
              explicit: event.emotionTagExplicit,
              ...(event.motionTag ? { motionTag: event.motionTag } : {}),
            },
          ]
        : []
    ),
    display: events
      .map((event) => (event.kind === 'display' ? event.text : ''))
      .join(''),
    code: events.flatMap((event) =>
      event.kind === 'code' ? [event.content] : []
    ),
  }
}

describe('EffectTagFilter', () => {
  it.each([
    '[効果音:拍手]',
    '[画像:クリスマスツリー]',
    '[動画:流れ星]',
    '[演出:きらきら]',
    '[画像：クリスマスツリー]',
    '[ 効果音 : 拍手 ]',
    '[SE:clap]',
    '[Sound:clap]',
    '[image:christmas tree]',
    '[img:tree]',
    '[video:star]',
    '[movie:star]',
    '[effect:sparkle]',
    '[画像:消す]',
  ])('演出タグ %s を取り除く', (tag) => {
    expect(filterAll([`前${tag}後`])).toBe('前後')
    expect(filterAll(Array.from(`前${tag}後`))).toBe('前後')
  })

  it.each([
    '[happy]',
    '[happy+idea]',
    '[idea]',
    '[motion:cheer]',
    '[注]',
    '[画像]',
    '[効果音 拍手]',
    '[画像:]',
    '[第1話:旅立ち]',
    '[sedan:赤い車]',
    `[画像:${'あ'.repeat(41)}]`,
    '【効果音:拍手】',
    '配列は[1, 2]です。',
  ])('それ以外の角かっこ %s はそのまま通す', (text) => {
    expect(filterAll([`前${text}後`])).toBe(`前${text}後`)
    expect(filterAll(Array.from(`前${text}後`))).toBe(`前${text}後`)
  })

  it('どこで分かれて届いても結果が変わらない', () => {
    const text =
      '[happy][効果音:拍手]やったー！[se:clap]\n次は[画像：ツリー]の話[注]。[sad]またね[動画:消す]'
    const whole = filterAll([text])
    expect(whole).toBe('[happy]やったー！\n次はの話[注]。[sad]またね')
    for (let first = 0; first <= text.length; first += 1) {
      for (let second = first; second <= text.length; second += 1) {
        expect(
          filterAll([
            text.slice(0, first),
            text.slice(first, second),
            text.slice(second),
          ])
        ).toBe(whole)
      }
    }
  })

  it('演出タグにならないと分かった時点で保留を解く', () => {
    const filter = new EffectTagFilter()
    expect(filter.push('今日は[')).toBe('今日は')
    expect(filter.push('s')).toBe('')
    expect(filter.push('ad')).toBe('[sad')
    expect(filter.push(']雨。')).toBe(']雨。')
  })

  it('途中で切れた演出タグは捨て、ほかの書きかけは残す', () => {
    expect(filterAll(['またね。[効果音:拍'])).toBe('またね。')
    expect(filterAll(['またね。['])).toBe('またね。[')
    expect(filterAll(['またね。[sa'])).toBe('またね。[sa')
  })

  it('タグだけの行は空行を残さない', () => {
    expect(filterAll(['[効果音:拍手]\nやったー！'])).toBe('やったー！')
    expect(filterAll(['やったー！\n[効果音:拍手]\n次だよ。'])).toBe(
      'やったー！\n次だよ。'
    )
  })
})

describe('SpeechSegmenter の演出タグ', () => {
  it.each([
    [
      '[happy][効果音:拍手]やったー！',
      [{ text: 'やったー！', emotionTag: '[happy]', explicit: true }],
    ],
    [
      '[happy]わあ、ありがとう！[効果音:拍手]みんな、だいすき！',
      [
        { text: 'わあ、ありがとう！', emotionTag: '[happy]', explicit: true },
        { text: 'みんな、だいすき！', emotionTag: '[happy]', explicit: false },
      ],
    ],
    [
      '今日は[画像:クリスマスツリー]ツリーの話だよ。',
      [
        {
          text: '今日はツリーの話だよ。',
          emotionTag: '',
          explicit: false,
        },
      ],
    ],
    [
      '[効果音:拍手][surprised+idea]あっ！[画像:ツリー][motion:cheer]見て見て！',
      [
        { text: 'あっ！', emotionTag: '[surprised+idea]', explicit: true },
        {
          text: '見て見て！',
          emotionTag: '[surprised+idea]',
          explicit: false,
          motionTag: 'cheer',
        },
      ],
    ],
  ])('%s', (text, expected) => {
    for (const chunks of [[text], Array.from(text)]) {
      const result = segment(chunks)
      expect(result.speech).toEqual(expected)
      // 進行役に返す本文には演出タグを残す
      expect(result.display).toBe(text)
    }
  })

  it('演出タグだけの応答は発話しない', () => {
    expect(segment(['[効果音:拍手]']).speech).toEqual([])
  })

  it('コードブロックの前後でも取り除き、コードの中身は変えない', () => {
    const result = segment([
      'これだよ[画像:ツリー]```js\nconst a = "[se:x]"\n```[効果音:拍手]できた！',
    ])
    expect(result.speech.map(({ text }) => text)).toEqual([
      'これだよ',
      'できた！',
    ])
    expect(result.code).toEqual(['const a = "[se:x]"\n'])
  })

  it('演出タグの無い文の区切り方は変わらない', () => {
    const text = '[happy]今日は[注]いい天気。[sad]明日は雨、らしいよ。'
    expect(segment(Array.from(text)).speech).toEqual([
      { text: '今日は', emotionTag: '[happy]', explicit: true },
      { text: 'いい天気。', emotionTag: '[注]', explicit: true },
      { text: '明日は雨、らしいよ。', emotionTag: '[sad]', explicit: true },
    ])
  })
})

describe('stripEffectTags', () => {
  it('表示から演出タグを取り除き、感情タグは残す', () => {
    expect(stripEffectTags('[happy][効果音:拍手]やったー！')).toBe(
      '[happy]やったー！'
    )
  })

  it('応答の途中の書きかけのタグを隠す', () => {
    const text = 'やったー！[効果音:拍手]'
    for (
      let length = 'やったー！['.length + 1;
      length <= text.length;
      length += 1
    ) {
      expect(stripEffectTags(text.slice(0, length))).toBe('やったー！')
    }
    expect(stripEffectTags('配列は[')).toBe('配列は[')
  })
})
