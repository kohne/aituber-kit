import { useTranslation } from 'react-i18next'

import settingsStore from '@/features/stores/settings'
import { EMOTIONS, EmotionType } from '@/features/messages/messages'
import {
  CHARACTER_SYMBOLS,
  CharacterSymbolType,
  DEFAULT_CHARACTER_SYMBOL_FACES,
  defaultCharacterSymbolSound,
} from '@/features/characterSymbol/characterSymbolTypes'
import { showCharacterSymbol } from '@/features/characterSymbol/characterSymbolStore'
import { ToggleSwitch } from '../../toggleSwitch'
import { settingsControlClass } from '@/components/settings/formStyles'

/**
 * 閃き・気づき・落ち込みの記号（漫符）をキャラクターに重ねる設定
 */
export const CharacterSymbolSection = () => {
  const { t } = useTranslation()
  const enabled = settingsStore((s) => s.characterSymbolEnabled)
  const savedFaces = settingsStore((s) => s.characterSymbolFaces)
  // 記号を増やす前に保存された設定には新しい記号の表情が無いので、既定値で埋める
  const faces = { ...DEFAULT_CHARACTER_SYMBOL_FACES, ...savedFaces }
  const durationMs = settingsStore((s) => s.characterSymbolDurationMs)
  const scale = settingsStore((s) => s.characterSymbolScale)
  const offsetX = settingsStore((s) => s.characterSymbolOffsetX)
  const offsetY = settingsStore((s) => s.characterSymbolOffsetY)
  const flip = settingsStore((s) => s.characterSymbolFlip)
  const soundVolume = settingsStore((s) => s.characterSymbolSoundVolume)
  const savedSounds = settingsStore((s) => s.characterSymbolSounds)
  const savedSoundVolumes = settingsStore((s) => s.characterSymbolSoundVolumes)
  // 効果音を足す前に保存された設定には項目が無いので、同梱の音と音量 1 で埋める
  const sounds = {
    ...Object.fromEntries(
      CHARACTER_SYMBOLS.map((s) => [s, defaultCharacterSymbolSound(s)])
    ),
    ...savedSounds,
  } as Record<CharacterSymbolType, string>
  const soundVolumes = {
    ...Object.fromEntries(CHARACTER_SYMBOLS.map((s) => [s, 1])),
    ...savedSoundVolumes,
  } as Record<CharacterSymbolType, number>

  const setFace = (symbol: CharacterSymbolType, face: EmotionType) => {
    settingsStore.setState({
      characterSymbolFaces: { ...faces, [symbol]: face },
    })
  }

  const setSound = (symbol: CharacterSymbolType, path: string) => {
    settingsStore.setState({
      characterSymbolSounds: { ...sounds, [symbol]: path },
    })
  }

  const setSoundVolume = (symbol: CharacterSymbolType, volume: number) => {
    settingsStore.setState({
      characterSymbolSoundVolumes: { ...soundVolumes, [symbol]: volume },
    })
  }

  return (
    <div className="my-6">
      <div className="text-xl font-bold mb-4">{t('CharacterSymbol.Title')}</div>
      <div className="mb-4 text-sm whitespace-pre-wrap">
        {t('CharacterSymbol.Description')}
      </div>
      <ToggleSwitch
        enabled={enabled}
        onChange={(v) => settingsStore.setState({ characterSymbolEnabled: v })}
      />

      {enabled && (
        <div className="mt-4 space-y-4">
          <div>
            <div className="text-sm font-bold mb-2">
              {t('CharacterSymbol.Faces')}
            </div>
            {CHARACTER_SYMBOLS.map((symbol) => (
              <div
                key={symbol}
                className="flex flex-wrap items-center gap-2 mb-2"
              >
                <span className="w-56 text-sm">
                  [{symbol}] {t(`CharacterSymbol.Label.${symbol}`)}
                </span>
                <select
                  className={settingsControlClass.numericWide}
                  value={faces[symbol]}
                  onChange={(e) =>
                    setFace(symbol, e.target.value as EmotionType)
                  }
                  aria-label={`${symbol} face`}
                >
                  {EMOTIONS.map((emotion) => (
                    <option key={emotion} value={emotion}>
                      {emotion}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="rounded-3xl bg-primary px-3 py-2 text-sm font-bold text-theme hover:bg-primary-hover"
                  onClick={() => showCharacterSymbol(symbol, { force: true })}
                >
                  {t('CharacterSymbol.Try')}
                </button>
              </div>
            ))}
          </div>

          <div>
            <div className="text-sm font-bold">
              {t('CharacterSymbol.Duration')}: {(durationMs / 1000).toFixed(1)}s
            </div>
            <input
              type="range"
              min="500"
              max="10000"
              step="100"
              value={durationMs}
              onChange={(e) =>
                settingsStore.setState({
                  characterSymbolDurationMs: Number(e.target.value),
                })
              }
              className="mt-2 input-range"
            />
          </div>

          <div>
            <div className="text-sm font-bold">
              {t('CharacterSymbol.Scale')}: {scale.toFixed(2)}
            </div>
            <input
              type="range"
              min="0.2"
              max="3"
              step="0.05"
              value={scale}
              onChange={(e) =>
                settingsStore.setState({
                  characterSymbolScale: Number(e.target.value),
                })
              }
              className="mt-2 input-range"
            />
          </div>

          <div>
            <div className="text-sm font-bold">
              {t('CharacterSymbol.OffsetX')}: {offsetX.toFixed(2)}
            </div>
            <input
              type="range"
              min="-3"
              max="3"
              step="0.05"
              value={offsetX}
              onChange={(e) =>
                settingsStore.setState({
                  characterSymbolOffsetX: Number(e.target.value),
                })
              }
              className="mt-2 input-range"
            />
          </div>

          <div>
            <div className="text-sm font-bold">
              {t('CharacterSymbol.OffsetY')}: {offsetY.toFixed(2)}
            </div>
            <input
              type="range"
              min="-3"
              max="3"
              step="0.05"
              value={offsetY}
              onChange={(e) =>
                settingsStore.setState({
                  characterSymbolOffsetY: Number(e.target.value),
                })
              }
              className="mt-2 input-range"
            />
          </div>

          <div>
            <div className="text-sm font-bold mb-2">
              {t('CharacterSymbol.Flip')}
            </div>
            <ToggleSwitch
              enabled={flip}
              onChange={(v) =>
                settingsStore.setState({ characterSymbolFlip: v })
              }
            />
          </div>

          <div>
            <div className="text-sm font-bold">
              {t('CharacterSymbol.SoundVolume')}:{' '}
              {Math.round(soundVolume * 100)}%
            </div>
            <div className="mt-1 text-xs whitespace-pre-wrap">
              {t('CharacterSymbol.SoundDescription')}
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={soundVolume}
              onChange={(e) =>
                settingsStore.setState({
                  characterSymbolSoundVolume: Number(e.target.value),
                })
              }
              className="mt-2 input-range"
              aria-label="symbol sound volume"
            />
          </div>

          <div>
            <div className="text-sm font-bold mb-2">
              {t('CharacterSymbol.Sounds')}
            </div>
            {CHARACTER_SYMBOLS.map((symbol) => (
              <div
                key={symbol}
                className="flex flex-wrap items-center gap-2 mb-2"
              >
                <span className="w-56 text-sm">
                  [{symbol}] {t(`CharacterSymbol.Label.${symbol}`)}
                </span>
                <input
                  type="text"
                  className={settingsControlClass.medium}
                  value={sounds[symbol]}
                  placeholder={t('CharacterSymbol.SoundNone')}
                  onChange={(e) => setSound(symbol, e.target.value)}
                  aria-label={`${symbol} sound`}
                />
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={soundVolumes[symbol]}
                  onChange={(e) =>
                    setSoundVolume(symbol, Number(e.target.value))
                  }
                  className="input-range w-32"
                  aria-label={`${symbol} sound volume`}
                />
                <span className="w-12 text-sm">
                  {Math.round(soundVolumes[symbol] * 100)}%
                </span>
                <button
                  type="button"
                  className="rounded-3xl bg-primary px-3 py-2 text-sm font-bold text-theme hover:bg-primary-hover"
                  onClick={() => showCharacterSymbol(symbol, { force: true })}
                >
                  {t('CharacterSymbol.Try')}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="mt-1 rounded-3xl bg-primary px-3 py-2 text-sm font-bold text-theme hover:bg-primary-hover"
              onClick={() =>
                settingsStore.setState({
                  characterSymbolSounds: Object.fromEntries(
                    CHARACTER_SYMBOLS.map((s) => [
                      s,
                      defaultCharacterSymbolSound(s),
                    ])
                  ) as Record<CharacterSymbolType, string>,
                })
              }
            >
              {t('CharacterSymbol.SoundReset')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
