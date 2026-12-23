/**
 * 配信演出のタグ（`[効果音:拍手]` など）が声・表情に渡らず、
 * 応答コールバックに使う本文には残ることを固定する。
 */
import { processAIResponse } from '@/features/chat/speechPipeline/processAIResponse'
import { __resetLatestResponseSessionId } from '@/features/chat/speechPipeline/speechDispatcher'
import { getAIChatResponseStream } from '@/features/chat/aiChatFactory'
import { speakCharacter } from '@/features/messages/speakCharacter'
import homeStore from '@/features/stores/home'
import settingsStore from '@/features/stores/settings'

jest.mock('@/features/chat/aiChatFactory', () => ({
  getAIChatResponseStream: jest.fn(),
}))

jest.mock('@/features/messages/speakCharacter', () => ({
  speakCharacter: jest.fn(),
}))

jest.mock('@/features/messages/characterRenderer', () => ({
  getCharacterRenderer: jest.fn(),
}))

jest.mock('@/features/memory/memoryStoreSync', () => ({
  saveMessageToMemory: jest.fn().mockResolvedValue(undefined),
  searchMemoryContext: jest.fn().mockResolvedValue(''),
}))

jest.mock('@/features/stores/home', () => ({
  getState: jest.fn(),
  setState: jest.fn(),
}))

jest.mock('@/features/stores/settings', () => ({
  getState: jest.fn(),
}))

const streamOf = (chunks: string[]) =>
  new ReadableStream<string>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(chunk))
      controller.close()
    },
  })

const talks = () =>
  (speakCharacter as jest.Mock).mock.calls.map(([, talk]) => talk)

describe('processAIResponse の演出タグ', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    __resetLatestResponseSessionId()
    ;(homeStore.getState as jest.Mock).mockReturnValue({
      slideMessages: [],
      upsertMessage: jest.fn(),
      incrementChatProcessingCount: jest.fn(),
      decrementChatProcessingCount: jest.fn(),
    })
    ;(settingsStore.getState as jest.Mock).mockReturnValue({
      selectVoice: 'voicevox',
    })
  })

  const text =
    '[happy][効果音:拍手]わあ、ありがとう！[画像:ツリー]みんな、だいすき！[sad+down]またね。'

  it.each([
    ['まとめて届く', [text]],
    ['1文字ずつ届く', Array.from(text)],
  ])('%s応答で、声と表情にタグを渡さない', async (_, chunks) => {
    ;(getAIChatResponseStream as jest.Mock).mockResolvedValue(streamOf(chunks))

    const content = await processAIResponse([{ role: 'user', content: 'x' }])

    expect(talks()).toEqual([
      { message: 'わあ、ありがとう！', emotion: 'happy', motion: undefined },
      { message: 'みんな、だいすき！', emotion: 'happy', motion: undefined },
      {
        message: 'またね。',
        emotion: 'sad',
        motion: undefined,
        symbol: 'down',
      },
    ])
    expect(content).toBe(text)
  })

  it('演出タグだけの応答は発話せず、本文は返す', async () => {
    ;(getAIChatResponseStream as jest.Mock).mockResolvedValue(
      streamOf(['[効果音:拍手]'])
    )

    const content = await processAIResponse([{ role: 'user', content: 'x' }])

    expect(speakCharacter).not.toHaveBeenCalled()
    expect(content).toBe('[効果音:拍手]')
  })
})
