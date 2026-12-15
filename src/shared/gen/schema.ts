export interface paths {
    "/app/library": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get app library */
        get: operations["getAppLibrary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/news/list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get news list */
        get: operations["getNewsList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/server/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get server status */
        get: operations["getServerStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: never;
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getAppLibrary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            list: {
                                url: string;
                                /** Format: date-time */
                                created_at: string;
                                id: number;
                                title: (string | null) | null;
                            }[];
                        };
                    };
                };
            };
        };
    };
    getNewsList: {
        parameters: {
            query: {
                asc?: boolean | string;
                endCursor?: string;
                limit: number;
                searchQuery?: string;
                content?: boolean | string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            data: {
                                id: number;
                                title: string;
                                /** Format: date-time */
                                created_at: string;
                                description: string;
                                imageUrl: string;
                                views: number;
                                creator: {
                                    nickname: string;
                                    avatar: string;
                                };
                                content?: unknown;
                            }[];
                            meta: {
                                hasNextPage: boolean;
                                hasPrevPage: boolean;
                                startCursor?: string;
                                endCursor?: string;
                            };
                        };
                    };
                };
            };
        };
    };
    getServerStatus: {
        parameters: {
            query?: {
                q?: "excluded" | "all";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Response for status 200 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: ({
                            updatedAt?: string;
                            proxy: {
                                status: string;
                                online: number;
                                max: number;
                                players: string[];
                            };
                            servers: {
                                [key: string]: {
                                    online: number;
                                    fullname: string;
                                    fullname_en?: (string | null) | null;
                                    thumbnail: string;
                                    max: number;
                                    players: string[];
                                    status: string;
                                    available: boolean;
                                    description?: (string | null) | null;
                                    runtime: {
                                        minecraft: string;
                                        loader: string;
                                        loaderVersion: (string | null) | null;
                                        javaMajor: number;
                                    };
                                    content: {
                                        pack: (string | null) | null;
                                    };
                                    default: boolean;
                                    clientMod: "required" | "optional";
                                };
                            };
                        } | null) | null;
                    };
                };
            };
            /** @description Response for status 500 */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        error: string;
                    };
                };
            };
        };
    };
}
