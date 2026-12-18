import {
  buildCharacterSymbolPrompt,
  createEmotionTagPattern,
  DEFAULT_CHARACTER_SYMBOL_FACES,
  parseCharacterSymbolFaces,
  parseCharacterSymbolImages,
  parseEmotionTag,
} from '@/features/characterSymbol/characterSymbolTypes'

describe('parseEmotionTag', () => {
  it('従来の感情タグは表情だけを返す', () => {
    expect(parseEmotionTag('[happy]')).toEqual({ emotion: 'happy' })
    expect(parseEmotionTag('sad')).toEqual({ emotion: 'sad' })
    expect(parseEmotionTag(' [Neutral] ')).toEqual({ emotion: 'neutral' })
  })

  it('記号だけのタグは既定の表情と組み合わせる', () => {
    expect(parseEmotionTag('[idea]')).toEqual({
      emotion: 'happy',
      symbol: 'idea',
    })
    expect(parseEmotionTag('[notice]')).toEqual({
      emotion: 'surprised',
      symbol: 'notice',
    })
    expect(parseEmotionTag('down')).toEqual({ emotion: 'sad', symbol: 'down' })
  })

  it('記号だけのタグは設定の表情を使う', () => {
    expect(
      parseEmotionTag('[idea]', {
        ...DEFAULT_CHARACTER_SYMBOL_FACES,
        idea: 'surprised',
      })
    ).toEqual({ emotion: 'surprised', symbol: 'idea' })
  })

  it('表情と記号の組み合わせを読む（順番・全角プラス・空白を問わない）', () => {
    expect(parseEmotionTag('[surprised+idea]')).toEqual({
      emotion: 'surprised',
      symbol: 'idea',
    })
    expect(parseEmotionTag('[down + sad]')).toEqual({
      emotion: 'sad',
      symbol: 'down',
    })
    expect(parseEmotionTag('[relaxed＋notice]')).toEqual({
      emotion: 'relaxed',
      symbol: 'notice',
    })
  })

  it('追加の記号（笑い・怒り・焦り・照れ・好き）も読む', () => {
    expect(parseEmotionTag('[laugh]')).toEqual({
      emotion: 'happy',
      symbol: 'laugh',
    })
    expect(parseEmotionTag('[anger]')).toEqual({
      emotion: 'angry',
      symbol: 'anger',
    })
    expect(parseEmotionTag('[sweat]')).toEqual({
      emotion: 'surprised',
      symbol: 'sweat',
    })
    expect(parseEmotionTag('[shy]')).toEqual({
      emotion: 'happy',
      symbol: 'shy',
    })
    expect(parseEmotionTag('[love]')).toEqual({
      emotion: 'happy',
      symbol: 'love',
    })
    expect(parseEmotionTag('[relaxed+love]')).toEqual({
      emotion: 'relaxed',
      symbol: 'love',
    })
  })

  it('[angry] は表情だけ、怒りマークは [anger]・[angry+anger]', () => {
    expect(parseEmotionTag('[angry]')).toEqual({ emotion: 'angry' })
    expect(parseEmotionTag('[angry+anger]')).toEqual({
      emotion: 'angry',
      symbol: 'anger',
    })
    expect(parseEmotionTag('[happy+anger]')).toEqual({
      emotion: 'happy',
      symbol: 'anger',
    })
  })

  it('表情の設定に無い記号は既定の表情を使う（記号を増やす前に保存した設定）', () => {
    const oldFaces = {
      idea: 'happy',
      notice: 'surprised',
      down: 'sad',
    } as unknown as typeof DEFAULT_CHARACTER_SYMBOL_FACES
    expect(parseEmotionTag('[sweat]', oldFaces)).toEqual({
      emotion: 'surprised',
      symbol: 'sweat',
    })
  })

  it('知らない語や不正な組み合わせは null', () => {
    expect(parseEmotionTag('')).toBeNull()
    expect(parseEmotionTag('[]')).toBeNull()
    expect(parseEmotionTag('[thinking]')).toBeNull()
    expect(parseEmotionTag('[happy+sad]')).toBeNull()
    expect(parseEmotionTag('[idea+down]')).toBeNull()
    expect(parseEmotionTag('[happy+idea+down]')).toBeNull()
    expect(parseEmotionTag('[happy+light]')).toBeNull()
  })
})

describe('parseCharacterSymbolFaces', () => {
  it('空なら既定値', () => {
    expect(parseCharacterSymbolFaces(undefined)).toEqual(
      DEFAULT_CHARACTER_SYMBOL_FACES
    )
    expect(parseCharacterSymbolFaces('')).toEqual(
      DEFAULT_CHARACTER_SYMBOL_FACES
    )
  })

  it('指定した分だけ上書きし、不正な値は無視する', () => {
    expect(
      parseCharacterSymbolFaces('idea=surprised, down=relaxed, notice=foo, x=y')
    ).toEqual({
      ...DEFAULT_CHARACTER_SYMBOL_FACES,
      idea: 'surprised',
      down: 'relaxed',
    })
  })
})

describe('parseCharacterSymbolImages', () => {
  it('空なら public/symbols の SVG', () => {
    expect(parseCharacterSymbolImages(undefined)).toEqual({
      idea: '/symbols/idea.svg',
      notice: '/symbols/notice.svg',
      down: '/symbols/down.svg',
      laugh: '/symbols/laugh.svg',
      anger: '/symbols/anger.svg',
      sweat: '/symbols/sweat.svg',
      shy: '/symbols/shy.svg',
      love: '/symbols/love.svg',
    })
  })

  it('既定の画像はすべて public/symbols にある', () => {
    const fs = require('fs') as typeof import('fs')
    for (const src of Object.values(parseCharacterSymbolImages(undefined))) {
      expect(fs.existsSync(`public${src}`)).toBe(true)
    }
  })

  it('パスかURLだけを受け付ける', () => {
    expect(
      parseCharacterSymbolImages(
        'idea=/my/idea.png,notice=https://example.com/n.png,down=javascript:alert(1)'
      )
    ).toMatchObject({
      idea: '/my/idea.png',
      notice: 'https://example.com/n.png',
      down: '/symbols/down.svg',
    })
  })
})

describe('buildCharacterSymbolPrompt', () => {
  it('3つの記号と書式・既定の表情を説明する', () => {
    const prompt = buildCharacterSymbolPrompt(DEFAULT_CHARACTER_SYMBOL_FACES)
    expect(prompt).toContain('[idea]')
    expect(prompt).toContain('[notice]')
    expect(prompt).toContain('[down]')
    expect(prompt).toContain('[surprised+idea]')
    expect(prompt).toContain('happy')
    for (const tag of ['[laugh]', '[anger]', '[sweat]', '[shy]', '[love]']) {
      expect(prompt).toContain(tag)
    }
    expect(prompt).toContain('[angry] は表情だけ')
  })
})

describe('createEmotionTagPattern', () => {
  it('表示用に感情タグと記号タグを取り除く', () => {
    const text =
      '[happy]やあ。[idea]思いついた！[sad + down]だめか… [Notice+Surprised]あっ[angry+anger]もう！[shy]えへ'
    expect(text.replace(createEmotionTagPattern(), '')).toBe(
      'やあ。思いついた！だめか… あっもう！えへ'
    )
  })

  it('知らないタグや演出タグは残す', () => {
    const text = '[効果音:拍手][motion:wave][idea+down][anger+love]こんにちは'
    expect(text.replace(createEmotionTagPattern(), '')).toBe(text)
  })

  it('trailingSpace で後ろの空白も取る', () => {
    expect(
      '[idea] ひらめいた'.replace(
        createEmotionTagPattern({ trailingSpace: true }),
        ''
      )
    ).toBe('ひらめいた')
  })
})
