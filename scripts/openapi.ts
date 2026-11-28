/**
 * Regenerates the typed API schema from the running API.
 *
 *   bun run gen:openapi
 *   OPENAPI_URL=http://127.0.0.1:4104/openapi/json bun run gen:openapi
 *
 * The generated file is committed: the launcher must type-check without a
 * network and without a running backend.
 */
import openapiTS, { astToString } from "openapi-typescript"

const source = process.env.OPENAPI_URL ?? "https://api.fasberry.fun/openapi/json"
const output = new URL("../src/shared/gen/schema.ts", import.meta.url)

const ast = await openapiTS(new URL(source))
await Bun.write(output, astToString(ast))

console.log(`openapi: ${source} -> ${output.pathname}`)
