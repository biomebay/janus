/**
 * Regenerates the typed API schema from the running API.
 *
 *   bun run gen:openapi
 *   OPENAPI_URL=http://127.0.0.1:4104/openapi/json bun run gen:openapi
 *   OPENAPI_SCOPE=/server/status,/news/list bun run gen:openapi
 *
 * Only paths used by the launcher are emitted. `OPENAPI_SCOPE` is a comma
 * separated list of exact paths or prefixes ending with `/`; it overrides the
 * default app allowlist. Components referenced by the selected paths are kept,
 * everything else is pruned before openapi-typescript runs.
 *
 * The generated file is committed: the launcher must type-check without a
 * network and without a running backend.
 */
import openapiTS, { astToString } from "openapi-typescript"

const source = process.env.OPENAPI_URL ?? "https://api.fasberry.fun/openapi/json"
const output = new URL("../src/shared/gen/schema.ts", import.meta.url)

/** Endpoints called by the launcher frontend. */
const APP_PATHS = [
  "/app/library",
  "/news/list",
  "/server/status",
]

const scope = (process.env.OPENAPI_SCOPE ?? APP_PATHS.join(","))
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean)

if (scope.length === 0) {
  throw new Error("openapi: empty scope")
}

const inScope = (path: string) => scope.some((rule) => (
  rule.endsWith("/") ? path.startsWith(rule) : path === rule
))

type Json = Record<string, unknown>

function collectRefs(value: unknown, refs: Set<string>) {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, refs)
    return
  }

  if (!value || typeof value !== "object") return

  const node = value as Json
  if (typeof node.$ref === "string" && node.$ref.startsWith("#/components/")) {
    refs.add(node.$ref)
  }

  for (const child of Object.values(node)) collectRefs(child, refs)
}

function pruneComponents(doc: Json, paths: Json): Json | undefined {
  const components = doc.components as Record<string, Record<string, unknown>> | undefined
  if (!components) return undefined

  const pending = new Set<string>()
  collectRefs(paths, pending)

  const kept: Record<string, Record<string, unknown>> = {}
  const seen = new Set<string>()

  while (pending.size > 0) {
    const ref = pending.values().next().value as string
    pending.delete(ref)
    if (seen.has(ref)) continue
    seen.add(ref)

    const match = /^#\/components\/([^/]+)\/(.+)$/.exec(ref)
    if (!match) continue

    const type = match[1]
    const name = decodeURIComponent(match[2].replace(/~1/g, "/").replace(/~0/g, "~"))
    const node = components[type]?.[name]
    if (!node) continue

    kept[type] ??= {}
    kept[type][name] = node
    collectRefs(node, pending)
  }

  return kept
}

const response = await fetch(new URL(source))
if (!response.ok) {
  throw new Error(`openapi: ${source} returned HTTP ${response.status}`)
}

const doc = await response.json() as Json
const allPaths = (doc.paths ?? {}) as Json
const paths = Object.fromEntries(
  Object.entries(allPaths).filter(([path]) => inScope(path))
)

const missing = scope.filter((rule) => !Object.keys(allPaths).some((path) => (
  rule.endsWith("/") ? path.startsWith(rule) : path === rule
)))
if (missing.length > 0) {
  console.warn(`openapi: no paths matched: ${missing.join(", ")}`)
}

const selected: Json = { ...doc, paths }
const components = pruneComponents(doc, paths)
if (components) selected.components = components

const ast = await openapiTS(selected as never)
await Bun.write(output, astToString(ast))

console.log(
  `openapi: ${source} -> ${output.pathname} ` +
  `(${Object.keys(paths).length}/${Object.keys(allPaths).length} paths, scope: ${scope.join(", ")})`
)
