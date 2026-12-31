import { useEffect } from 'react'

import settingsStore from '@/features/stores/settings'
import { emotionFaceClient } from '@/features/emotionFace/emotionFaceClient'

/**
 * modelType が 'emotionface' のときだけ emotion-face 表示ページへの接続を維持する。
 * 描画は行わないので何もレンダリングしない。
 */
const EmotionFaceManager = () => {
  const modelType = settingsStore((s) => s.modelType)
  const emotionFaceUrl = settingsStore((s) => s.emotionFaceUrl)

  useEffect(() => {
    // 有効なら接続、無効になったら切断する
    emotionFaceClient.sync()
  }, [modelType, emotionFaceUrl])

  useEffect(() => {
    return () => {
      emotionFaceClient.disconnect()
    }
  }, [])

  return null
}

export default EmotionFaceManager
