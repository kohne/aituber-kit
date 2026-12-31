/**
 * EmotionFaceHandler - speakQueue との連携用ハンドラー。
 *
 * キャラクターの絵は別ページ（emotion-face）が OBS 側で描画するので、
 * こちらは音声再生と、AnalyserNode による RMS の算出・送信だけを担当する。
 */

import { logger } from '@/lib/logger'
import { LipSync } from '@/features/lipSync/lipSync'
import { Talk } from '../messages/messages'
import type { PlaybackObserver } from '../messages/characterRenderer'
import { emotionFaceClient } from './emotionFaceClient'

/** 音量を送る間隔。表示側の最短表示時間(90ms)より短くしておく。 */
const LEVEL_INTERVAL_MS = 50

/** 再生終了通知が来なかった場合の保険（PNGTuberHandler と同じ扱い）。 */
const FINISH_FALLBACK_MS = 30000

export class EmotionFaceHandler {
  private static lipSync: LipSync | null = null
  private static timeDomainData: Float32Array | null = null
  private static levelTimer: ReturnType<typeof setInterval> | null = null

  private static ensureLipSync(): LipSync {
    if (!this.lipSync) {
      // forceStart: 配信中はユーザー操作を挟まずに再生を始めたい
      this.lipSync = new LipSync(new AudioContext(), { forceStart: true })
      this.timeDomainData = new Float32Array(this.lipSync.analyser.fftSize)
    }
    return this.lipSync
  }

  /** AnalyserNode の波形から RMS を求める。 */
  private static currentRms(): number {
    const lipSync = this.lipSync
    const data = this.timeDomainData
    if (!lipSync || !data) return 0

    lipSync.analyser.getFloatTimeDomainData(data)
    let sum = 0
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i]
    }
    return Math.sqrt(sum / data.length)
  }

  private static startLevelLoop(): void {
    if (this.levelTimer) return
    this.levelTimer = setInterval(() => {
      emotionFaceClient.sendLevel(this.currentRms())
    }, LEVEL_INTERVAL_MS)
  }

  private static stopLevelLoop(): void {
    if (!this.levelTimer) return
    clearInterval(this.levelTimer)
    this.levelTimer = null
  }

  /**
   * TTS 音声を再生しながら、感情と音量を emotion-face へ送る。
   */
  static async speak(
    audioBuffer: ArrayBuffer,
    talk: Talk,
    isNeedDecode: boolean = true,
    observer?: PlaybackObserver
  ): Promise<void> {
    // 感情は再生開始前に送る（表示側は 150ms かけてクロスフェードする）
    emotionFaceClient.sendEmotion(talk.emotion)

    const lipSync = this.ensureLipSync()

    await new Promise<void>((resolve) => {
      let resolved = false
      const finish = () => {
        if (resolved) return
        resolved = true
        this.stopLevelLoop()
        emotionFaceClient.sendSpeakingEnd()
        resolve()
      }

      lipSync
        .playFromArrayBuffer(audioBuffer, finish, isNeedDecode, 24000, () => {
          this.startLevelLoop()
          observer?.onPlaybackStart?.()
        })
        .catch((e: Error) => {
          logger.error('EmotionFace speak error:', e)
          finish()
        })

      setTimeout(finish, FINISH_FALLBACK_MS)
    })
  }

  /**
   * ストリーミング(PCM16)再生。realtime API 経由の発話で使われる。
   */
  static async speakPcm16Stream(
    stream: ReadableStream<Uint8Array>,
    talk: Talk,
    sampleRate: number,
    observer?: PlaybackObserver
  ): Promise<void> {
    emotionFaceClient.sendEmotion(talk.emotion)

    const lipSync = this.ensureLipSync()
    try {
      await lipSync.playPcm16Stream(stream, undefined, sampleRate, () => {
        this.startLevelLoop()
        observer?.onPlaybackStart?.()
      })
    } finally {
      this.stopLevelLoop()
      emotionFaceClient.sendSpeakingEnd()
    }
  }

  /**
   * 音声を停止し、表示側の口も閉じる。
   */
  static stopSpeaking(): void {
    this.stopLevelLoop()
    this.lipSync?.stopCurrentPlayback()
    emotionFaceClient.sendSpeakingEnd()
  }

  /**
   * 発話完了後のアイドル状態。他のレンダラーと同じく neutral に戻す。
   */
  static async resetToIdle(): Promise<void> {
    this.stopLevelLoop()
    emotionFaceClient.sendSpeakingEnd()
    emotionFaceClient.sendEmotion('neutral')
  }
}
