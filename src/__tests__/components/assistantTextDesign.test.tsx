import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'

import { AssistantText } from '@/components/assistantText'
import { AssistantTextSettings } from '@/components/settings/assistantTextSettings'
import { ASSISTANT_TEXT_DESIGN_DEFAULTS } from '@/features/assistantText/design'
import {
  createSettingsFileJson,
  parseSettingsFile,
} from '@/features/settings/settingsFile'
import homeStore from '@/features/stores/home'
import settingsStore from '@/features/stores/settings'
import { useAssistantTextAutoHide } from '@/hooks/useAssistantTextAutoHide'

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

const say = (id: string) =>
  homeStore.setState({
    chatLog: [{ id, role: 'assistant', content: 'こんばんは' }],
  })
const speaking = (isSpeaking: boolean) =>
  act(() =>
    homeStore.setState({
      isSpeaking,
      activeSpeech: isSpeaking ? { id: 's', text: 'こんばんは' } : null,
    })
  )
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))
const frame = () => screen.getByTestId('assistant-text')

beforeEach(() => {
  settingsStore.setState({
    showCharacterName: true,
    characterName: 'ステラ',
    assistantTextStyle: 'bubble',
    showPresetQuestions: false,
    assistantTextHideSeconds: 5,
    assistantTextCustomDesign: false,
    ...ASSISTANT_TEXT_DESIGN_DEFAULTS,
  })
  homeStore.setState({
    isSpeaking: false,
    chatProcessing: false,
    activeSpeech: null,
  })
  say('1')
})

describe('回答欄を自動で消す', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('読み上げが終わってから数え始める', () => {
    render(<AssistantText message="こんばんは" />)
    speaking(true)
    wait(60000)
    expect(frame()).toBeVisible()

    speaking(false)
    wait(4900)
    expect(frame()).toBeVisible()
    wait(200)
    expect(frame()).not.toBeVisible()
  })

  it('同じ文でも、新しい回答が届いたら表示し直す', () => {
    render(<AssistantText message="こんばんは" />)
    wait(5000)
    expect(frame()).not.toBeVisible()
    act(() => say('2'))
    expect(frame()).toBeVisible()
    wait(5000)
    expect(frame()).not.toBeVisible()
  })

  it('音声の生成が遅くて先に消えたら、読み上げ開始で表示し直す', () => {
    render(<AssistantText message="こんばんは" />)
    wait(5000)
    expect(frame()).not.toBeVisible()
    speaking(true)
    expect(frame()).toBeVisible()
    speaking(false)
    expect(frame()).toBeVisible()
    wait(5000)
    expect(frame()).not.toBeVisible()
  })

  it('音声の生成中は待ち、生成に失敗して再生が始まらなくても最後は消す', () => {
    render(<AssistantText message="こんばんは" />)
    act(() => homeStore.setState({ isSpeaking: true }))
    wait(30000)
    expect(frame()).toBeVisible()
    wait(5000)
    expect(frame()).not.toBeVisible()
  })

  it('音声の生成中に isSpeaking が false へ戻っても、処理中なら待つ', () => {
    render(<AssistantText message="こんばんは" />)
    act(() => homeStore.setState({ isSpeaking: true, chatProcessing: true }))
    act(() => homeStore.setState({ isSpeaking: false }))
    wait(20000)
    expect(frame()).toBeVisible()

    // 読み上げ済みなら、次の質問を処理していても消す
    speaking(true)
    speaking(false)
    wait(5000)
    expect(frame()).not.toBeVisible()
  })

  it('読み上げ済みの回答は、次の発話が始まっても表示しない', () => {
    render(<AssistantText message="こんばんは" />)
    speaking(true)
    speaking(false)
    wait(5000)
    speaking(true)
    expect(frame()).not.toBeVisible()
  })

  it('まだ見せていない行がある間は消さず、見せ終わってから数える', () => {
    const { result, rerender } = renderHook(
      ({ paused }) => useAssistantTextAutoHide('1', 5, paused),
      { initialProps: { paused: true } }
    )
    wait(60000)
    expect(result.current).toBe(false)
    rerender({ paused: false })
    wait(4900)
    expect(result.current).toBe(false)
    wait(200)
    expect(result.current).toBe(true)
  })

  it('0秒なら消さない', () => {
    settingsStore.setState({ assistantTextHideSeconds: 0 })
    render(<AssistantText message="こんばんは" />)
    wait(600000)
    expect(frame()).toBeVisible()
  })
})

describe('回答欄のデザイン', () => {
  it('OFFなら、行数の上限のほかは標準の見た目のまま', () => {
    render(<AssistantText message="こんばんは" />)
    const text = screen.getByText('こんばんは').parentElement!
    expect(Array.from(text.style)).toEqual(['max-height'])
    expect(text.style.maxHeight).toContain('4')
    expect(text.parentElement!.getAttribute('style')).toBeNull()
    expect(frame().getAttribute('style')).toBeNull()
  })

  it.each(['bubble', 'borderless'] as const)('%s に設定を反映する', (style) => {
    settingsStore.setState({
      assistantTextCustomDesign: true,
      assistantTextStyle: style,
      assistantTextFontSize: 40,
      assistantTextColor: '#ff0000',
      assistantTextOutlineWidth: 2,
      assistantTextMaxWidth: 1200,
      assistantTextBottomOffset: 30,
    })
    render(<AssistantText message="こんばんは" />)

    const text = screen.getByText('こんばんは').parentElement!
    expect(text).toHaveStyle({ fontSize: '40px', color: '#ff0000' })
    expect(text.style.textShadow).toContain('#000000')
    if (style === 'bubble') {
      expect(frame()).toHaveStyle({ maxWidth: '1200px', marginBottom: '30px' })
      expect(text.parentElement).toHaveStyle({
        backgroundColor: 'rgba(20, 24, 42, 0.7)',
      })
    } else {
      expect(frame()).toHaveStyle({ paddingBottom: '30px' })
      expect(text.parentElement).toHaveStyle({ maxWidth: '1200px' })
    }
  })

  it('設定画面で変更でき、色は正しい値になったときだけ反映する', () => {
    settingsStore.setState({ assistantTextCustomDesign: true })
    render(<AssistantTextSettings />)

    fireEvent.change(screen.getByLabelText('AssistantTextFontSize'), {
      target: { value: '36' },
    })
    expect(settingsStore.getState().assistantTextFontSize).toBe(36)

    const color = screen.getByLabelText('AssistantTextColor (#RRGGBB)')
    fireEvent.change(color, { target: { value: '#12' } })
    expect(settingsStore.getState().assistantTextColor).toBe('#ffffff')
    fireEvent.change(color, { target: { value: '#123456' } })
    expect(settingsStore.getState().assistantTextColor).toBe('#123456')

    fireEvent.click(screen.getByText('AssistantTextResetDesign'))
    expect(settingsStore.getState()).toMatchObject(
      ASSISTANT_TEXT_DESIGN_DEFAULTS
    )
  })

  it('設定ファイルで持ち運べ、範囲外の値は受け付けない', () => {
    settingsStore.setState({ assistantTextFontSize: 40 })
    const json = createSettingsFileJson(false)
    expect(parseSettingsFile(json).settings.assistantTextFontSize).toBe(40)

    for (const broken of [
      json.replace(
        '"assistantTextFontSize": 40',
        '"assistantTextFontSize": 999'
      ),
      json.replace(
        '"assistantTextColor": "#ffffff"',
        '"assistantTextColor": "red"'
      ),
    ]) {
      expect(broken).not.toBe(json)
      expect(() => parseSettingsFile(broken)).toThrow('Invalid setting value')
    }
  })
})
