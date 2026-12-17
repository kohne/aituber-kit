/**
 * @jest-environment jsdom
 */

jest.mock('@/features/vrmViewer/viewer', () => ({
  Viewer: jest.fn().mockImplementation(() => ({
    model: null,
  })),
}))
jest.mock('pixi-live2d-display-lipsyncpatch', () => ({}))
jest.mock('@/features/memory/memoryStoreSync', () => ({
  addEmbeddingsToMessages: jest.fn((msgs: unknown[]) => Promise.resolve(msgs)),
}))
jest.mock('@/features/messages/messageSelectors', () => ({
  messageSelectors: {
    cutImageMessage: (chatLog: unknown[]) => chatLog,
    sanitizeMessageForStorage: (msg: unknown) => msg,
  },
}))

describe('homeStore persistence debounce', () => {
  const storageKey = 'aitube-kit-home'

  beforeEach(() => {
    jest.resetModules()
    jest.useFakeTimers()
    localStorage.clear()
    ;(global as typeof globalThis & { fetch: jest.Mock }).fetch = jest
      .fn()
      .mockResolvedValue({
        ok: true,
      })
  })

  afterEach(() => {
    jest.runOnlyPendingTimers()
    jest.useRealTimers()
    jest.restoreAllMocks()
    localStorage.clear()
    delete (global as { fetch?: unknown }).fetch
  })

  it('debounces repeated chat log persistence during streaming updates', async () => {
    const setItemSpy = jest.spyOn(Storage.prototype, 'setItem')
    const homeStore = require('@/features/stores/home').default

    homeStore.setState({ chatLog: [] })
    setItemSpy.mockClear()

    homeStore.getState().upsertMessage({
      id: 'assistant-stream',
      role: 'assistant',
      content: 'a',
    })
    homeStore.getState().upsertMessage({
      id: 'assistant-stream',
      content: 'ab',
    })
    homeStore.getState().upsertMessage({
      id: 'assistant-stream',
      content: 'abc',
    })

    await Promise.resolve()
    expect(setItemSpy).not.toHaveBeenCalledWith(storageKey, expect.any(String))

    jest.advanceTimersByTime(800)

    expect(setItemSpy).toHaveBeenCalledTimes(1)
    expect(setItemSpy).toHaveBeenLastCalledWith(
      storageKey,
      expect.stringContaining('"content":"abc"')
    )
  })

  it('keeps browser history and stops server saves after access is denied', async () => {
    const fetchMock = jest.mocked(fetch)
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({ errorCode: 'ServerSecretAccessDenied' }),
    } as Response)
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    const homeStore = require('@/features/stores/home').default

    homeStore.getState().upsertMessage({ role: 'user', content: 'hello' })
    await jest.advanceTimersByTimeAsync(2000)

    homeStore.getState().upsertMessage({ role: 'assistant', content: 'hi' })
    await jest.advanceTimersByTimeAsync(2000)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(errorSpy).not.toHaveBeenCalled()
    expect(JSON.parse(localStorage.getItem(storageKey)!).state.chatLog).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ content: 'hello' }),
        expect.objectContaining({ content: 'hi' }),
      ])
    )
  })

  it('reports other save errors and retries when the chat changes', async () => {
    const fetchMock = jest.mocked(fetch)
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => {
        throw new SyntaxError('Expected JSON')
      },
    } as unknown as Response)
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})
    const homeStore = require('@/features/stores/home').default

    homeStore.getState().upsertMessage({ role: 'user', content: 'hello' })
    await jest.advanceTimersByTimeAsync(2000)

    homeStore.getState().upsertMessage({ role: 'assistant', content: 'hi' })
    await jest.advanceTimersByTimeAsync(2000)

    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to save chat log:',
      'Forbidden'
    )
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
