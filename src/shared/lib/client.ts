import ky from "ky"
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

export const client = ky.create({
  prefixUrl: import.meta.env.VITE_API_URL,
  timeout: 5000,
  headers: {
    "X-CLIENT": import.meta.env.VITE_CLIENT_ID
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
        }

        return error
      },
    ],
  },
})