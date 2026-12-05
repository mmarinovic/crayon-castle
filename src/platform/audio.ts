export const AudioWakeEvents = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const

declare global {
  interface Navigator {
    readonly audioSession?: { type: string }
  }
}

const preferPlaybackSession = (): void => {
  try {
    const session = globalThis.navigator?.audioSession
    if (session !== undefined && session.type !== "playback") {
      session.type = "playback"
    }
  } catch {
    return
  }
}

export const startAudio = (context: AudioContext): void => {
  preferPlaybackSession()
  if (context.state !== "running") {
    void context.resume().catch(() => undefined)
  }
  const source = context.createBufferSource()
  source.buffer = context.createBuffer(1, 1, context.sampleRate)
  source.connect(context.destination)
  source.start(0)
}
