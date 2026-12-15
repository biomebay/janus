import { RouteDefinition } from "@solidjs/router";
import { Main } from "./shared/components/main/components/main";
import { News } from "./shared/components/news/components/news";
import { Ctx } from "@reatom/core";
import { Auth } from "./shared/components/auth/components/auth";
import { MainLayout } from "./shared/components/app/components/layout";
import { m } from "./paraglide/messages"

type SolidLoadArgs = Parameters<Exclude<RouteDefinition['preload'], undefined>>[0];

export type AppRoute = Omit<RouteDefinition, 'preload'> & {
  preload?: (ctx: Ctx, args: SolidLoadArgs) => void;
  metadata?: {
    title: string;
    origin: string;
  }
  children?: AppRoute[];
};

export const ROUTES: AppRoute[] = [
  {
    path: "/",
    component: (props) => <MainLayout {...props} />,
    children: [
      {
        path: "/",
        component: Main,
        metadata: {
          origin: "main",
          title: m.nav_main()
        },
      },
      {
        path: "/news",
        component: () => <News />,
        metadata: {
          origin: "news",
          title: m.nav_news()
        }
      },
    ]
  },
  {
    path: "/auth",
    component: () => <Auth />,
    metadata: {
      origin: "auth",
      title: m.nav_auth(),
    }
  }
]

export const injectCtx = (
  ctx: Ctx, routes: AppRoute[]
): RouteDefinition[] => routes.map((route: AppRoute): RouteDefinition => {
  const { preload, children, ...rest } = route;

  return {
    ...rest,
    preload: preload
      ? (args: SolidLoadArgs) => preload(ctx, args)
      : undefined,
    children: children
      ? injectCtx(ctx, children)
      : undefined,
  };
});
