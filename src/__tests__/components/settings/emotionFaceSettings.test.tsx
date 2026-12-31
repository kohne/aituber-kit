import { fireEvent, render, screen } from '@testing-library/react'

const mockSync = jest.fn()
const mockSendEmotion = jest.fn()
jest.mock('@/features/emotionFace/emotionFaceClient', () => ({
  emotionFaceClient: {
    sync: (...args: unknown[]) => mockSync(...args),
    sendEmotion: (...args: unknown[]) => mockSendEmotion(...args),
    disconnect: jest.fn(),
  },
}))

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'ja' },
  }),
}))

jest.mock('@/hooks/useLive2DEnabled', () => ({
  useLive2DEnabled: () => ({ isLive2DEnabled: false }),
}))

jest.mock('@/hooks/useRestrictedMode', () => ({
  useRestrictedMode: () => ({ isRestrictedMode: false }),
}))

jest.mock('@/components/settings/character/Live2DSettingsForm', () => ({
  Live2DSettingsForm: () => null,
}))

import { CharacterModelSection } from '@/components/settings/character/CharacterModelSection'
import settingsStore from '@/features/stores/settings'

const renderSection = (modelType: 'vrm' | 'emotionface') =>
  render(
    <CharacterModelSection
      modelType={modelType}
      emotionFaceUrl="ws://localhost:8765/ws"
      emotionFaceScale={1}
      emotionFaceOffsetX={0}
      emotionFaceOffsetY={0}
      selectedVrmPath="/vrm/test.vrm"
      selectedLive2DPath=""
      selectedPNGTuberPath="/pngtuber/nike01"
      pngTuberSensitivity={50}
      pngTuberChromaKeyEnabled={false}
      pngTuberChromaKeyColor="#00FF00"
      pngTuberChromaKeyTolerance={50}
    />
  )

describe('キャラクター設定の EmotionFace', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    // 一覧取得の fetch は解決させない（このテストの関心はモデル種別の切り替えだけ）
    global.fetch = jest.fn(() => new Promise(() => {})) as never
    settingsStore.setState({ modelType: 'vrm' })
  })

  it('EmotionFace を選ぶと modelType が切り替わる', () => {
    renderSection('vrm')

    fireEvent.click(screen.getByRole('button', { name: 'EmotionFace' }))

    expect(settingsStore.getState().modelType).toBe('emotionface')
  })

  it('EmotionFace 以外を選んでいる間は送信先の設定を表示しない', () => {
    renderSection('vrm')

    expect(
      screen.queryByPlaceholderText('ws://localhost:8765/ws')
    ).not.toBeInTheDocument()
  })

  it('EmotionFace 選択中は送信先 URL を編集できる', () => {
    renderSection('emotionface')

    const input = screen.getByPlaceholderText('ws://localhost:8765/ws')
    expect(input).toHaveValue('ws://localhost:8765/ws')

    fireEvent.change(input, { target: { value: 'ws://192.168.0.10:8765/ws' } })

    expect(settingsStore.getState().emotionFaceUrl).toBe(
      'ws://192.168.0.10:8765/ws'
    )
  })

  it('テスト送信ボタンで感情を送る', () => {
    renderSection('emotionface')

    fireEvent.click(screen.getByText('テスト送信 (happy)'))

    expect(mockSync).toHaveBeenCalled()
    expect(mockSendEmotion).toHaveBeenCalledWith('happy')
  })
})
