// src/pages/Home.jsx – homepage with dynamic section visibility from SiteSettingsContext
import React, { lazy, Suspense, useLayoutEffect } from "react";
import { Helmet } from "react-helmet-async";
import HeroSection from "../components/sections/HeroSection";
import HeroAskSection from "../components/sections/HeroAskSection";
import NewsletterCTA from "../components/sections/NewsletterCTA";
import SEOIntroSection from "../components/sections/SEOIntroSection";
import { useSiteSettings } from "../contexts/SiteSettingsContext";
import { TodayHomeBlock } from "../features/today/components/TodayBoard";
import LazyWhenVisible from "../components/LazyWhenVisible";
import { removePrerenderShell } from "../prerender/shell";

// Bản đồ Leaflet nằm dưới màn hình đầu: chỉ tải JS/CSS khi người dùng cuộn gần tới
const VlogsMapSection = lazy(() => import("../components/sections/VlogsMapSection"));
// Banner lời chúc dùng phông trang trí ~150KB: chỉ tải khi cuộn tới
const WishBannerSection = lazy(() => import("../components/sections/WishBannerSection"));
// Khối cuối trang: chỉ tải khi cuộn gần tới
const ToolsSection = lazy(() => import("../components/sections/ToolsSection"));
const ContributorsSection = lazy(() => import("../components/sections/ContributorsSection"));
// Widget nổi (chat AI, voice): không cần cho lần vẽ đầu, tải sau trong chunk riêng
const AgentChatDashboard = lazy(() => import("../components/AgentChatDashboard"));
const VoiceChat = lazy(() => import("../components/VoiceChat"));

// Các mục bài viết nằm dưới màn hình đầu: chunk riêng, chỉ dựng (và gọi API, tải ảnh) khi cuộn gần tới.
// Nhờ vậy băng thông lúc đầu dành cho khối "Hôm nay" và ảnh hero (LCP trên 4G yếu).
const NewsSection = lazy(() => import("../components/sections/NewsSection"));
const PlacesSection = lazy(() => import("../components/sections/PlacesSection"));
const FoodSection = lazy(() => import("../components/sections/FoodSection"));
const BeautyHealthSection = lazy(() => import("../components/sections/BeautyHealthSection"));
const AgricultureSection = lazy(() => import("../components/sections/AgricultureSection"));
const HealthSection = lazy(() => import("../components/sections/HealthSection"));
const GenericSection = lazy(() => import("../components/sections/GenericSection"));

// Slug → specific component mapping for built-in sections
const SPECIFIC_COMPONENTS = {
  news:         NewsSection,
  places:       PlacesSection,
  food:         FoodSection,
  beautyHealth: BeautyHealthSection,
  agriculture:  AgricultureSection,
  health:       HealthSection,
};

// Chỗ giữ cho một mục (tiêu đề + lưới thẻ) để thanh cuộn không nhảy khi mục được dựng
const SECTION_MIN_HEIGHT = 640;

const Home = () => {
  const { canChatWithAi, showOtherTab, orderedSections } = useSiteSettings();
  // Home is on screen: swap out the pre-rendered frame before the browser paints (no blank, no jump)
  useLayoutEffect(() => { removePrerenderShell(); }, []);

  // While loading, show all built-in sections in default order
  const sectionsToRender = orderedSections
    ?? Object.keys(SPECIFIC_COMPONENTS).map((slug) => ({ slug, title: slug }));

  return (
    <div className="home-page">
      <Helmet>
        <title>Tất tần tật Phú Tân – An Giang | Tin tức, Ẩm thực &amp; Khám phá 67K1</title>
        <meta
          name="description"
          content="Cổng thông tin địa phương An Giang – Phú Tân 67K1. Khám phá di tích lịch sử, hệ sinh thái rừng tràm trà sư, miếu bà chúa xứ núi sam, lăng thoại ngọc hầu, văn hóa và ẩm thực An Giang."
        />
      </Helmet>

      {/* Khối "Hôm nay" luôn trên cùng; thứ tự các mục bên dưới theo SiteSettings */}
      <TodayHomeBlock />
      <HeroSection />
      <HeroAskSection />

      {sectionsToRender.map(({ slug, title, description }) => {
        const Specific = SPECIFIC_COMPONENTS[slug];
        return Specific
          ? <LazyWhenVisible key={slug} component={Specific} minHeight={SECTION_MIN_HEIGHT} subtitle={description} />
          : <LazyWhenVisible key={slug} component={GenericSection} minHeight={SECTION_MIN_HEIGHT} slug={slug} title={title} subtitle={description} />;
      })}

      <LazyWhenVisible component={WishBannerSection} minHeight={320} />
      <LazyWhenVisible component={VlogsMapSection} minHeight={520} />
      {showOtherTab && <LazyWhenVisible component={ToolsSection} minHeight={360} />}
      <LazyWhenVisible component={ContributorsSection} minHeight={360} />
      <SEOIntroSection />
      {/* <NewsletterCTA /> */}
      <Suspense fallback={null}>
        {canChatWithAi && <AgentChatDashboard />}
        <VoiceChat />
      </Suspense>
    </div>
  );
};

export default Home;
