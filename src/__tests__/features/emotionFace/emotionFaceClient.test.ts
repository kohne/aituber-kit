const mockSettingsGetState = jest.fn()
jest.mock('@/features/stores/settings', () => ({
  __esModule: true,
  default: { getState: (...args: unknown[]) => mockSettingsGetState(...args) },
}))

jest.mock('@/lib/logger', () => ({
  logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
}))

import { EmotionFaceClient } from '@/features/emotionFace/emotionFaceClient'
import { ALL_EMOTION_TAGS } from '@/features/messages/messages'

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  static readonly OPEN = 1
  static readonly CLOSED = 3

  readyState = FakeWebSocket.OPEN
  sent: string[] = []
  closed = false
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null

  constructor(public url: string) {
    FakeWebSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(data)
  }

  close() {
    this.closed = true
    this.readyState = FakeWebSocket.CLOSED
    this.onclose?.()
  }
}

const setModelType = (modelType: string, url = 'ws://localhost:8765/ws') => {
  mockSettingsGetState.mockReturnValue({ modelType, emotionFaceUrl: url })
}

const parseSent = (socket: FakeWebSocket) =>
  socket.sent.map((text) => JSON.parse(text))

describe('EmotionFaceClient', () => {
  let client: EmotionFaceClient

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
    FakeWebSocket.instances = []
    ;(global as unknown as { WebSocket: unknown }).WebSocket = FakeWebSocket
    client = new EmotionFaceClient()
  })

  afterEach(() => {
    client.disconnect()
    jest.useRealTimers()
  })

  it('modelType が emotionface 以外なら接続も送信もしない', () => {
    setModelType('vrm')
    client.sync()
    client.sendEmotion('happy')
    client.sendLevel(0.3)

    expect(FakeWebSocket.instances).toHaveLength(0)
  })

  it('emotionface のときだけ接続して感情と音量を送る', () => {
    setModelType('emotionface')
    client.sync()

    expect(FakeWebSocket.instances).toHaveLength(1)
    const socket = FakeWebSocket.instances[0]
    expect(socket.url).toBe('ws://localhost:8765/ws')

    client.sendEmotion('happy')
    client.sendLevel(0.3)
    client.sendSpeakingEnd()

    expect(parseSent(socket)).toEqual([
      { type: 'emotion', emotion: 'happy' },
      { type: 'level', rms: 0.3 },
      { speaking: false },
    ])
  })

  it('emotion-face が持つ 8 種類の感情をそのまま送る', () => {
    setModelType('emotionface')
    client.sync()
    const socket = FakeWebSocket.instances[0]

    expect(ALL_EMOTION_TAGS).toContain('annoyed')
    expect(ALL_EMOTION_TAGS).toContain('smug')

    ALL_EMOTION_TAGS.forEach((emotion) => client.sendEmotion(emotion))

    expect(parseSent(socket)).toEqual(
      ALL_EMOTION_TAGS.map((emotion) => ({ type: 'emotion', emotion }))
    )
  })

  it('大文字で書かれたタグも受け付ける', () => {
    setModelType('emotionface')
    client.sync()
    const socket = FakeWebSocket.instances[0]

    client.sendEmotion('Smug')

    expect(parseSent(socket)).toEqual([{ type: 'emotion', emotion: 'smug' }])
  })

  it('未指定・未知の感情は neutral に倒す', () => {
    setModelType('emotionface')
    client.sync()
    const socket = FakeWebSocket.instances[0]

    client.sendEmotion(undefined)
    client.sendEmotion('sleepy')

    expect(parseSent(socket)).toEqual([
      { type: 'emotion', emotion: 'neutral' },
      { type: 'emotion', emotion: 'neutral' },
    ])
  })

  it('無音が続く間は音量を送り続けない', () => {
    setModelType('emotionface')
    client.sync()
    const socket = FakeWebSocket.instances[0]

    client.sendLevel(0)
    client.sendLevel(0)
    client.sendLevel(0)
    client.sendLevel(0.2)

    expect(parseSent(socket)).toEqual([
      { type: 'level', rms: 0 },
      { type: 'level', rms: 0.2 },
    ])
  })

  it('接続先 URL が変わったら張り直す', () => {
    setModelType('emotionface')
    client.sync()
    setModelType('emotionface', 'ws://192.168.0.10:8765/ws')
    client.sync()

    expect(FakeWebSocket.instances).toHaveLength(2)
    expect(FakeWebSocket.instances[0].closed).toBe(true)
    expect(FakeWebSocket.instances[1].url).toBe('ws://192.168.0.10:8765/ws')
  })

  it('emotionface から切り替えたら切断する', () => {
    setModelType('emotionface')
    client.sync()
    const socket = FakeWebSocket.instances[0]

    setModelType('vrm')
    client.sync()

    expect(socket.closed).toBe(true)
    client.sendEmotion('happy')
    expect(socket.sent).toHaveLength(0)
  })

  it('切断されたら再接続する', () => {
    setModelType('emotionface')
    client.sync()
    FakeWebSocket.instances[0].onclose?.()

    jest.advanceTimersByTime(3000)

    expect(FakeWebSocket.instances).toHaveLength(2)
  })

  it('無効なら再接続しない', () => {
    setModelType('emotionface')
    client.sync()
    const socket = FakeWebSocket.instances[0]

    setModelType('vrm')
    socket.onclose?.()
    jest.advanceTimersByTime(10000)

    expect(FakeWebSocket.instances).toHaveLength(1)
  })
})
