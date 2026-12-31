import { act, render, screen } from '@testing-library/react'

jest.mock('@/features/emotionFace/emotionFaceClient', () => ({
  emotionFaceClient: {
    sync: jest.fn(),
    disconnect: jest.fn(),
  },
}))

import EmotionFaceViewer from '@/components/emotionFaceViewer'
import { toEmotionFacePageUrl } from '@/features/emotionFace/emotionFacePageUrl'
import settingsStore from '@/features/stores/settings'

describe('toEmotionFacePageUrl', () => {
  it('WebSocket URL から表示ページの URL を導く', () => {
    expect(toEmotionFacePageUrl('ws://localhost:8765/ws')).toBe(
      'http://localhost:8765/?ws=ws%3A%2F%2Flocalhost%3A8765%2Fws'
    )
  })

  it('wss は https にする', () => {
    expect(toEmotionFacePageUrl('wss://example.test:9000/ws')).toBe(
      'https://example.test:9000/?ws=wss%3A%2F%2Fexample.test%3A9000%2Fws'
    )
  })

  it('WebSocket URL でなければ null', () => {
    expect(toEmotionFacePageUrl('http://localhost:8765/')).toBeNull()
    expect(toEmotionFacePageUrl('まだ入力途中')).toBeNull()
    expect(toEmotionFacePageUrl('')).toBeNull()
  })
})

describe('EmotionFaceViewer', () => {
  beforeEach(() => {
    settingsStore.setState({
      modelType: 'emotionface',
      emotionFaceUrl: 'ws://localhost:8765/ws',
      emotionFaceScale: 1,
      emotionFaceOffsetX: 0,
      emotionFaceOffsetY: 0,
    })
  })

  it('表示ページを iframe で埋め込む', () => {
    render(<EmotionFaceViewer />)

    const frame = screen.getByTitle('emotion-face')
    expect(frame).toHaveAttribute(
      'src',
      'http://localhost:8765/?ws=ws%3A%2F%2Flocalhost%3A8765%2Fws'
    )
  })

  it('大きさ・位置の設定を transform に反映する', () => {
    render(<EmotionFaceViewer />)

    act(() => {
      settingsStore.setState({
        emotionFaceScale: 1.25,
        emotionFaceOffsetX: -80,
        emotionFaceOffsetY: 40,
      })
    })

    expect(screen.getByTitle('emotion-face')).toHaveStyle({
      transform: 'translate(-80px, 40px) scale(1.25)',
    })
  })

  it('URL が不正なら iframe を出さない', () => {
    settingsStore.setState({ emotionFaceUrl: 'これはURLではない' })
    render(<EmotionFaceViewer />)

    expect(screen.queryByTitle('emotion-face')).not.toBeInTheDocument()
  })
})
