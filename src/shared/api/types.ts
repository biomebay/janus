import type { ErrorResponseJSON, SuccessResponseJSON } from "openapi-typescript-helpers"
import type { paths } from "../gen/schema"

type Method<P extends keyof paths> = {
  [M in keyof paths[P]]: paths[P][M] extends { responses: unknown } ? M : never
}[keyof paths[P]]

export type ApiBody<P extends keyof paths, M extends Method<P>> =
  SuccessResponseJSON<paths[P][M] & Record<string | number, any>>

export type ApiData<P extends keyof paths, M extends Method<P>> =
  ApiBody<P, M> extends { data: infer Data } ? NonNullable<Data> : never

export type ApiListItem<
  P extends keyof paths,
  M extends Method<P>,
  K extends keyof ApiData<P, M>,
> = ApiData<P, M>[K] extends ReadonlyArray<infer Item> ? Item : never

export type ApiError<P extends keyof paths, M extends Method<P>> =
  ErrorResponseJSON<paths[P][M] & Record<string | number, any>>
