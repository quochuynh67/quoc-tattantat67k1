// src/prerender/entry-server.jsx – build-time HTML for the top of the home page ("/").
// Rendered by scripts/build/prerender.mjs into dist/index.html so the header and the
// "Phú Tân hôm nay" frame paint before any JS runs on slow 4G.
//
// It contains NO live data: the Today cards are rendered in their loading state, the
// weather, prices and notices are fetched and rendered on the client as before.
// The DOM mirrors AppLayout + Home (main > div > div.home-page > …) so the swap to the
// React tree (src/main.jsx / Home.jsx) does not move anything on screen.
import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import createCache from "@emotion/cache";
import { CacheProvider } from "@emotion/react";
import createEmotionServer from "@emotion/server/create-instance";
import { ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import muiTheme from "../theme/muiTheme";
import { ThemeProvider } from "../hooks/useTheme";
import { SiteSettingsProvider } from "../contexts/SiteSettingsContext";
import Header from "../components/layout/Header";
import { TodayHomeBlock } from "../features/today/components/TodayBoard";

export function render() {
  // Same key as MUI's default client cache ("css") so the client reuses these style tags
  const cache = createCache({ key: "css" });
  const { extractCriticalToChunks, constructStyleTagsFromChunks } = createEmotionServer(cache);

  const html = renderToString(
    <CacheProvider value={cache}>
      <MuiThemeProvider theme={muiTheme}>
        <CssBaseline />
        <ThemeProvider>
          <SiteSettingsProvider>
            <StaticRouter location="/">
              <Header />
              <main style={{ minHeight: "80vh" }}>
                <div style={{ display: "block" }}>
                  <div className="home-page">
                    <TodayHomeBlock />
                  </div>
                </div>
              </main>
            </StaticRouter>
          </SiteSettingsProvider>
        </ThemeProvider>
      </MuiThemeProvider>
    </CacheProvider>,
  );

  const styles = constructStyleTagsFromChunks(extractCriticalToChunks(html));
  return { html, styles };
}
