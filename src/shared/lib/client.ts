import { createSignal } from "solid-js"
import createClient, { type Client } from "openapi-fetch"
import type { paths } from "../gen/schema"
import { clearSession } from "../components/auth.model"

/** Network reachability, shown as a banner by the layout. */
export const [offline, setOffline] = createSignal(!navigator.onLine)

window.addEventListener("online", () => setOffline(false))
window.addEventListener("offline", () => setOffline(true))

const TIMEOUT_MS = 5000

function forceAuth() {
  clearSession()

  if (window.location.pathname !== "/auth") {
    window.history.replaceState({}, "", "/auth")
    window.location.reload()
  }
}

/** Base resolved at runtime (Rust `api_base`) when the bundle has no VITE_API_URL. */
let runtimeBase: string | null = null
let typed: Client<paths> | null = null

export function setApiBase(url: string) {
  runtimeBase = url.replace(/\/+$/, "")
  typed = null
}

function apiBase(): string {
  const base = (runtimeBase ?? import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")

  if (!base) throw new Error("API base is not configured")

  return base
}

/**
 * Bounded request, offline detection and the 401 redirect. A plain fetch is
 * passed to openapi-fetch so readable 4xx bodies are not thrown away.
 */
function createFetch(): (input: Request) => Promise<Response> {
  const base = apiBase()

  return async (request) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    const cancel = () => controller.abort()

    if (request.signal.aborted) controller.abort()
    else request.signal.addEventListener("abort", cancel, { once: true })

    try {
      const response = await fetch(request, { signal: controller.signal })
      setOffline(false)

      // Any authed endpoint may answer 401 once the session is gone.
      if (response.status === 401) forceAuth()

      return response
    } catch (error) {
      setOffline(true)

      const message = error instanceof Error
        ? (error.name === "AbortError" ? "Request timed out" : error.message)
        : String(error)

      // Keep the origin in the message: a staging build with a wrong base
      // otherwise reports a bare "Load failed".
      throw new Error(`${message} (${base})`)
    } finally {
      clearTimeout(timer)
      request.signal.removeEventListener("abort", cancel)
    }
  }
}

/** Typed client from the generated OpenAPI schema (`bun run gen:openapi`). */
export function api(): Client<paths> {
  if (typed) return typed

  typed = createClient<paths>({
    baseUrl: apiBase(),
    fetch: createFetch(),
  })

  return typed
}

/** One-shot reachability probe; returns the failure text or null. */
export async function probeApi(): Promise<string | null> {
  const base = apiBase()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    await fetch(`${base}/server/status`, { method: "GET", signal: controller.signal })
    return null
  } catch (error) {
    return `${base}: ${String(error)}`
  } finally {
    clearTimeout(timer)
  }
}
