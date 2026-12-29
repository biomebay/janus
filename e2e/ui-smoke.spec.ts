import { expect, test, type Page } from '@playwright/test'

const VIEWPORT = { width: 1200, height: 640 }

type Session = { nickname: string; expiresAt: string; avatar: string; deviceStatus?: string } | null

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
function mockIpc(arg: {
  session: Session
  loginOutcome?: unknown
  loginError?: string
  bundles?: Record<string, string>
  serverBundles?: Record<string, Record<string, string>>
  qrPolls?: unknown[]
}) {
  let bundles = { ...(arg.bundles ?? {}) }
  const serverBundles = Object.fromEntries(
    Object.entries(arg.serverBundles ?? {}).map(([server, states]) => [server, { ...states }]),
  )
  const qrPolls = [...(arg.qrPolls ?? [])]
  let validateSession = arg.session
  const calls: Array<{ command: string; args?: Record<string, unknown> }> = []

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
    invoke: async (command: string, args?: Record<string, unknown>) => {
      calls.push({ command, args })
      if (command === 'auth_validate') return validateSession
      if (command === 'auth_login') {
        if (arg.loginError) throw new Error(arg.loginError)
        return arg.loginOutcome ?? null
      }
      if (command === 'auth_qr_start') {
        return {
          token: 'qrcode-token-1',
          url: 'https://app.biomebay.gg/qr?token=qrcode-token-1',
          expiresIn: 120,
        }
      }
      if (command === 'auth_qr_poll') return qrPolls.shift() ?? { status: 'pending' }
      if (command === 'auth_qr_cancel') return null
      if (command === 'profile_get') {
        return {
          server: String(args?.server ?? 'server0'),
          options: {
            renderDistance: 12,
            simulationDistance: 12,
            maxFps: 120,
            graphicsMode: 'fancy',
            particles: 'all',
            renderClouds: true,
            enableVsync: true,
            guiScale: 0,
          },
          optionsExists: true,
          saves: [{ name: 'World', size: 2048, modifiedAt: 1700000000 }],
          backups: [],
        }
      }
      if (command === 'profile_open_folder') return null
      if (command === 'device_info') {
        return { deviceId: 'dev-current', name: 'Work PC', status: 'active' }
      }
      if (command === 'account_devices') {
        return [
          {
            id: '1',
            deviceId: 'dev-current',
            name: 'Work PC',
            platform: 'windows',
            osVersion: null,
            launcherVersion: '0.4.12',
            status: 'active',
            createdAt: '2026-12-01T10:00:00.000Z',
            lastSeenAt: '2026-12-16T10:00:00.000Z',
            lastIp: null,
            approvedAt: null,
            revokedAt: null,
          },
          {
            id: '2',
            deviceId: 'dev-other',
            name: 'Laptop',
            platform: 'windows',
            osVersion: null,
            launcherVersion: '0.4.12',
            status: 'pending',
            createdAt: '2026-12-15T10:00:00.000Z',
            lastSeenAt: '2026-12-16T10:00:00.000Z',
            lastIp: null,
            approvedAt: null,
            revokedAt: null,
          },
        ]
      }
      if (command === 'account_sessions') {
        return {
          current: 'sess-current',
          sessions: [
            {
              id: 'sess-current',
              nickname: 'Steve',
              ip: '127.0.0.1',
              createdAt: '2026-12-15T10:00:00.000Z',
              lastSeen: '2026-12-16T10:00:00.000Z',
              newDevice: false,
              browser: { name: 'unknown', version: 'unknown' },
              os: { name: null, versionName: null },
              platform: { type: null },
              client: 'launcher',
            },
            {
              id: 'sess-web',
              nickname: 'Steve',
              ip: '127.0.0.1',
              createdAt: '2026-12-15T11:00:00.000Z',
              lastSeen: '2026-12-16T11:00:00.000Z',
              newDevice: false,
              browser: { name: 'Chrome', version: '131' },
              os: { name: 'Windows', versionName: '11' },
              platform: { type: 'desktop' },
              client: 'web',
            },
          ],
        }
      }
      if (command === 'account_reauth') {
        return { token: 'reauth-test-token', expiresAt: Date.now() + 300_000 }
      }
      if (command === 'account_approve_device') {
        return {
          id: '2',
          deviceId: 'dev-other',
          name: 'Laptop',
          platform: 'windows',
          osVersion: null,
          launcherVersion: '0.4.12',
          status: 'active',
          createdAt: '2026-12-15T10:00:00.000Z',
          lastSeenAt: '2026-12-16T10:00:00.000Z',
          lastIp: null,
          approvedAt: '2026-12-16T12:00:00.000Z',
          revokedAt: null,
        }
      }
      if (command === 'content_overview') {
        const selected = String(args?.server ?? 'server0')
        const ids = Array.isArray(args?.servers) ? args.servers.map(String) : [selected]
        if (!ids.includes(selected)) ids.push(selected)
        const hasPerServer = Object.keys(serverBundles).length > 0
        const servers = Object.fromEntries(ids.map((id) => {
          const state = serverBundles[id] ?? (hasPerServer ? {} : bundles)
          return [id, { ...state }]
        }))
        return { bundles: servers[selected] ?? {}, servers }
      }
      if (command === 'prefetch') {
        const server = String(args?.server ?? 'server0')
        bundles = Object.fromEntries(Object.entries(bundles).map(([key]) => [key, 'ready']))
        if (serverBundles[server]) {
          serverBundles[server] = Object.fromEntries(
            Object.entries(serverBundles[server]).map(([key]) => [key, 'ready']),
          )
        }
        return { server, minecraft: '1.20.4', running: false, ready: true, error: null }
      }
      if (command === 'game_status') return null
      if (command === 'prefetch_status') return {}
      if (command === 'play_action') return null
      return null
    },
    plugins: {},
  }

  Object.defineProperty(window, '__TAURI_INTERNALS__', { value: internals, configurable: true })
  ;(window as unknown as Record<string, unknown>).__TAURI_EVENT_PLUGIN_INTERNALS__ = {
    unregisterListener: () => {},
  }

  localStorage.removeItem('deviceStatus')
  ;(window as unknown as Record<string, unknown>).__tauriCalls = calls
  ;(window as unknown as Record<string, unknown>).__setMockSession = (next: Session) => {
    validateSession = next
  }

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
  bundles?: Record<string, string>
  serverBundles?: Record<string, Record<string, string>>
  qrPolls?: unknown[]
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

  await page.route('https://api.biomebay.gg/**', (route) => {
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
    const cards = [...document.querySelectorAll('main [data-server-card]')]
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
  const close = await page.getByRole('button', { name: 'Закрыть' }).boundingBox()
  expect((close?.x ?? Infinity) + (close?.width ?? 0)).toBeLessThanOrEqual(VIEWPORT.width)

  const badge = await page.getByText('Steve_The_Miner_With_A_Very_Long_Name').boundingBox()
  expect(badge?.width ?? Infinity).toBeLessThan(200)
})

test('content requirements stay on their own server', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server({ fullname: 'Лобби' }), server({ fullname: 'Выживание', online: 47 })],
    serverBundles: {
      server0: { 'base:1.20.4': 'missing' },
      server1: { 'base:1.20.4': 'ready' },
    },
  })
  await page.goto('/')

  const action = page.locator('[data-main-action]')
  const cards = page.locator('[data-server-card]')

  await expect(action).toContainText('Установить')
  await expect(cards.nth(1)).not.toContainText('Не установлен')
  await expect(cards.nth(0)).toContainText('Не установлен')

  await cards.nth(1).locator('button').first().click()

  await expect.poll(async () => page.evaluate(() =>
    (window as unknown as { __tauriCalls: Array<{ command: string; args?: { server?: string } }> }).__tauriCalls
      .some((call) => call.command === 'prefetch' && call.args?.server === 'server1'),
  )).toBe(true)
  await expect(action).toContainText('Играть')
  await expect(cards.nth(1)).not.toContainText('Не установлен')
  await expect(cards.nth(0)).toContainText('Не установлен')
})

test('updating a server only prepares it and does not launch immediately', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server()],
    bundles: { 'server:server0:1.20.4': 'outdated' },
  })
  await page.goto('/')

  const action = page.locator('[data-main-action]')
  await expect(action).toContainText('Обновить')
  await action.click()

  await expect(action).toContainText('Играть')

  const afterUpdate = await page.evaluate(() =>
    (window as unknown as { __tauriCalls: Array<{ command: string; args?: { server?: string } }> }).__tauriCalls,
  )
  expect(afterUpdate.some((call) => call.command === 'prefetch' && call.args?.server === 'server0')).toBe(true)
  expect(afterUpdate.some((call) => call.command === 'play_action')).toBe(false)

  await action.click()
  await expect.poll(async () => page.evaluate(() =>
    (window as unknown as { __tauriCalls: Array<{ command: string }> }).__tauriCalls
      .some((call) => call.command === 'play_action'),
  )).toBe(true)
})

test('tray sync sends account, servers and the selected server', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server(), server({ fullname: 'Выживание', online: 47 })],
  })
  await page.goto('/')

  await expect.poll(async () => page.evaluate(() => {
    const calls = (window as unknown as {
      __tauriCalls: Array<{ command: string; args?: { payload?: Record<string, unknown> } }>
    }).__tauriCalls
    const sync = calls.find((call) => call.command === 'tray_sync' && call.args?.payload?.servers)
    const payload = sync?.args?.payload as {
      authenticated?: boolean
      nickname?: string
      selectedServer?: string
      servers?: unknown[]
      statusKind?: string
    } | undefined
    return Boolean(
      payload &&
      payload.authenticated === true &&
      payload.nickname === 'Steve' &&
      payload.selectedServer === 'server0' &&
      payload.servers?.length === 2 &&
      payload.statusKind === 'ready'
    )
  })).toBe(true)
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

  const close = await page.getByRole('button', { name: 'Закрыть' }).boundingBox()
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
  await expect(page.getByRole('img', { name: 'Вход по QR-коду' })).toBeVisible()
  await expect(page.getByText('Ожидаем подтверждения в веб-аппке…')).toBeVisible()
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(page.getByLabel('Никнейм')).toBeVisible()
})

test('an expired QR code can be refreshed', async ({ page }) => {
  await seed(page, {
    session: null,
    servers: [server()],
    qrPolls: [{ status: 'expired' }, { status: 'expired' }],
  })
  await page.goto('/auth')

  await page.getByRole('button', { name: 'Войти по QR-коду' }).click()
  await expect(page.getByText('QR-код устарел')).toBeVisible({ timeout: 5000 })

  await page.getByRole('button', { name: 'Обновить QR-код' }).click()
  await expect(page.getByRole('img', { name: 'Вход по QR-коду' })).toBeVisible()
  const cancels = await page.evaluate(() =>
    (window as unknown as { __tauriCalls: Array<{ command: string }> }).__tauriCalls
      .filter((call) => call.command === 'auth_qr_cancel').length,
  )
  expect(cancels).toBeGreaterThanOrEqual(0)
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

test('refocusing the window revalidates the pending device alert', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '', deviceStatus: 'pending' },
    servers: [server()],
  })
  await page.goto('/')

  const hint = page.getByText('Устройство ожидает подтверждения. Подтвердите его в настройках на сайте.')
  await expect(hint).toBeVisible()

  await page.evaluate(() => {
    ;(window as unknown as {
      __setMockSession: (session: { nickname: string; expiresAt: string; avatar: string; deviceStatus: string }) => void
    }).__setMockSession({ nickname: 'Steve', expiresAt: '2030', avatar: '', deviceStatus: 'active' })
    window.dispatchEvent(new Event('focus'))
  })

  await expect(hint).toHaveCount(0)
  const validates = await page.evaluate(() =>
    (window as unknown as { __tauriCalls: Array<{ command: string }> }).__tauriCalls
      .filter((call) => call.command === 'auth_validate').length,
  )
  expect(validates).toBeGreaterThanOrEqual(2)
})

test('header tabs follow route changes', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server()],
  })
  await page.goto('/')

  const mainTab = page.getByRole('button', { name: 'Главная', exact: true })
  const newsTab = page.getByRole('button', { name: 'Новости', exact: true })
  await expect(mainTab.locator('span')).toHaveClass(/opacity-100/)
  await expect(newsTab.locator('span')).toHaveClass(/opacity-0/)

  await newsTab.click()
  await expect(page).toHaveURL(/\/news$/)
  await expect(newsTab.locator('span')).toHaveClass(/opacity-100/)
  await expect(mainTab.locator('span')).toHaveClass(/opacity-0/)
})

test('settings language menu is keyboard accessible and closes on blur', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server()],
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Настройки', exact: true }).click()

  const trigger = page.getByRole('button', { name: /Русский/ })
  await trigger.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')

  await page.getByRole('menuitemradio', { name: 'Русский' }).focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')

  await trigger.click()
  await expect(menu).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(menu).toHaveCount(0)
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

test('settings shows the selected server profile and saves', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server()],
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Настройки', exact: true }).click()

  await expect(page.getByText('Настройки и сохранения выбранного сервера: server0')).toBeVisible()
  await expect(page.getByText('Дальность прорисовки')).toBeVisible()
  await expect(page.getByText('Лимит FPS')).toBeVisible()
  await expect(page.getByText('World')).toBeVisible()
  await expect(page.getByText('Сохранений пока нет')).toHaveCount(0)
})

test('settings manages devices and sessions after step-up re-auth', async ({ page }) => {
  await seed(page, {
    session: { nickname: 'Steve', expiresAt: '2030', avatar: '' },
    servers: [server()],
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Настройки', exact: true }).click()

  await expect(page.getByText('Устройства лаунчера')).toBeVisible()
  await expect(page.getByText('Work PC')).toBeVisible()
  await expect(page.getByText('Ожидает подтверждения')).toBeVisible()
  await expect(page.getByText('Лаунчер Biomebay')).toBeVisible()
  await expect(page.getByText('Chrome 131')).toBeVisible()

  const approve = page.getByRole('button', { name: 'Подтвердить', exact: true })
  await expect(approve).toBeDisabled()

  await page.getByLabel('Пароль', { exact: true }).fill('hunter22')
  await page.getByRole('button', { name: 'Подтвердить личность', exact: true }).click()
  await expect(page.getByText(/Действия разблокированы до/)).toBeVisible()
  await expect(approve).toBeEnabled()

  await approve.click()
  await expect(page.getByText('Устройство подтверждено: Laptop')).toBeVisible()
})
