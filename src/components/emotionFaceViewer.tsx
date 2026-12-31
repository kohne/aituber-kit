'use client'

import { useSyncExternalStore } from 'react'

import settingsStore from '@/features/stores/settings'
import EmotionFaceManager from '@/components/emotionFaceManager'
import { toEmotionFacePageUrl } from '@/features/emotionFace/emotionFacePageUrl'

/**
 * emotion-face の表示ページを、キャラクターレイヤーに埋め込んで表示する。
 *
 * 立ち絵の描画自体は emotion-face 側のページが行い（感情・音量は WebSocket 経由で届く）、
 * ここはその置き場所と拡大率・位置だけを受け持つ。
 * VRM ビューアと同じ z-5 に置くので、会話ログや入力欄はこの上に重なる。
 */
const EmotionFaceViewer = () => {
  const emotionFaceUrl = settingsStore((s) => s.emotionFaceUrl)
  const scale = settingsStore((s) => s.emotionFaceScale)
  const offsetX = settingsStore((s) => s.emotionFaceOffsetX)
  const offsetY = settingsStore((s) => s.emotionFaceOffsetY)

  // iframe はクライアントでのみ描画する。
  // 保存済みの接続先が env 既定値と違う場合に、SSR の src と食い違わせないため。
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  const pageUrl = toEmotionFacePageUrl(emotionFaceUrl)

  return (
    <>
      {/* WebSocket 接続の管理（描画はしない） */}
      <EmotionFaceManager />

      <div className="absolute top-0 left-0 w-screen h-[100svh] z-5 overflow-hidden pointer-events-none">
        {isMounted && pageUrl && (
          <iframe
            key={pageUrl}
            src={pageUrl}
            title="emotion-face"
            className="w-full h-full border-0 bg-transparent"
            style={{
              transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
              transformOrigin: '50% 50%',
            }}
            // 立ち絵を映すだけなので、余計な権限は渡さない
            sandbox="allow-scripts allow-same-origin"
            scrolling="no"
          />
        )}
      </div>
    </>
  )
}

export default EmotionFaceViewer
