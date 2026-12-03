// src/pages/Home.jsx – homepage with dynamic section visibility from SiteSettingsContext
import React, { lazy, Suspense } from "react";
import { Helmet } from "react-helmet-async";
import HeroSection from "../components/sections/HeroSection";
import HeroAskSection from "../components/sections/HeroAskSection";
import NewsSection from "../components/sections/NewsSection";
import PlacesSection from "../components/sections/PlacesSection";
import FoodSection from "../components/sections/FoodSection";
import BeautyHealthSection from "../components/sections/BeautyHealthSection";
import AgricultureSection from "../components/sections/AgricultureSection";
import HealthSection from "../components/sections/HealthSection";
import NewsletterCTA from "../components/sections/NewsletterCTA";
import SEOIntroSection from "../components/sections/SEOIntroSection";
import GenericSection from "../components/sections/GenericSection";
import { useSiteSettings } from "../contexts/SiteSettingsContext";
import { TodayHomeBlock } from "../features/today/components/TodayBoard";
import LazyWhenVisible from "../components/LazyWhenVisible";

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

// Slug → specific component mapping for built-in sections
const SPECIFIC_COMPONENTS = {
  news:         NewsSection,
  places:       PlacesSection,
  food:         FoodSection,
  beautyHealth: BeautyHealthSection,
  agriculture:  AgricultureSection,
  health:       HealthSection,
};

const Home = () => {
  const { canChatWithAi, showOtherTab, orderedSections } = useSiteSettings();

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
          ? <Specific key={slug} subtitle={description} />
          : <GenericSection key={slug} slug={slug} title={title} subtitle={description} />;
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
