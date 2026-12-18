const mockShowCharacterSymbol = jest.fn()
const mockClearCharacterSymbol = jest.fn()
jest.mock('@/features/characterSymbol/characterSymbolStore', () => ({
  showCharacterSymbol: (...args: unknown[]) => mockShowCharacterSymbol(...args),
  clearCharacterSymbol: () => mockClearCharacterSymbol(),
}))

const mockSpeak = jest.fn()
jest.mock('@/features/messages/characterRenderer', () => ({
  getCharacterRenderer: () => ({
    speak: (...args: unknown[]) => mockSpeak(...args),
    stopSpeaking: jest.fn(),
    resetToIdle: jest.fn(),
  }),
}))

const mockHomeGetState = jest.fn()
jest.mock('@/features/stores/home', () => ({
  getState: (...args: unknown[]) => mockHomeGetState(...args),
  setState: jest.fn(),
}))

jest.mock('@/features/stores/settings', () => ({
  getState: () => ({ modelType: 'vrm' }),
}))

import { SpeakQueue } from '@/features/messages/speakQueue'

describe('SpeakQueue の記号表示', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(SpeakQueue as unknown as { _instance: null })._instance = null
    mockHomeGetState.mockReturnValue({
      isSpeaking: true,
      chatProcessing: false,
    })
    mockSpeak.mockImplementation(
      async (_buffer, _talk, _isNeedDecode, observer) => {
        observer?.onPlaybackStart?.()
      }
    )
  })

  it('記号つきの文は音声の再生開始で記号を出す', async () => {
    const queue = SpeakQueue.getInstance()
    queue.checkSessionId('s1')
    await queue.addTask({
      sessionId: 's1',
      audioBuffer: new ArrayBuffer(8),
      talk: { emotion: 'sad', message: 'はぁ…', symbol: 'down' },
      isNeedDecode: false,
    })
    expect(mockShowCharacterSymbol).toHaveBeenCalledWith('down')
  })

  it('記号のない文では出さない', async () => {
    const queue = SpeakQueue.getInstance()
    queue.checkSessionId('s1')
    await queue.addTask({
      sessionId: 's1',
      audioBuffer: new ArrayBuffer(8),
      talk: { emotion: 'happy', message: 'やった' },
      isNeedDecode: false,
    })
    expect(mockSpeak).toHaveBeenCalled()
    expect(mockShowCharacterSymbol).not.toHaveBeenCalled()
  })

  it('停止したら記号も消す', () => {
    SpeakQueue.stopAll()
    expect(mockClearCharacterSymbol).toHaveBeenCalled()
  })
})
