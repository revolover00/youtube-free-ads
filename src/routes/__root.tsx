import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { registerSW } from "virtual:pwa-register";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useLanguage } from "../lib/i18n";
import { applyTheme, storedChoice, THEME_BOOT_SCRIPT } from "../lib/theme";
import { AuthProvider } from "../lib/AuthContext";
import App from "../App";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  // TanStack hands the boundary an `unknown`; normalise before anything reads
  // `.message` off it, otherwise a thrown string renders as "undefined".
  const err = error instanceof Error ? error : new Error(String(error));
  console.error(err);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(err, { boundary: "tanstack_root_error_component" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <p className="mt-4 p-4 bg-red-500/10 text-red-500 text-xs rounded text-left break-all font-mono">
          {err.message || String(error)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0",
      },
      { title: "youtubiy" },
      {
        name: "description",
        content: "youtubiy - watch, search and queue video without the noise",
      },
      { name: "author", content: "youtubiy" },
      { property: "og:title", content: "youtubiy" },
      {
        property: "og:description",
        content: "youtubiy - watch, search and queue video without the noise",
      },
      { property: "og:type", content: "website" },
      { name: "theme-color", content: "#0f0f0f" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "youtubiy" },
    ],
    links: [
      {
        rel: "manifest",
        href: "/manifest.webmanifest",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/favicon.svg" },
      { rel: "alternate icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://i.ytimg.com" },
      { rel: "preconnect", href: "https://yt3.ggpht.com" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Tajawal:wght@400;500;700&display=swap",
      },
    ],
    scripts: [
      {
        src: "https://accounts.google.com/gsi/client",
        async: true,
        defer: true,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

/*
 * Applies the saved language to <html lang/dir> before first paint.
 * useLanguage() can only read localStorage in an effect (reading it during
 * render would desync SSR hydration), so without this the first frame is
 * always LTR English and Arabic users see a flash plus a layout jump.
 */
/*
 * Same reasoning as the language bootstrap below, for the palette. This one
 * has to run in <head>: by the time a <body> script runs the browser can
 * already have painted the background, and on a light-theme device that is a
 * full-screen black flash.
 */
const LANG_BOOTSTRAP = `(function(){try{var l=localStorage.getItem("yt_lang");if(l!=="ar"&&l!=="en")l="en";var e=document.documentElement;e.lang=l;e.dir=l==="ar"?"rtl":"ltr";}catch(_){}})();`;

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" data-theme="dark">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOTSTRAP }} />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function RootComponent() {
  const routeContext = Route.useRouteContext();
  const queryClient = routeContext?.queryClient ?? defaultQueryClient;
  const { lang, dir } = useLanguage();

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  /*
   * "Device" is a live choice, not a one-off read: if the OS flips to light
   * at sunset the page has to follow without a reload. Only subscribe while
   * the user is actually on device theme — an explicit pick must win.
   */
  useEffect(() => {
    applyTheme(storedChoice());
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const sync = () => {
      if (storedChoice() === "device") applyTheme("device");
    };
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      registerSW({ immediate: true });
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
        <div className="hidden">
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
        </div>
      </AuthProvider>
    </QueryClientProvider>
  );
}
