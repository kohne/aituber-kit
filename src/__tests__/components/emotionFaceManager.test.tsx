import { act, render } from '@testing-library/react'

const mockSync = jest.fn()
const mockDisconnect = jest.fn()
jest.mock('@/features/emotionFace/emotionFaceClient', () => ({
  emotionFaceClient: {
    sync: (...args: unknown[]) => mockSync(...args),
    disconnect: (...args: unknown[]) => mockDisconnect(...args),
  },
}))

import EmotionFaceManager from '@/components/emotionFaceManager'
import settingsStore from '@/features/stores/settings'

describe('EmotionFaceManager', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    settingsStore.setState({
      modelType: 'emotionface',
      emotionFaceUrl: 'ws://localhost:8765/ws',
    })
  })

  it('マウント時に接続を同期し、何も描画しない', () => {
    const { container } = render(<EmotionFaceManager />)

    expect(mockSync).toHaveBeenCalled()
    expect(container).toBeEmptyDOMElement()
  })

  it('送信先 URL が変わったら張り直す', () => {
    render(<EmotionFaceManager />)
    mockSync.mockClear()

    act(() => {
      settingsStore.setState({ emotionFaceUrl: 'ws://192.168.0.10:8765/ws' })
    })

    expect(mockSync).toHaveBeenCalled()
  })

  it('アンマウント時に切断する', () => {
    const { unmount } = render(<EmotionFaceManager />)

    unmount()

    expect(mockDisconnect).toHaveBeenCalled()
  })
})
