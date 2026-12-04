// src/App.jsx – root component with routing and theme provider
import React, { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, useParams, NavLink, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "./hooks/useTheme";
import { AdminAuthProvider } from "./contexts/AdminAuthContext";
import { VlogCacheProvider } from "./contexts/VlogCacheContext";
import { SiteSettingsProvider, useSiteSettings } from "./contexts/SiteSettingsContext";
import { ToastProvider } from "./contexts/ToastContext";
import Header from "./components/layout/Header";
import Footer from "./components/layout/Footer";
import BottomNav from "./components/layout/BottomNav";
import InstallBanner from "./components/layout/InstallBanner";
import RouteSeo from "./components/seo/RouteSeo";
import { postPath } from "./lib/postUrl";
import { isBottomNavHidden } from "./lib/navigation";
import ScrollRestoration from "./components/ScrollRestoration";
import ProtectedAdminRoute from "./components/ProtectedAdminRoute";

// Home & VlogFeed: lazy chunks, mounted on first visit then kept alive (hidden) to preserve
// their state (scroll, video DOM). A visitor landing on /news never downloads either of them.
const Home = lazy(() => import("./pages/Home"));
const VlogFeed = lazy(() => import("./pages/VlogFeed"));

// Route-level lazy chunks
const SectionList = lazy(() => import("./pages/SectionList"));
const VlogReview = lazy(() => import("./pages/VlogReview"));
const NotFound = lazy(() => import("./pages/NotFound"));
const GuestSubmit = lazy(() => import("./pages/GuestSubmit"));
const WishGenerator = lazy(() => import("./pages/WishGenerator"));
const MenuCreator   = lazy(() => import("./pages/MenuCreator"));
const PhotoRestore  = lazy(() => import("./pages/PhotoRestore"));
const NewspaperGenerator = lazy(() => import("./pages/NewspaperGenerator"));
const AgriStats     = lazy(() => import("./pages/AgriStats"));
const GalaxyCards   = lazy(() => import("./pages/GalaxyCards"));
const KidsBrainLab  = lazy(() => import("./pages/KidsBrainLab"));
const MuaNuocNoi    = lazy(() => import("./pages/MuaNuocNoi"));
const MuaNuocNoiEditor = lazy(() => import("./pages/MuaNuocNoiEditor"));
const CommunityHub = lazy(() => import("./pages/CommunityHub"));
const AgriWorld3D = lazy(() => import("./pages/AgriWorld3D"));
const MuaVu         = lazy(() => import("./pages/MuaVu"));
const DuLich        = lazy(() => import("./pages/DuLich"));
const PlaceDetail   = lazy(() => import("./pages/PlaceDetail"));
const PhanAnh       = lazy(() => import("./pages/PhanAnh"));
const DanhBa        = lazy(() => import("./pages/DanhBa"));
const ThuTuc        = lazy(() => import("./pages/ThuTuc"));
const ChinhQuyen    = lazy(() => import("./pages/ChinhQuyen"));
const CanGiup       = lazy(() => import("./pages/CanGiup"));
const Search        = lazy(() => import("./pages/Search"));

// Admin — separate chunk, rarely visited
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminLayout = lazy(() => import("./components/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminSections = lazy(() => import("./pages/admin/Sections"));
const AdminPosts = lazy(() => import("./pages/admin/Posts"));
const AdminVlogs = lazy(() => import("./pages/admin/Vlogs"));
const AdminSettings = lazy(() => import("./pages/admin/Settings"));
const AdminAiAgents = lazy(() => import("./pages/admin/AiAgents"));
const AdminGalaxy = lazy(() => import("./pages/admin/GalaxySettings"));
const AdminPlaces = lazy(() => import("./pages/admin/Places"));
const AdminToday = lazy(() => import("./pages/admin/TodayAdmin"));
const AdminCitizenReports = lazy(() => import("./pages/admin/CitizenReports"));
const AdminDirectory = lazy(() => import("./pages/admin/DirectoryAdmin"));
const AdminProcedures = lazy(() => import("./pages/admin/ProceduresAdmin"));
const AdminGovPosts = lazy(() => import("./pages/admin/GovPostsAdmin"));
const AdminHelp = lazy(() => import("./pages/admin/HelpRequestsAdmin"));

// Trading module
const TradingLayout = lazy(() => import("./pages/trading/TradingLayout"));
const TradingDashboard = lazy(() => import("./pages/trading/Dashboard"));
const TradingFarmers = lazy(() => import("./pages/trading/Farmers"));
const TradingPurchases = lazy(() => import("./pages/trading/Purchases"));
const TradingSales = lazy(() => import("./pages/trading/Sales"));
const TradingCustomers = lazy(() => import("./pages/trading/Customers"));
const TradingProducts = lazy(() => import("./pages/trading/Products"));
const TradingLogin = lazy(() => import("./pages/trading/TradingLogin"));
const ProtectedTradingRoute = lazy(() => import("./components/trading/ProtectedTradingRoute"));

// Chỗ giữ cao bằng màn hình khi chunk trang đang tải: footer không nhảy lên rồi bị đẩy xuống (CLS)
const PageFallback = () => <div aria-hidden="true" style={{ minHeight: "100vh" }} />;

const JX2_BROWSER_URL = "https://quocplayjx2web.vercel.app/?embded=zalo";

function LegacyDetailRedirect() {
  const { id } = useParams();
  return <Navigate to={postPath({ id })} replace />;
}

const AppLayout = () => {
  const location = useLocation();
  // Deep link /vlogs?v=jx2browser → open the JX2 browser web app instead of a vlog
  const isJx2Browser =
    location.pathname === "/vlogs" &&
    new URLSearchParams(location.search).get("v") === "jx2browser";

  useEffect(() => {
    if (isJx2Browser) window.location.replace(JX2_BROWSER_URL);
  }, [isJx2Browser]);

  const { canChatWithAi } = useSiteSettings();
  const isVlogFeed = location.pathname === "/vlogs";
  const isHome = location.pathname === "/";
  // Sticky "has been visited" flags: once true, the page stays mounted (keep-alive)
  const visitedRef = useRef({ home: false, vlogs: false });
  if (isHome) visitedRef.current.home = true;
  if (isVlogFeed) visitedRef.current.vlogs = true;
  const isTrading = location.pathname.startsWith("/trading");
  const isAdmin = location.pathname.startsWith("/admin");
  const isGalaxy = location.pathname === "/galaxy";
  const isMuaNuocNoi = location.pathname.startsWith("/mua-nuoc-noi");
  const isAgriWorld = location.pathname === "/nong-nghiep-3d";
  const showSubmitFab = !isTrading && !isAdmin && !isGalaxy && !isMuaNuocNoi && !isAgriWorld && canChatWithAi;

  const showBottomNav = !isBottomNavHidden(location.pathname);
  // Nút nổi (chat AI, đăng bài) và chân trang đọc biến --bottom-nav-offset để không bị thanh dưới che
  useEffect(() => {
    document.documentElement.classList.toggle("has-bottom-nav", showBottomNav);
  }, [showBottomNav]);

  if (isJx2Browser) return null;

  return (
    <>
      <ScrollRestoration />
      {!isVlogFeed && !isTrading && !isGalaxy && !isMuaNuocNoi && !isAgriWorld && <Header showMobileMenu={!showBottomNav} />}
      {showBottomNav && <BottomNav />}
      {showBottomNav && <InstallBanner />}
      <RouteSeo />
      {showSubmitFab && (
        <NavLink to="/submit" className="submit-fab-button" title="Đăng bài / video">
          ✍️
        </NavLink>
      )}
      <main style={{ minHeight: isVlogFeed || isTrading || isMuaNuocNoi || isAgriWorld ? "100vh" : "80vh", padding: isTrading || isMuaNuocNoi || isAgriWorld ? 0 : undefined }}>
        {/* Home: mounted on first visit, then kept mounted and hidden when not active */}
        {visitedRef.current.home && (
          <div style={{ display: isHome ? "block" : "none" }}>
            <Suspense fallback={<PageFallback />}>
              <Home />
            </Suspense>
          </div>
        )}

        {/* VlogFeed: mounted on first visit to /vlogs, then kept mounted to preserve video DOM state */}
        {visitedRef.current.vlogs && (
          <div style={{ display: isVlogFeed ? "block" : "none", position: isVlogFeed ? undefined : "fixed", top: isVlogFeed ? undefined : "-9999px", visibility: isVlogFeed ? undefined : "hidden" }}>
            <Suspense fallback={<PageFallback />}>
              <VlogFeed />
            </Suspense>
          </div>
        )}

        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={null} />
            <Route path="/news" element={<SectionList sectionKey="news" />} />
            <Route path="/places" element={<SectionList sectionKey="places" />} />
            <Route path="/food" element={<SectionList sectionKey="food" />} />
            <Route path="/beauty-health" element={<SectionList sectionKey="beautyHealth" />} />
            <Route path="/agriculture" element={<SectionList sectionKey="agriculture" />} />
            <Route path="/health" element={<SectionList sectionKey="health" />} />
            {/* /vlogs is handled by the kept-alive VlogFeed above — no Route needed */}
            <Route path="/vlogs" element={null} />
            <Route path="/post-detail/:id" element={<VlogReview />} />
            <Route path="/tin-tuc/:slug" element={<VlogReview />} />
            <Route path="/submit" element={<GuestSubmit />} />
            <Route path="/wishes" element={<WishGenerator />} />
            <Route path="/menu"   element={<MenuCreator />} />
            <Route path="/photo-restore" element={<PhotoRestore />} />
            <Route path="/newspaper" element={<NewspaperGenerator />} />
            <Route path="/agri-stats" element={<AgriStats />} />
            <Route path="/galaxy" element={<GalaxyCards />} />
            <Route path="/kids-brain-lab" element={<KidsBrainLab />} />
            <Route path="/phu-tan-hom-nay" element={<CommunityHub />} />
            <Route path="/mua-nuoc-noi" element={<MuaNuocNoi />} />
            <Route path="/mua-nuoc-noi/editor" element={<MuaNuocNoiEditor />} />
            <Route path="/nong-nghiep-3d" element={<AgriWorld3D />} />
            <Route path="/mua-vu" element={<MuaVu />} />
            <Route path="/du-lich" element={<DuLich />} />
            <Route path="/du-lich/:slug" element={<PlaceDetail />} />
            <Route path="/en/travel" element={<DuLich lang="en" />} />
            <Route path="/en/travel/:slug" element={<PlaceDetail lang="en" />} />
            <Route path="/phan-anh" element={<PhanAnh />} />
            <Route path="/danh-ba" element={<DanhBa />} />
            <Route path="/thu-tuc" element={<ThuTuc />} />
            <Route path="/thu-tuc/:slug" element={<ThuTuc />} />
            <Route path="/chinh-quyen" element={<ChinhQuyen />} />
            <Route path="/chinh-quyen/:slug" element={<ChinhQuyen />} />
            <Route path="/can-giup-do" element={<CanGiup />} />
            <Route path="/tim-kiem" element={<Search />} />
            {/* Link cũ ở chân trang trỏ /search (từng ra 404): chuyển sang trang tìm kiếm thật */}
            <Route path="/search" element={<Navigate to={`/tim-kiem${location.search}`} replace />} />
            <Route path="/admin-login" element={<AdminLogin />} />
            <Route path="/admin/*" element={<ProtectedAdminRoute><AdminLayout /></ProtectedAdminRoute>}>
              <Route index element={<AdminDashboard />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="sections" element={<AdminSections />} />
              <Route path="posts" element={<AdminPosts />} />
              <Route path="vlogs" element={<AdminVlogs />} />
              <Route path="ai-agents" element={<AdminAiAgents />} />
              <Route path="settings" element={<AdminSettings />} />
              <Route path="galaxy" element={<AdminGalaxy />} />
              <Route path="places" element={<AdminPlaces />} />
              <Route path="phu-tan-hom-nay" element={<AdminToday />} />
              <Route path="phan-anh" element={<AdminCitizenReports />} />
              <Route path="danh-ba" element={<AdminDirectory />} />
              <Route path="thu-tuc" element={<AdminProcedures />} />
              <Route path="chinh-quyen" element={<AdminGovPosts />} />
              <Route path="can-giup-do" element={<AdminHelp />} />
            </Route>
            <Route path="/trading-login" element={<TradingLogin />} />
            <Route path="/trading" element={<ProtectedTradingRoute><TradingLayout /></ProtectedTradingRoute>}>
              <Route index element={<TradingDashboard />} />
              <Route path="farmers" element={<TradingFarmers />} />
              <Route path="purchases" element={<TradingPurchases />} />
              <Route path="sales" element={<TradingSales />} />
              <Route path="customers" element={<TradingCustomers />} />
              <Route path="products" element={<TradingProducts />} />
            </Route>
            {/* URL cũ: chuyển sang URL bài viết đẹp (#21) */}
            <Route path="/detail/:id" element={<LegacyDetailRedirect />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!isVlogFeed && !isTrading && !isGalaxy && !isMuaNuocNoi && !isAgriWorld && <Footer />}
    </>
  );
};

export default function App() {
  return (
    <HelmetProvider>
      <ThemeProvider>
        <ToastProvider>
          <SiteSettingsProvider>
            <AdminAuthProvider>
              <VlogCacheProvider>
                <Router>
                  <AppLayout />
                </Router>
              </VlogCacheProvider>
            </AdminAuthProvider>
          </SiteSettingsProvider>
        </ToastProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
}
