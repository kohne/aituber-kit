import {
  createSpeechDispatcher,
  __resetLatestResponseSessionId,
} from '@/features/chat/speechPipeline/speechDispatcher'
import { speakCharacter } from '@/features/messages/speakCharacter'
import homeStore from '@/features/stores/home'
import settingsStore from '@/features/stores/settings'
import { DEFAULT_CHARACTER_SYMBOL_FACES } from '@/features/characterSymbol/characterSymbolTypes'

jest.mock('@/features/messages/speakCharacter', () => ({
  speakCharacter: jest.fn(),
}))

jest.mock('@/features/messages/characterRenderer', () => ({
  getCharacterRenderer: jest.fn(() => ({
    speak: jest.fn(),
    stopSpeaking: jest.fn(),
    resetToIdle: jest.fn(),
  })),
}))

jest.mock('@/features/stores/home', () => ({
  getState: jest.fn(),
  setState: jest.fn(),
}))

const mockHomeState = {
  isSpeaking: false,
  slideMessages: [] as string[],
  incrementChatProcessingCount: jest.fn(),
  decrementChatProcessingCount: jest.fn(),
}

const speech = (text: string, emotionTag: string, explicit?: boolean) =>
  ({
    kind: 'speech',
    text,
    emotionTag,
    ...(explicit === undefined ? {} : { emotionTagExplicit: explicit }),
  }) as const

const talkOf = (index: number) =>
  (speakCharacter as jest.Mock).mock.calls[index][1]

describe('speechDispatcher の記号タグ', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    __resetLatestResponseSessionId()
    ;(homeStore.getState as jest.Mock).mockReturnValue(mockHomeState)
    settingsStore.setState({
      characterSymbolFaces: { ...DEFAULT_CHARACTER_SYMBOL_FACES },
    })
  })

  it('[idea] は既定の表情と記号で依頼する', () => {
    const d = createSpeechDispatcher('session-1')
    d.dispatch(speech('あっ、思いついた！', '[idea]', true))
    expect(talkOf(0)).toEqual({
      message: 'あっ、思いついた！',
      emotion: 'happy',
      motion: undefined,
      symbol: 'idea',
    })
  })

  it('[sad+down] は表情と記号の両方を渡す', () => {
    const d = createSpeechDispatcher('session-1')
    d.dispatch(speech('また負けちゃった…', '[sad+down]', true))
    expect(talkOf(0)).toMatchObject({ emotion: 'sad', symbol: 'down' })
  })

  it('タグを持ち越した次の文では記号を出さず、表情だけを続ける', () => {
    const d = createSpeechDispatcher('session-1')
    d.dispatch(speech('ハッとした。', '[notice]', true))
    d.dispatch(speech('そういうことか。', '[notice]', false))
    expect(talkOf(0)).toMatchObject({
      emotion: 'surprised',
      symbol: 'notice',
    })
    expect(talkOf(1)).toEqual({
      message: 'そういうことか。',
      emotion: 'surprised',
      motion: undefined,
    })
  })

  it('記号だけのタグの表情は設定で変えられる', () => {
    settingsStore.setState({
      characterSymbolFaces: {
        ...DEFAULT_CHARACTER_SYMBOL_FACES,
        idea: 'relaxed',
      },
    })
    const d = createSpeechDispatcher('session-1')
    d.dispatch(speech('なるほど。', '[idea]', true))
    expect(talkOf(0)).toMatchObject({ emotion: 'relaxed', symbol: 'idea' })
  })

  it('従来の感情タグには記号を付けない', () => {
    const d = createSpeechDispatcher('session-1')
    d.dispatch(speech('こんにちは。', '[happy]', true))
    expect(talkOf(0)).toEqual({
      message: 'こんにちは。',
      emotion: 'happy',
      motion: undefined,
    })
  })

  it('[anger] は怒りの表情と怒りマーク、[angry] は表情だけ', () => {
    const d = createSpeechDispatcher('session-1')
    d.dispatch(speech('もう！', '[anger]', true))
    d.dispatch(speech('怒ってるよ。', '[angry]', true))
    expect(talkOf(0)).toMatchObject({ emotion: 'angry', symbol: 'anger' })
    expect(talkOf(1)).toEqual({
      message: '怒ってるよ。',
      emotion: 'angry',
      motion: undefined,
    })
  })
})
