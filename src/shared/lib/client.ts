import ky, { type KyInstance, type Options } from "ky"
import { createSignal } from "solid-js"

/** Network reachability, shown as a banner by the layout. */
export const [offline, setOffline] = createSignal(!navigator.onLine)

window.addEventListener("online", () => setOffline(false))
window.addEventListener("offline", () => setOffline(true))

function forceAuth() {
  localStorage.removeItem("isAuthed")
  localStorage.removeItem("nickname")

  if (window.location.pathname !== "/auth") {
    window.history.replaceState({}, "", "/auth")
    window.location.reload()
  }
}

/** Base resolved at runtime (Rust `api_base`) when the bundle has no VITE_API_URL. */
let runtimeBase: string | null = null
let instance: KyInstance | null = null

export function setApiBase(url: string) {
  runtimeBase = url.replace(/\/+$/, "")
  instance = null
}

function apiBase(): string {
  const base = (runtimeBase ?? import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")

  if (!base) throw new Error("API base is not configured")

  return base
}

function http(): KyInstance {
  if (instance) return instance

  const base = apiBase()

  instance = ky.create({
    prefixUrl: base,
    timeout: 5000,
    headers: {
      "X-CLIENT": import.meta.env.VITE_CLIENT_ID,
    },
    hooks: {
      afterResponse: [
        (_request, _options, response) => {
          setOffline(false)

          // Any authed endpoint may answer 401 once the session is gone.
          if (response.status === 401) forceAuth()

          return response
        },
      ],
      beforeError: [
        (error) => {
          // fetch failures surface as TypeError, timeouts as TimeoutError.
          if (error instanceof TypeError || error.name === "TimeoutError") {
            setOffline(true)
            // Keep the origin in the message: a staging build with a wrong base
            // otherwise reports a bare "Load failed".
            error.message = `${error.message} (${base})`
          }

          return error
        },
      ],
    },
  })

  return instance
}

export const client = (input: string, options?: Options) => http()(input, options)

/** One-shot reachability probe; returns the failure text with the origin, or null. */
export async function probeApi(): Promise<string | null> {
  const base = apiBase()

  try {
    await fetch(`${base}/server/status`, { method: "GET" })
    return null
  } catch (error) {
    return `${base}: ${String(error)}`
  }
}
