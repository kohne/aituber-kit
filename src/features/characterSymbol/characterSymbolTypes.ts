import { EMOTIONS, EmotionType } from '@/features/messages/messages'

/**
 * キャラクターの頭の横に重ねる記号（漫符）の種類。
 * - idea: 閃いた（電球）
 * - notice: 気づいた（！）
 * - down: 落ち込んだ（縦線）
 * - laugh: 笑った（音符とキラキラ）
 * - anger: 怒った（怒りマーク）。表情だけの [angry] と分けるため記号は anger と書く
 * - sweat: 焦った（汗）
 * - shy: 照れた（頬の斜線）
 * - love: 好き（ハート）
 */
export const CHARACTER_SYMBOLS = [
  'idea',
  'notice',
  'down',
  'laugh',
  'anger',
  'sweat',
  'shy',
  'love',
] as const
export type CharacterSymbolType = (typeof CHARACTER_SYMBOLS)[number]

/** 記号だけを書いたタグ（[idea] など）のときに合わせる表情 */
export type CharacterSymbolFaces = Record<CharacterSymbolType, EmotionType>

export const DEFAULT_CHARACTER_SYMBOL_FACES: CharacterSymbolFaces = {
  idea: 'happy',
  notice: 'surprised',
  down: 'sad',
  laugh: 'happy',
  anger: 'angry',
  sweat: 'surprised',
  shy: 'happy',
  love: 'happy',
}

export const isCharacterSymbolType = (
  value: unknown
): value is CharacterSymbolType =>
  typeof value === 'string' &&
  (CHARACTER_SYMBOLS as readonly string[]).includes(value)

export const isEmotionType = (value: unknown): value is EmotionType =>
  typeof value === 'string' && (EMOTIONS as readonly string[]).includes(value)

export type ParsedEmotionTag = {
  emotion: EmotionType
  symbol?: CharacterSymbolType
}

/**
 * 感情タグを表情と記号に分ける。
 *
 * - `[happy]`          → 表情 happy
 * - `[idea]`           → 記号 idea ＋ faces.idea の表情（既定 happy）
 * - `[surprised+idea]` → 表情 surprised ＋ 記号 idea（順番は逆でもよい）
 *
 * 角かっこはあってもなくてもよい（外部連携の emotion 欄は角かっこなしで届く）。
 * 表情にも記号にもならない語が含まれていたら null を返す（呼び出し側の従来処理に任せる）。
 */
export const parseEmotionTag = (
  tag: string,
  faces: CharacterSymbolFaces = DEFAULT_CHARACTER_SYMBOL_FACES
): ParsedEmotionTag | null => {
  const inner = tag
    .trim()
    .replace(/^\[/, '')
    .replace(/\]$/, '')
    .trim()
    .toLowerCase()
  if (!inner) return null

  const parts = inner.split(/\s*[+＋]\s*/)
  if (parts.length > 2) return null

  let emotion: EmotionType | undefined
  let symbol: CharacterSymbolType | undefined
  for (const part of parts) {
    if (isEmotionType(part) && emotion === undefined) {
      emotion = part
    } else if (isCharacterSymbolType(part) && symbol === undefined) {
      symbol = part
    } else {
      return null
    }
  }

  if (symbol) {
    const face = emotion ?? faces[symbol]
    return {
      emotion: isEmotionType(face)
        ? face
        : DEFAULT_CHARACTER_SYMBOL_FACES[symbol],
      symbol,
    }
  }
  return emotion ? { emotion } : null
}

/**
 * 表示用に文中から感情タグを取り除く正規表現。
 * 従来の `[happy]` に加え、`[idea]`・`[sad+down]`・`[down+sad]` も対象にする。
 * g フラグ付きなので呼ぶたびに作り直す。
 */
export const createEmotionTagPattern = ({
  trailingSpace = false,
}: { trailingSpace?: boolean } = {}): RegExp => {
  const emotions = EMOTIONS.join('|')
  const symbols = CHARACTER_SYMBOLS.join('|')
  const plus = '\\s*[+＋]\\s*'
  const body = `(?:(?:${emotions})(?:${plus}(?:${symbols}))?|(?:${symbols})(?:${plus}(?:${emotions}))?)`
  return new RegExp(`\\[\\s*${body}\\s*\\]${trailingSpace ? '\\s*' : ''}`, 'gi')
}

/**
 * NEXT_PUBLIC_CHARACTER_SYMBOL_FACES の形式（`idea=happy,down=sad`）を読む。
 * 読めない項目は既定値のまま。
 */
export const parseCharacterSymbolFaces = (
  value: string | undefined
): CharacterSymbolFaces => {
  const faces: CharacterSymbolFaces = { ...DEFAULT_CHARACTER_SYMBOL_FACES }
  if (!value) return faces
  for (const item of value.split(',')) {
    const [rawKey, rawFace] = item.split('=')
    const key = rawKey?.trim().toLowerCase()
    const face = rawFace?.trim().toLowerCase()
    if (isCharacterSymbolType(key) && isEmotionType(face)) faces[key] = face
  }
  return faces
}

/**
 * NEXT_PUBLIC_CHARACTER_SYMBOL_IMAGES の形式（`idea=/symbols/my-idea.png`）を読む。
 * 指定のない記号は public/symbols/{記号}.svg を使う。
 */
export const parseCharacterSymbolImages = (
  value: string | undefined
): Record<CharacterSymbolType, string> => {
  const images = Object.fromEntries(
    CHARACTER_SYMBOLS.map((s) => [s, `/symbols/${s}.svg`])
  ) as Record<CharacterSymbolType, string>
  if (!value) return images
  for (const item of value.split(',')) {
    const index = item.indexOf('=')
    if (index < 0) continue
    const key = item.slice(0, index).trim().toLowerCase()
    const path = item.slice(index + 1).trim()
    // 同じサイト内のパスか http(s) の URL だけを受け付ける
    if (isCharacterSymbolType(key) && /^(\/|https?:\/\/)/.test(path)) {
      images[key] = path
    }
  }
  return images
}

/** 記号の効果音の全体の音量（0〜1）の既定値 */
export const DEFAULT_CHARACTER_SYMBOL_SOUND_VOLUME = 0.5

/** 同梱の効果音（自作）。public/symbols/sounds/{記号}.wav */
export const defaultCharacterSymbolSound = (type: CharacterSymbolType) =>
  `/symbols/sounds/${type}.wav`

const isSoundPath = (path: string) => /^(\/|https?:\/\/)/.test(path)

const clampVolume = (value: number) => Math.min(1, Math.max(0, value))

/**
 * NEXT_PUBLIC_CHARACTER_SYMBOL_SOUNDS の形式（`laugh=/sounds/laugh.mp3,down=`）を読む。
 * 指定のない記号は同梱の音（public/symbols/sounds/{記号}.wav）。
 * `down=` のように空にした記号は鳴らさない。値全体が `none` なら全部鳴らさない。
 * 同じサイト内のパスか http(s) の URL だけを受け付け、それ以外の項目は無視する。
 */
export const parseCharacterSymbolSounds = (
  value: string | undefined
): Record<CharacterSymbolType, string> => {
  const none = value?.trim().toLowerCase() === 'none'
  const sounds = Object.fromEntries(
    CHARACTER_SYMBOLS.map((s) => [
      s,
      none ? '' : defaultCharacterSymbolSound(s),
    ])
  ) as Record<CharacterSymbolType, string>
  if (!value || none) return sounds
  for (const item of value.split(',')) {
    const index = item.indexOf('=')
    if (index < 0) continue
    const key = item.slice(0, index).trim().toLowerCase()
    const path = item.slice(index + 1).trim()
    if (!isCharacterSymbolType(key)) continue
    if (path === '' || path.toLowerCase() === 'none') sounds[key] = ''
    else if (isSoundPath(path)) sounds[key] = path
  }
  return sounds
}

/**
 * NEXT_PUBLIC_CHARACTER_SYMBOL_SOUND_VOLUMES の形式（`laugh=0.8,anger=0.3`）を読む。
 * 記号ごとの音量（0〜1）で、全体の音量に掛ける。指定のない記号は 1。
 */
export const parseCharacterSymbolSoundVolumes = (
  value: string | undefined
): Record<CharacterSymbolType, number> => {
  const volumes = Object.fromEntries(
    CHARACTER_SYMBOLS.map((s) => [s, 1])
  ) as Record<CharacterSymbolType, number>
  if (!value) return volumes
  for (const item of value.split(',')) {
    const [rawKey, rawVolume] = item.split('=')
    const key = rawKey?.trim().toLowerCase()
    const volume = Number(rawVolume?.trim())
    if (
      isCharacterSymbolType(key) &&
      rawVolume?.trim() &&
      Number.isFinite(volume)
    ) {
      volumes[key] = clampVolume(volume)
    }
  }
  return volumes
}

export type CharacterSymbolSoundSettings = {
  /** 全体の音量（0〜1）。0 なら鳴らさない */
  masterVolume: number
  /** 記号ごとの音のパス。空なら鳴らさない。項目が無ければ同梱の音 */
  sounds: Partial<Record<CharacterSymbolType, string>>
  /** 記号ごとの音量（0〜1）。項目が無ければ 1 */
  volumes: Partial<Record<CharacterSymbolType, number>>
}

/**
 * 記号を出すときに鳴らす音と実際の音量（全体 × 記号ごと）を決める。鳴らさないなら null。
 */
export const resolveCharacterSymbolSound = (
  type: CharacterSymbolType,
  { masterVolume, sounds, volumes }: CharacterSymbolSoundSettings
): { src: string; volume: number } | null => {
  const raw = sounds[type]
  const src = (
    raw === undefined ? defaultCharacterSymbolSound(type) : raw
  ).trim()
  if (!src || !isSoundPath(src)) return null
  const perSymbol = volumes[type]
  const volume = clampVolume(
    (Number.isFinite(masterVolume)
      ? masterVolume
      : DEFAULT_CHARACTER_SYMBOL_SOUND_VOLUME) *
      (perSymbol !== undefined && Number.isFinite(perSymbol) ? perSymbol : 1)
  )
  if (volume <= 0) return null
  return { src, volume }
}

const SYMBOL_PROMPT_LABELS: Record<CharacterSymbolType, string> = {
  idea: '閃いた・いいことを思いついた（頭の横に電球）',
  notice: '何かに気づいた・ハッとした（頭の横に「！」）',
  down: '落ち込んだ・がっかりした（顔に縦線）',
  laugh: '笑った・楽しくてたまらない（頭の横に音符とキラキラ）',
  anger: '怒った・ムッとした（頭に怒りマーク）',
  sweat: '焦った・困った（頭の横に汗）',
  shy: '照れた・恥ずかしい（頬に赤みと斜線）',
  love: '好き・大好き（頭の横にハート）',
}

/**
 * AI に記号タグの使い方を伝える文。システムプロンプトの後ろに足す。
 */
export const buildCharacterSymbolPrompt = (
  faces: CharacterSymbolFaces = DEFAULT_CHARACTER_SYMBOL_FACES
): string =>
  [
    '記号タグを使うと、キャラクターの頭の横に漫画のような記号を出せます。',
    '利用可能な記号:',
    ...CHARACTER_SYMBOLS.map(
      (s) =>
        `- ${s}: ${SYMBOL_PROMPT_LABELS[s]}。[${s}]だけなら表情は${faces[s] ?? DEFAULT_CHARACTER_SYMBOL_FACES[s]}`
    ),
    '書式: 感情タグの代わりに [idea] のように書く。表情を選びたいときは [surprised+idea] のように「感情+記号」と書く。',
    '[angry] は表情だけ、怒りマークを出すときは [anger] と書く（[angry+anger] と同じ）。',
    '記号は気持ちが大きく動いたその文にだけ付け、毎回や続けては使わないこと。',
    '例: [idea]あっ、いいこと思いついた！ [sad+down]また負けちゃった… [anger]もう、笑わないでよ！ [shy]そ、そんなに褒めないで…',
  ].join('\n')
