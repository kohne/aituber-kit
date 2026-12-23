import React from 'react'
import { render } from '@testing-library/react'
import { AssistantText } from '@/components/assistantText'
import settingsStore from '@/features/stores/settings'

jest.mock('@/features/stores/settings', () => ({
  __esModule: true,
  default: jest.fn(),
}))

describe('AssistantText', () => {
  it.each(['bubble', 'borderless'])(
    '演出タグと書きかけのタグを表示しない (%s)',
    (assistantTextStyle) => {
      ;(settingsStore as unknown as jest.Mock).mockImplementation((selector) =>
        selector({
          characterName: 'Character',
          showCharacterName: false,
          assistantTextStyle,
          showPresetQuestions: false,
          presetQuestions: [],
        })
      )

      const { container } = render(
        <AssistantText message="[happy][効果音:拍手]やったー！[画像:クリス" />
      )

      expect(container.textContent).toBe('やったー！')
    }
  )
})
