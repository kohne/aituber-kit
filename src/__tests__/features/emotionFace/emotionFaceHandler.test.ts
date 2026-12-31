const mockSendEmotion = jest.fn()
const mockSendLevel = jest.fn()
const mockSendSpeakingEnd = jest.fn()
jest.mock('@/features/emotionFace/emotionFaceClient', () => ({
  emotionFaceClient: {
    sendEmotion: (...args: unknown[]) => mockSendEmotion(...args),
    sendLevel: (...args: unknown[]) => mockSendLevel(...args),
    sendSpeakingEnd: (...args: unknown[]) => mockSendSpeakingEnd(...args),
  },
}))

jest.mock('@/lib/logger', () => ({
  logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
}))

/** 一定振幅の波形を返す AnalyserNode 代用。RMS は振幅と一致する。 */
const AMPLITUDE = 0.25

class FakeLipSync {
  static instances: FakeLipSync[] = []
  static lastOnEnded: (() => void) | null = null

  analyser = {
    fftSize: 8,
    getFloatTimeDomainData: (data: Float32Array) => data.fill(AMPLITUDE),
  }
  stopCurrentPlayback = jest.fn()

  constructor() {
    FakeLipSync.instances.push(this)
  }

  playFromArrayBuffer = jest.fn(
    async (
      _buffer: ArrayBuffer,
      onEnded?: () => void,
      _isNeedDecode?: boolean,
      _sampleRate?: number,
      onStarted?: () => void
    ) => {
      FakeLipSync.lastOnEnded = onEnded ?? null
      onStarted?.()
    }
  )

  playPcm16Stream = jest.fn(
    async (
      _stream: unknown,
      _onEnded?: () => void,
      _sampleRate?: number,
      onStarted?: () => void
    ) => {
      onStarted?.()
    }
  )
}

jest.mock('@/features/lipSync/lipSync', () => ({
  LipSync: jest.fn().mockImplementation(() => new FakeLipSync()),
}))

import { EmotionFaceHandler } from '@/features/emotionFace/emotionFaceHandler'
import type { Talk } from '@/features/messages/messages'

describe('EmotionFaceHandler', () => {
  const talk: Talk = { emotion: 'happy', message: 'こんにちは' }
  const buffer = new ArrayBuffer(8)

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
    // ハンドラーは LipSync（＝AudioContext）を使い回すので、instances はリセットしない
    FakeLipSync.lastOnEnded = null
    ;(global as unknown as { AudioContext: unknown }).AudioContext = class {}
  })

  afterEach(() => {
    EmotionFaceHandler.stopSpeaking()
    jest.useRealTimers()
  })

  it('再生前に感情を送り、再生中は RMS を送り続け、終了時に口を閉じる', async () => {
    const speaking = EmotionFaceHandler.speak(buffer, talk, true)

    // 再生開始前に感情が送られている
    expect(mockSendEmotion).toHaveBeenCalledWith('happy')

    // playFromArrayBuffer の解決（onStarted 実行）を待つ
    await Promise.resolve()
    await Promise.resolve()

    expect(mockSendLevel).not.toHaveBeenCalled()
    jest.advanceTimersByTime(150) // 50ms 間隔なので 3 回
    expect(mockSendLevel).toHaveBeenCalledTimes(3)
    mockSendLevel.mock.calls.forEach(([rms]) => {
      expect(rms).toBeCloseTo(AMPLITUDE, 5)
    })

    // 再生終了
    FakeLipSync.lastOnEnded?.()
    await speaking

    expect(mockSendSpeakingEnd).toHaveBeenCalled()

    const countAfterEnd = mockSendLevel.mock.calls.length
    jest.advanceTimersByTime(500)
    expect(mockSendLevel).toHaveBeenCalledTimes(countAfterEnd)
  })

  it('停止すると音量の送信を止めて口を閉じる', async () => {
    const speaking = EmotionFaceHandler.speak(buffer, talk, true)
    await Promise.resolve()
    await Promise.resolve()
    jest.advanceTimersByTime(100)

    EmotionFaceHandler.stopSpeaking()
    const countAfterStop = mockSendLevel.mock.calls.length

    const lipSync = FakeLipSync.instances[FakeLipSync.instances.length - 1]
    expect(lipSync.stopCurrentPlayback).toHaveBeenCalled()
    expect(mockSendSpeakingEnd).toHaveBeenCalled()

    jest.advanceTimersByTime(500)
    expect(mockSendLevel).toHaveBeenCalledTimes(countAfterStop)

    FakeLipSync.lastOnEnded?.()
    await speaking
  })

  it('アイドルに戻るときは neutral を送る', async () => {
    await EmotionFaceHandler.resetToIdle()

    expect(mockSendSpeakingEnd).toHaveBeenCalled()
    expect(mockSendEmotion).toHaveBeenCalledWith('neutral')
  })
})
