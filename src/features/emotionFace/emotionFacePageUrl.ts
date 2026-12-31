/**
 * 送信先 WebSocket URL から、emotion-face の表示ページ URL を導く。
 *
 * 表示ページとリレーサーバは同じサーバ（既定 http://localhost:8765/）なので、
 * 設定項目を二つに増やさず WebSocket URL から機械的に決める。
 *   ws://localhost:8765/ws  → http://localhost:8765/?ws=ws%3A%2F%2Flocalhost%3A8765%2Fws
 */
export const toEmotionFacePageUrl = (wsUrl: string): string | null => {
  if (!wsUrl) return null
  try {
    const parsed = new URL(wsUrl)
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return null
    const scheme = parsed.protocol === 'wss:' ? 'https:' : 'http:'
    // 表示ページには、接続先を明示して渡す（既定のポートを変えていても合うように）
    return `${scheme}//${parsed.host}/?ws=${encodeURIComponent(wsUrl)}`
  } catch {
    return null
  }
}
