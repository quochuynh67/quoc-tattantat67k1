// src/components/sections/HeroSection.jsx
import React, { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Typography, Button, Container } from "@mui/material";
import { getHeroSync } from "../../lib/heroCache";
import { loadPhuTanApi } from "../../lib/lazySupabase";
import { useSiteSettings } from "../../contexts/SiteSettingsContext";
import { responsiveImageProps } from "../../utils/imageUrl";

const HeroSection = () => {
  const [hero, setHero] = useState(() => getHeroSync());
  const { canExplore } = useSiteSettings();

  useEffect(() => {
    let isMounted = true;
    loadPhuTanApi()
      .then((api) => api.getHero())
      .then((data) => {
        if (isMounted && data) setHero(data);
      })
      .catch(() => {}); // keep the cached/placeholder hero
    return () => {
      isMounted = false;
    };
  }, []);

  if (!hero) return (
    <Box
      sx={{
        position: 'relative',
        bgcolor: 'primary.dark',
        color: '#fff',
        mb: 0,
        minHeight: { xs: '28vh', md: '40vh' },
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <Container maxWidth="md" sx={{ textAlign: 'center', py: 8 }}>
        <Typography
          component="h1"
          variant="h2"
          sx={{ fontFamily: "var(--font-display)", fontWeight: 'bold', color: '#fff' }}
        >
          Tất tần tật Phú Tân 67K1 – An Giang
        </Typography>
        <Typography variant="h5" component="p" sx={{ mt: 2, color: 'rgba(255,255,255,0.82)', fontFamily: "var(--font-body)" }}>
          Cổng thông tin địa phương An Giang – Phú Tân 67K1
        </Typography>
        <Typography variant="body1" sx={{ mt: 2, color: 'rgba(255,255,255,0.7)', fontFamily: "var(--font-body)" }}>
          Khám phá di tích lịch sử, hệ sinh thái, văn hóa và ẩm thực Phú Tân 67K1 - An Giang
        </Typography>
      </Container>
    </Box>
  );

  return (
    <Box
      sx={{
        position: 'relative',
        color: '#fff',
        mb: 0,
        minHeight: { xs: '36vh', md: '60vh' },
        display: 'flex',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {hero.image && (
        <img
          {...responsiveImageProps(hero.image, "100vw", { width: 828, widths: [640, 828, 1200, 1600] })}
          alt={hero.title}
          fetchPriority="high"
          loading="eager"
          decoding="sync"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
          }}
        />
      )}
      <Box
        sx={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          right: 0,
          left: 0,
          backgroundColor: 'rgba(0,0,0,.58)',
        }}
      />
      <Container maxWidth="md" sx={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
        <Typography
          variant="overline"
          sx={{
            display: 'inline-block',
            mb: 1.5,
            px: 2,
            py: 0.5,
            borderRadius: 99,
            bgcolor: 'rgba(255,255,255,0.18)',
            color: '#fff',
            fontWeight: 700,
            letterSpacing: '0.1em',
            fontSize: '0.78rem',
            backdropFilter: 'blur(4px)',
          }}
        >
          Phú Tân · An Giang · 67K1
        </Typography>
        <Typography component="h1" variant="h2" gutterBottom sx={{ fontFamily: "var(--font-display)", fontWeight: 'bold', color: '#fff', textShadow: '0 2px 12px rgba(0,0,0,0.65)', fontSize: { xs: '2rem', md: undefined } }}>
          {hero.title}
        </Typography>
        <Typography variant="h5" component="p" paragraph sx={{ fontFamily: "var(--font-body)", mb: 3, color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.65)' }}>
          {hero.subtitle}
        </Typography>
        <Typography variant="body1" paragraph sx={{ display: { xs: 'none', sm: 'block' }, fontFamily: "var(--font-body)", mb: 4, color: '#fff', fontWeight: 500, textShadow: '0 2px 10px rgba(0,0,0,0.75)' }}>
          {hero.description}
        </Typography>
        {canExplore && (
          <Button component={RouterLink} to="/vlogs" variant="contained" color="secondary" size="large" sx={{ fontFamily: "var(--font-body)", fontWeight: 'bold' }}>
            Khám phá ngay
          </Button>
        )}
      </Container>
    </Box>
  );
};

export default HeroSection;
