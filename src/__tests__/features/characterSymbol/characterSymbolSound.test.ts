import fs from 'fs'

import settingsStore from '@/features/stores/settings'
import {
  CHARACTER_SYMBOLS,
  DEFAULT_CHARACTER_SYMBOL_SOUND_VOLUME,
  parseCharacterSymbolSoundVolumes,
  parseCharacterSymbolSounds,
  resolveCharacterSymbolSound,
} from '@/features/characterSymbol/characterSymbolTypes'
import {
  playCharacterSymbolSound,
  stopCharacterSymbolSound,
} from '@/features/characterSymbol/characterSymbolSound'
import {
  characterSymbolStore,
  clearCharacterSymbol,
  showCharacterSymbol,
} from '@/features/characterSymbol/characterSymbolStore'

describe('parseCharacterSymbolSounds', () => {
  it('空なら同梱の音を使い、ファイルはすべて public にある', () => {
    const sounds = parseCharacterSymbolSounds(undefined)
    for (const symbol of CHARACTER_SYMBOLS) {
      expect(sounds[symbol]).toBe(`/symbols/sounds/${symbol}.wav`)
      expect(fs.existsSync(`public${sounds[symbol]}`)).toBe(true)
    }
  })

  it('記号ごとに差し替え・空で鳴らさない・不正なパスは無視', () => {
    const sounds = parseCharacterSymbolSounds(
      'Laugh=/sounds/a.mp3, down=, love=https://example.com/l.ogg, idea=javascript:x, shy=none'
    )
    expect(sounds.laugh).toBe('/sounds/a.mp3')
    expect(sounds.down).toBe('')
    expect(sounds.love).toBe('https://example.com/l.ogg')
    expect(sounds.idea).toBe('/symbols/sounds/idea.wav')
    expect(sounds.shy).toBe('')
  })

  it('none なら全部鳴らさない', () => {
    const sounds = parseCharacterSymbolSounds('none')
    expect(Object.values(sounds).every((s) => s === '')).toBe(true)
  })
})

describe('parseCharacterSymbolSoundVolumes', () => {
  it('既定は 1、指定は 0〜1 に収める', () => {
    expect(
      parseCharacterSymbolSoundVolumes('anger=0.3, love=2, down=-1, idea=x')
    ).toMatchObject({
      anger: 0.3,
      love: 1,
      down: 0,
      idea: 1,
      laugh: 1,
    })
  })
})

describe('resolveCharacterSymbolSound', () => {
  const base = {
    masterVolume: 0.5,
    sounds: parseCharacterSymbolSounds(undefined),
    volumes: parseCharacterSymbolSoundVolumes('anger=0.4'),
  }

  it('全体の音量 × 記号ごとの音量', () => {
    expect(resolveCharacterSymbolSound('anger', base)).toEqual({
      src: '/symbols/sounds/anger.wav',
      volume: 0.2,
    })
    expect(resolveCharacterSymbolSound('idea', base)?.volume).toBe(0.5)
  })

  it('全体か記号の音量が 0、音が空や不正なら鳴らさない', () => {
    expect(
      resolveCharacterSymbolSound('idea', { ...base, masterVolume: 0 })
    ).toBeNull()
    expect(
      resolveCharacterSymbolSound('idea', {
        ...base,
        volumes: { idea: 0 },
      })
    ).toBeNull()
    expect(
      resolveCharacterSymbolSound('idea', { ...base, sounds: { idea: '' } })
    ).toBeNull()
    expect(
      resolveCharacterSymbolSound('idea', {
        ...base,
        sounds: { idea: 'file:///c/x.wav' },
      })
    ).toBeNull()
  })

  it('効果音を足す前の設定（項目なし）は同梱の音と音量 1', () => {
    expect(
      resolveCharacterSymbolSound('love', {
        masterVolume: DEFAULT_CHARACTER_SYMBOL_SOUND_VOLUME,
        sounds: {},
        volumes: {},
      })
    ).toEqual({
      src: '/symbols/sounds/love.wav',
      volume: DEFAULT_CHARACTER_SYMBOL_SOUND_VOLUME,
    })
  })
})

describe('記号の効果音を鳴らす', () => {
  type FakeAudio = {
    src: string
    volume: number
    play: jest.Mock
    pause: jest.Mock
    addEventListener: jest.Mock
  }
  let created: FakeAudio[]
  const originalAudio = global.Audio

  beforeEach(() => {
    created = []
    global.Audio = jest.fn((src: string) => {
      const audio: FakeAudio = {
        src,
        volume: 1,
        play: jest.fn(() => Promise.resolve()),
        pause: jest.fn(),
        addEventListener: jest.fn(),
      }
      created.push(audio)
      return audio
    }) as unknown as typeof Audio
    settingsStore.setState({
      characterSymbolEnabled: true,
      characterSymbolSoundVolume: 0.5,
      characterSymbolSounds: parseCharacterSymbolSounds(
        'laugh=/sounds/laugh.mp3'
      ),
      characterSymbolSoundVolumes:
        parseCharacterSymbolSoundVolumes('laugh=0.6'),
    })
    stopCharacterSymbolSound()
    characterSymbolStore.setState({ current: null })
  })

  afterAll(() => {
    global.Audio = originalAudio
  })

  it('記号を出すと同時に、設定の音と音量で鳴らす', () => {
    showCharacterSymbol('laugh')
    expect(characterSymbolStore.getState().current?.type).toBe('laugh')
    expect(created).toHaveLength(1)
    expect(created[0].src).toBe('/sounds/laugh.mp3')
    expect(created[0].volume).toBeCloseTo(0.3)
    expect(created[0].play).toHaveBeenCalledTimes(1)
  })

  it('次の記号の音を鳴らす前に前の音を止める', () => {
    showCharacterSymbol('laugh')
    showCharacterSymbol('idea')
    expect(created[0].pause).toHaveBeenCalled()
    expect(created[1].src).toBe('/symbols/sounds/idea.wav')
  })

  it('停止（記号を消す）で音も止める', () => {
    showCharacterSymbol('love')
    clearCharacterSymbol()
    expect(created[0].pause).toHaveBeenCalled()
    expect(characterSymbolStore.getState().current).toBeNull()
  })

  it('記号がオフなら鳴らさない。試すボタン（force）なら鳴らす', () => {
    settingsStore.setState({ characterSymbolEnabled: false })
    showCharacterSymbol('anger')
    expect(created).toHaveLength(0)
    showCharacterSymbol('anger', { force: true })
    expect(created).toHaveLength(1)
  })

  it('音量 0 なら鳴らさない', () => {
    settingsStore.setState({ characterSymbolSoundVolume: 0 })
    showCharacterSymbol('idea')
    expect(created).toHaveLength(0)
    expect(characterSymbolStore.getState().current?.type).toBe('idea')
  })

  it('再生が拒否されても止まらない', async () => {
    global.Audio = jest.fn(() => ({
      volume: 1,
      play: jest.fn(() => Promise.reject(new Error('NotAllowedError'))),
      pause: jest.fn(),
      addEventListener: jest.fn(),
    })) as unknown as typeof Audio
    expect(() => playCharacterSymbolSound('sweat')).not.toThrow()
    await Promise.resolve()
  })
})
