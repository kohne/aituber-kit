import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { AssistantTextView } from '@/components/assistantText'
import {
  ASSISTANT_TEXT_DESIGN_DEFAULTS,
  ASSISTANT_TEXT_LIMITS,
  type AssistantTextDesign,
  type AssistantTextNumberKey,
  isHexColor,
} from '@/features/assistantText/design'
import settingsStore from '@/features/stores/settings'
import { TextButton } from '../textButton'
import { ToggleSwitch } from '../toggleSwitch'

type ColorKey = {
  [K in keyof AssistantTextDesign]: AssistantTextDesign[K] extends string
    ? K
    : never
}[keyof AssistantTextDesign]

const NumberField = ({
  settingKey,
  label,
  unit,
  step = 1,
  zeroLabel,
}: {
  settingKey: AssistantTextNumberKey
  label: string
  unit: string
  step?: number
  zeroLabel?: string
}) => {
  const value = settingsStore((s) => s[settingKey])
  const { min, max } = ASSISTANT_TEXT_LIMITS[settingKey]

  return (
    <div>
      <div className="font-bold">
        {label}: {value === 0 && zeroLabel ? zeroLabel : `${value}${unit}`}
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) =>
          settingsStore.setState({ [settingKey]: Number(e.target.value) })
        }
        className="mt-2 mb-4 input-range"
      />
    </div>
  )
}

const ColorField = ({
  settingKey,
  label,
}: {
  settingKey: ColorKey
  label: string
}) => {
  const value = settingsStore((s) => s[settingKey])
  // 入力途中の値。色として読めるようになったときだけ設定に反映する
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <div className="mb-4">
      <div className="mb-2 font-bold">{label}</div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(e) =>
            settingsStore.setState({ [settingKey]: e.target.value })
          }
          className="h-10 w-16 cursor-pointer rounded"
        />
        <input
          type="text"
          aria-label={`${label} (#RRGGBB)`}
          value={draft ?? value}
          onChange={(e) => {
            const next = e.target.value.trim()
            setDraft(next)
            if (isHexColor(next)) settingsStore.setState({ [settingKey]: next })
          }}
          onBlur={() => setDraft(null)}
          className="w-28 rounded-lg border bg-white px-2 py-1"
          placeholder="#RRGGBB"
        />
      </div>
    </div>
  )
}

/** 回答欄の行数、自動で消す時間、独自デザインの設定 */
export const AssistantTextSettings = () => {
  const { t } = useTranslation()
  const assistantTextStyle = settingsStore((s) => s.assistantTextStyle)
  const customDesign = settingsStore((s) => s.assistantTextCustomDesign)

  return (
    <>
      <div className="my-6">
        <div className="my-4 text-xl font-bold">
          {t('AssistantTextMaxLines')}
        </div>
        <div className="my-2 text-sm whitespace-pre-wrap">
          {t('AssistantTextMaxLinesInfo')}
        </div>
        <NumberField
          settingKey="assistantTextMaxLines"
          label={t('AssistantTextMaxLinesLabel')}
          unit={t('AssistantTextLinesUnit')}
        />
      </div>

      <div className="my-6">
        <div className="my-4 text-xl font-bold">
          {t('AssistantTextAutoHide')}
        </div>
        <div className="my-2 text-sm whitespace-pre-wrap">
          {t('AssistantTextAutoHideInfo')}
        </div>
        <NumberField
          settingKey="assistantTextHideSeconds"
          label={t('AssistantTextHideSeconds')}
          unit={t('AssistantTextSecondsUnit')}
          zeroLabel={t('AssistantTextHideNever')}
        />
      </div>

      <div className="my-6">
        <div className="my-4 text-xl font-bold">
          {t('AssistantTextCustomDesign')}
        </div>
        <div className="my-2 text-sm whitespace-pre-wrap">
          {t('AssistantTextCustomDesignInfo')}
        </div>
        <div className="my-2">
          <ToggleSwitch
            ariaLabel={t('AssistantTextCustomDesign')}
            enabled={customDesign}
            onChange={(v) =>
              settingsStore.setState({ assistantTextCustomDesign: v })
            }
          />
        </div>

        {customDesign && (
          <div className="mt-4">
            <div className="mb-2 font-bold">{t('AssistantTextPreview')}</div>
            <div className="sticky top-0 z-10 mb-6 overflow-hidden rounded-lg bg-gradient-to-r from-slate-700 via-sky-300 to-amber-100 py-6">
              <AssistantTextView
                message={t('AssistantTextPreviewMessage')}
                preview
              />
            </div>

            <NumberField
              settingKey="assistantTextFontSize"
              label={t('AssistantTextFontSize')}
              unit="px"
            />
            <ColorField
              settingKey="assistantTextColor"
              label={t('AssistantTextColor')}
            />
            <NumberField
              settingKey="assistantTextOutlineWidth"
              label={t('AssistantTextOutlineWidth')}
              unit="px"
              zeroLabel={t('AssistantTextOutlineNone')}
            />
            <ColorField
              settingKey="assistantTextOutlineColor"
              label={t('AssistantTextOutlineColor')}
            />
            <ColorField
              settingKey="assistantTextBackgroundColor"
              label={t('AssistantTextBackgroundColor')}
            />
            <NumberField
              settingKey="assistantTextBackgroundOpacity"
              label={t('AssistantTextBackgroundOpacity')}
              unit="%"
            />
            {assistantTextStyle === 'bubble' && (
              <NumberField
                settingKey="assistantTextBorderRadius"
                label={t('AssistantTextBorderRadius')}
                unit="px"
              />
            )}
            <ColorField
              settingKey="assistantTextNameColor"
              label={t('AssistantTextNameColor')}
            />
            <NumberField
              settingKey="assistantTextMaxWidth"
              label={t('AssistantTextMaxWidth')}
              unit="px"
              step={10}
            />
            <NumberField
              settingKey="assistantTextBottomOffset"
              label={t('AssistantTextBottomOffset')}
              unit="px"
            />
            <TextButton
              onClick={() =>
                settingsStore.setState({ ...ASSISTANT_TEXT_DESIGN_DEFAULTS })
              }
            >
              {t('AssistantTextResetDesign')}
            </TextButton>
          </div>
        )}
      </div>
    </>
  )
}
