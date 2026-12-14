import { expect, test, type Page } from '@playwright/test'

const VIEWPORT = { width: 1200, height: 640 }

type Session = { nickname: string; expiresAt: string; avatar: string } | null

const server = (over: Record<string, unknown> = {}) => ({
  fullname: 'Лобби',
  status: 'online',
  online: 132,
  max: 300,
  thumbnail: '',
  players: [],
  available: true,
  description: 'Главный хаб Biomebay: здесь начинается путешествие по мирам сервера.',
  runtime: { minecraft: '1.20.4', loader: 'fabric', loaderVersion: '0.16.14', java: 21 },
  ...over,
})

/** Stubs the Tauri IPC bridge; the real commands are unavailable in a browser. */
function mockIpc(arg: { session: Session; loginOutcome?: unknown; loginError?: string }) {
  const prefetch = { server: null, minecraft: null, running: false, ready: false, error: null }

  const internals = {
    metadata: {
      currentWindow: { label: 'main' },
      currentWebview: { windowLabel: 'main', label: 'main' },
    },
    transformCallback: (callback: unknown) => {
      const id = Math.floor(Math.random() * 1e6)
      ;(window as unknown as Record<number, unknown>)[id] = callback
      return id
    },
    unregisterCallback: () => {},
    convertFileSrc: (path: string) => path,
    invoke: async (command: string) => {
      if (command === 'auth_validate') return arg.session
      if (command === 'auth_login') {
        if (arg.loginError) throw new Error(arg.loginError)
        return arg.loginOutcome ?? null
      }
      if (command === 'game_status') return null
      if (command === 'prefetch_status') return {}
      if (command === 'prefetch') return prefetch
      return null
    },
    plugins: {},
  }

  Object.defineProperty(window, '__TAURI_INTERNALS__', { value: internals, configurable: true })
  ;(window as unknown as Record<string, unknown>).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener: () => {},
  }

  localStorage.removeItem('deviceStatus')

  if (arg.session) {
    localStorage.setItem('isAuthed', '1')
    localStorage.setItem('nickname', arg.session.nickname)
    localStorage.setItem('avatar', arg.session.avatar)
  } else {
    localStorage.removeItem('isAuthed')
    localStorage.removeItem('nickname')
  }
}

async function seed(page: Page, arg: {
  session: Session
  servers: ReturnType<typeof server>[]
  loginOutcome?: unknown
  loginError?: string
}) {
  await page.addInitScript(mockIpc, arg)

  const status = {
    data: {
      proxy: server(),
      servers: Object.fromEntries(arg.servers.map((entry, index) => [`server${index}`, entry])),
    },
  }
  const news = {
    data: {
      data: [{ id: '1', imageUrl: '', title: 'Заголовок новости' }],
      meta: {},
    },
  }

  await page.route('https://api.fasberry.fun/**', (route) => {
    const url = route.request().url()

    if (url.includes('server/status')) return route.fulfill({ json: status })
    if (url.includes('news/list')) return route.fulfill({ json: news })

    return route.fulfill({ json: { data: {} } })
  })
}

const rect = (page: Page, selector: string) =>
  page.evaluate((value) => {
    const element = document.querySelector(value)

    if (!element) return null

    const box = element.getBoundingClientRect()

    return {
      x: Math.round(box.x),
      y: Math.round(box.y),
      width: Math.round(box.width),
      height: Math.round(box.height),
      right: Math.round(box.right),
      bottom: Math.round(box.bottom),
    }
  }, selector)

test('the server list keeps card heights and scrolls instead of squeezing', async ({ page }) => {
  const servers = Array.from({ length: 8 }, (_, index) =>
    server({ fullname: `Сервер ${index}`, available: index !== 2 }),
  )

  await seed(page, {
    session: { nickname: 'Steve_The_Miner_With_A_Very_Long_Name', expiresAt: '2030', avatar: '' },
    servers,
  })
  await page.goto('/')
  await expect(page.getByText('Играть', { exact: false })).toBeVisible()

  const layout = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('main .h-36')].filter((element) =>
      element.className.includes('rounded-xl'),
    )
    const list = cards[0]?.parentElement

    return {
      cards: cards.map((card) => Math.round(card.getBoundingClientRect().height)),
      list: list ? { client: list.clientHeight, scroll: list.scrollHeight } : null,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      viewport: document.documentElement.clientHeight,
    }
  })

  expect(layout.cards.length).toBe(8)
  for (const height of layout.cards) expect(height).toBe(144)
  expect(layout.list?.scroll ?? 0).toBeGreaterThan(layout.list?.client ?? 0)
  expect(layout.overflow).toBe(0)
  expect(await rect(page, 'main')).toMatchObject({ y: 56, bottom: layout.viewport })

  // The nickname badge truncates instead of pushing the window controls away.
  const close = await page.getByRole('button', { name: '✕' }).boundingBox()
  expect((close?.x ?? Infinity) + (close?.width ?? 0)).toBeLessThanOrEqual(VIEWPORT.width)

  const badge = await page.getByText('Steve_The_Miner_With_A_Very_Long_Name').boundingBox()
  expect(badge?.width ?? Infinity).toBeLessThan(200)
})

test('the auth screen keeps the window controls on top', async ({ page }) => {
  await seed(page, { session: null, servers: [server()] })
  await page.goto('/auth')

  await expect(page.getByLabel('Никнейм')).toBeVisible()

  // Nothing behind the auth gate: no main/news tabs and no settings drawer.
  await expect(page.getByText('Настройки', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Новости', { exact: true })).toHaveCount(0)

  const header = await rect(page, 'header')
  const form = await rect(page, 'form')

  expect(header).toMatchObject({ x: 0, y: 0, width: VIEWPORT.width, height: 56 })
  expect(form?.y ?? 0).toBeGreaterThan(56)
  expect(Math.abs((form?.x ?? 0) + (form?.width ?? 0) / 2 - VIEWPORT.width / 2)).toBeLessThan(2)

  const close = await page.getByRole('button', { name: '✕' }).boundingBox()
  expect((close?.x ?? Infinity) + (close?.width ?? 0)).toBeLessThanOrEqual(VIEWPORT.width)
})

test('auth exposes password and the QR slot', async ({ page }) => {
  await seed(page, { session: null, servers: [server()] })
  await page.goto('/auth')

  const nickname = page.getByLabel('Никнейм')
  const password = page.getByLabel('Пароль')

  await expect(nickname).toBeVisible()
  await expect(nickname).toHaveAttribute('autocomplete', 'username')
  await expect(password).toBeVisible()
  await expect(password).toHaveAttribute('autocomplete', 'current-password')
  await expect(page.getByRole('button', { name: 'Войти по QR-коду' })).toBeVisible()
  await expect(page.getByText('По паролю')).toHaveCount(0)

  await page.getByRole('button', { name: 'Войти по QR-коду' }).click()
  await expect(page.getByText('Вход по QR-коду', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(page.getByLabel('Никнейм')).toBeVisible()
})

test('the 2FA step replaces the password form and explains backup codes', async ({ page }) => {
  await seed(page, {
    session: null,
    servers: [server()],
    loginOutcome: { status: 'requires_2fa', challenge: 'challenge-1234567890' },
  })
  await page.goto('/auth')

  await page.getByLabel('Никнейм').fill('Player')
  await page.getByLabel('Пароль').fill('Testpass123')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()

  await expect(page.getByText('Введите код из приложения-аутентификатора или резервный код.')).toBeVisible()
  await expect(page.getByLabel('Код или резервный код')).toBeVisible()
  await expect(page.getByLabel('Пароль')).toHaveCount(0)
})

test('rate limit and network errors are shown as localized text', async ({ page }) => {
  await seed(page, { session: null, servers: [server()], loginError: 'TOO_MANY_REQUESTS' })
  await page.goto('/auth')

  await page.getByLabel('Никнейм').fill('Player')
  await page.getByLabel('Пароль').fill('Testpass123')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByText('Слишком много попыток. Попробуйте позже.')).toBeVisible()

  await page.reload()
  await seed(page, { session: null, servers: [server()], loginError: 'NETWORK' })
  await page.goto('/auth')
  await page.getByLabel('Никнейм').fill('Player')
  await page.getByLabel('Пароль').fill('Testpass123')
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByText('Нет связи с сервером. Проверьте интернет и попробуйте снова.')).toBeVisible()
})

test('a deep link to /news survives the session restore', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server()],
  })
  await page.goto('/news')

  await expect(page.getByText('Заголовок новости')).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/news')
})
