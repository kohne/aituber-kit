import { render, screen } from '@testing-library/react'

import { AssistantText } from '@/components/assistantText'
import settingsStore from '@/features/stores/settings'
import { ALL_EMOTION_TAGS } from '@/features/messages/messages'

describe('字幕からの感情タグ除去', () => {
  beforeEach(() => {
    settingsStore.setState({
      showCharacterName: false,
      assistantTextStyle: 'borderless',
      showPresetQuestions: false,
      presetQuestions: [],
    })
  })

  it.each(ALL_EMOTION_TAGS)('[%s] を字幕に出さない', (tag) => {
    render(<AssistantText message={`[${tag}]こんばんは`} />)

    expect(screen.getByText('こんばんは')).toBeInTheDocument()
  })

  it('EmotionFace 専用のタグ（annoyed / smug）も除去される', () => {
    render(<AssistantText message="[smug]ふふん、[annoyed]むー" />)

    expect(screen.getByText('ふふん、むー')).toBeInTheDocument()
  })
})
