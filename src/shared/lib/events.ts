import { listen, type UnlistenFn } from "@tauri-apps/api/event"

/**
 * Subscribes to a Tauri event and returns an idempotent cleanup function.
 * Handles the race where a component unmounts before `listen()` resolves.
 */
export function listenEvent<T>(
  event: string,
  handler: (payload: T) => void,
): () => void {
  let disposed = false
  let unlisten: UnlistenFn | undefined

  listen<T>(event, (message) => handler(message.payload))
    .then((off) => {
      if (disposed) off()
      else unlisten = off
    })
    .catch(() => undefined)

  return () => {
    disposed = true
    unlisten?.()
    unlisten = undefined
  }
}
