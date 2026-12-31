/**
 * emotion-face（静止画ベースのキャラクター表示ページ）への送信クライアント。
 *
 * 表示ページ側は AnalyserNode を持たず、受け取った音量をそのまま閾値判定するだけなので、
 * RMS の計算と送信はこちら側の責務。
 *
 * 送信するメッセージ:
 *   { "type": "emotion", "emotion": "happy" }
 *   { "type": "level", "rms": 0.21 }
 *   { "speaking": false }
 *
 * modelType が 'emotionface' のときだけ接続・送信する。
 */

import { logger } from '@/lib/logger'
import settingsStore from '@/features/stores/settings'
import { ALL_EMOTION_TAGS } from '@/features/messages/messages'

/**
 * emotion-face が持つ感情は 8 種類（AITuberKit の 6 種類 + annoyed / smug）。
 * 発話タグはそのまま送り、知らない名前だけ neutral に倒す
 * （表示側にその絵が無いと表情が変わらないままになるため）。
 */
const KNOWN_EMOTIONS = new Set<string>(ALL_EMOTION_TAGS)

const RECONNECT_MS = 3000

export class EmotionFaceClient {
  private socket: WebSocket | null = null
  private connectedUrl: string | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private lastSentLevel: number | null = null

  /** 現在の設定で送信して良いか。 */
  private isEnabled(): boolean {
    return settingsStore.getState().modelType === 'emotionface'
  }

  private getUrl(): string {
    return settingsStore.getState().emotionFaceUrl
  }

  /** 設定が変わったときに呼ぶ。有効なら接続、無効なら切断する。 */
  sync(): void {
    if (!this.isEnabled()) {
      this.disconnect()
      return
    }
    const url = this.getUrl()
    if (this.connectedUrl && this.connectedUrl !== url) {
      // 接続先が変わったら張り直す
      this.disconnect()
    }
    this.connect()
  }

  connect(): void {
    if (typeof window === 'undefined' || !this.isEnabled()) return
    if (this.socket) return

    const url = this.getUrl()
    if (!url) return

    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch (error) {
      logger.warn('EmotionFace: WebSocket を作成できません', error)
      this.scheduleReconnect()
      return
    }

    this.socket = socket
    this.connectedUrl = url

    socket.onopen = () => {
      logger.log(`EmotionFace: 接続しました (${url})`)
    }
    socket.onclose = () => {
      this.socket = null
      this.connectedUrl = null
      // 表示ページ側が落ちていても配信は続くので、黙って再接続を試みる
      this.scheduleReconnect()
    }
    socket.onerror = () => {
      // onclose も必ず来るので、ここでは何もしない
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    const socket = this.socket
    this.socket = null
    this.connectedUrl = null
    this.lastSentLevel = null
    if (socket) {
      socket.onclose = null
      socket.onerror = null
      socket.close()
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || !this.isEnabled()) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, RECONNECT_MS)
  }

  private send(payload: Record<string, unknown>): void {
    if (!this.isEnabled()) return
    if (!this.socket) {
      // 発話が始まってから初めて有効になった場合に備えて、送信時にも接続を試みる
      this.connect()
      return
    }
    if (this.socket.readyState !== WebSocket.OPEN) return
    try {
      this.socket.send(JSON.stringify(payload))
    } catch (error) {
      logger.warn('EmotionFace: 送信に失敗しました', error)
    }
  }

  sendEmotion(emotion?: string): void {
    const name = (emotion ?? '').toLowerCase()
    this.send({
      type: 'emotion',
      emotion: KNOWN_EMOTIONS.has(name) ? name : 'neutral',
    })
  }

  /** 口パク用の音量。無音が続いている間は送り続けない（表示側は silenceMs で閉じる）。 */
  sendLevel(rms: number): void {
    const value = Number.isFinite(rms) ? Math.max(0, rms) : 0
    if (value === 0 && this.lastSentLevel === 0) return
    this.lastSentLevel = value
    this.send({ type: 'level', rms: value })
  }

  /** 発話終了。表示側の口を即座に閉じる。 */
  sendSpeakingEnd(): void {
    this.lastSentLevel = null
    this.send({ speaking: false })
  }
}

export const emotionFaceClient = new EmotionFaceClient()
