import React, { useState, useEffect, useRef } from "react";

const HERO_VIDEO_URL = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260823_050407_500d0339-ab28-41c1-9688-132a74a3b5aa.mp4";
const ABOUT_VIDEO_URL = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260823_063501_2e2c8971-de1e-473a-8611-a0c9ae7ee186.mp4";

export default function TargoLanding({ onOpenAuth, user, onGoDashboard }) {
  const [isMobile, setIsMobile] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [contactHover, setContactHover] = useState(false);
  const [heroBtnHover, setHeroBtnHover] = useState(false);
  const [aboutBtnHover, setAboutBtnHover] = useState(false);

  const heroVideoRef = useRef(null);
  const aboutVideoRef = useRef(null);

  // Responsive breakpoint tracking (<=700px)
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 700);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Robust video autoplay handler (retries every 1s, muted before play, re-triggers on user interaction)
  useEffect(() => {
    const tryPlay = (video) => {
      if (video && video.paused) {
        video.muted = true;
        video.play().catch(() => {});
      }
    };

    const interval = setInterval(() => {
      tryPlay(heroVideoRef.current);
      tryPlay(aboutVideoRef.current);
    }, 1000);

    const handleFirstInteraction = () => {
      tryPlay(heroVideoRef.current);
      tryPlay(aboutVideoRef.current);
    };

    document.addEventListener("click", handleFirstInteraction, { once: true });
    document.addEventListener("touchstart", handleFirstInteraction, { once: true });

    return () => {
      clearInterval(interval);
      document.removeEventListener("click", handleFirstInteraction);
      document.removeEventListener("touchstart", handleFirstInteraction);
    };
  }, []);

  const scrollToAbout = (e) => {
    if (e) e.preventDefault();
    const el = document.getElementById("about-section");
    if (el) el.scrollIntoView({ behavior: "smooth" });
    setMenuOpen(false);
  };

  const scrollToTop = (e) => {
    if (e) e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    setMenuOpen(false);
  };

  return (
    <div style={{
      margin: 0,
      background: "#F2F1F0",
      fontFamily: "'Quantico', 'Arial Narrow', sans-serif",
      color: "#2b3033",
      width: "100%",
      minHeight: "100vh",
      overflowX: "hidden",
      position: "relative"
    }}>

      {/* =========================================================================
          SECTION 1 — HERO
         ========================================================================= */}
      <section style={{
        position: "relative",
        minHeight: "100svh",
        background: "#F2F1F0",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxSizing: "border-box"
      }}>

        {/* 1. Background Video */}
        <video
          ref={heroVideoRef}
          src={HERO_VIDEO_URL}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          style={{
            position: "absolute",
            pointerEvents: "none",
            objectFit: "contain",
            height: "auto",
            zIndex: 0,
            ...(isMobile ? {
              top: 0,
              left: "-12%",
              width: "119%"
            } : {
              top: 0,
              right: "-20%",
              width: "99%"
            })
          }}
        />

        {/* 2. Desktop Scrim Overlay (Left 70%) */}
        {!isMobile && (
          <div style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "70%",
            height: "100%",
            background: "linear-gradient(90deg, #F2F1F0 0%, #F2F1F0 55%, rgba(242,241,240,0.85) 78%, rgba(242,241,240,0) 100%)",
            pointerEvents: "none",
            zIndex: 1
          }} />
        )}

        {/* 3. Navbar */}
        <nav style={{
          position: "relative",
          zIndex: 10,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "clamp(20px, 5vw, 56px)",
          padding: "clamp(20px, 3vw, 38px) clamp(20px, 4vw, 48px) 0",
          boxSizing: "border-box"
        }}>
          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }} onClick={scrollToTop}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              background: "#111",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }}>
              <div style={{
                width: 20,
                height: 8,
                borderRadius: "50%",
                border: "2px solid #FFFFFF",
                transform: "rotate(-25deg)",
                boxSizing: "border-box"
              }} />
            </div>
            <div style={{
              fontSize: "clamp(22px, 5vw, 30px)",
              fontWeight: 400,
              color: "#111",
              letterSpacing: "-0.5px",
              lineHeight: 1,
              textTransform: "lowercase"
            }}>
              surveypulse
            </div>
          </div>

          {/* Desktop Nav Links */}
          {!isMobile && (
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 34,
              whiteSpace: "nowrap"
            }}>
              <a
                href="#home"
                onClick={scrollToTop}
                style={navLinkStyle}
              >
                HOME
              </a>
              <a
                href="#about"
                onClick={scrollToAbout}
                style={navLinkStyle}
              >
                ABOUT
              </a>
              {user ? (
                <a
                  href="#dashboard"
                  onClick={(e) => { e.preventDefault(); if (onGoDashboard) onGoDashboard(); }}
                  style={{ ...navLinkStyle, color: "#15BCDF" }}
                >
                  DASHBOARD
                </a>
              ) : (
                <a
                  href="#login"
                  onClick={(e) => { e.preventDefault(); onOpenAuth(); }}
                  style={{ ...navLinkStyle, color: "#15BCDF" }}
                >
                  SIGN IN
                </a>
              )}
            </div>
          )}

          {/* Desktop Contact Us / Portal Button */}
          {!isMobile && (
            <button
              onClick={() => { if (user && onGoDashboard) onGoDashboard(); else onOpenAuth(); }}
              onMouseEnter={() => setContactHover(true)}
              onMouseLeave={() => setContactHover(false)}
              style={{
                background: contactHover ? "rgba(255, 255, 255, 0.14)" : "transparent",
                border: "none",
                color: "#FFFFFF",
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                padding: "14px 26px",
                fontSize: "clamp(12px, 2vw, 14px)",
                fontFamily: "inherit",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                cursor: "pointer",
                clipPath: "polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px))",
                transition: "background 0.2s ease",
                outline: "none"
              }}
            >
              <span>CONTACT US</span>
              <svg
                width="17"
                height="13"
                viewBox="0 0 17 13"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{ stroke: "#FFFFFF", strokeWidth: 1.4 }}
              >
                <rect x="0.7" y="0.7" width="15.6" height="11.6" rx="1.3" />
                <path d="M1.5 1.5L8.5 7L15.5 1.5" strokeLinecap="round" />
              </svg>
            </button>
          )}

          {/* Mobile Hamburger Button */}
          {isMobile && (
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              style={{
                background: "none",
                border: "none",
                display: "flex",
                flexDirection: "column",
                gap: 5,
                padding: 8,
                cursor: "pointer",
                zIndex: 20
              }}
              aria-label="Toggle menu"
            >
              <span style={{ width: 22, height: 2, background: "#1a1c1e", display: "block" }} />
              <span style={{ width: 22, height: 2, background: "#1a1c1e", display: "block" }} />
              <span style={{ width: 22, height: 2, background: "#1a1c1e", display: "block" }} />
            </button>
          )}

          {/* Mobile Dropdown Menu */}
          {isMobile && menuOpen && (
            <div style={{
              position: "absolute",
              top: "100%",
              left: 20,
              right: 20,
              background: "#FFFDF7",
              border: "1px solid #DAD2BC",
              borderRadius: 8,
              padding: "18px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 18,
              boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
              zIndex: 30
            }}>
              <a href="#home" onClick={scrollToTop} style={mobileNavLinkStyle}>HOME</a>
              <a href="#about" onClick={scrollToAbout} style={mobileNavLinkStyle}>ABOUT</a>
              <button
                onClick={() => { setMenuOpen(false); onOpenAuth(); }}
                style={{
                  ...mobileNavLinkStyle,
                  background: "#15BCDF",
                  color: "#1a1c1e",
                  padding: "10px 16px",
                  borderRadius: 4,
                  border: "none",
                  textAlign: "center"
                }}
              >
                SIGN IN / PORTAL
              </button>
            </div>
          )}
        </nav>

        {/* 4. Headline & CTA Container */}
        <div style={{
          position: "relative",
          zIndex: 5,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          boxSizing: "border-box"
        }}>
          {/* Headline */}
          <h1 style={{
            margin: 0,
            textTransform: "uppercase",
            fontWeight: 700,
            letterSpacing: "0.01em",
            lineHeight: 0.98,
            color: "#2b3033",
            boxSizing: "border-box",
            ...(isMobile ? {
              marginTop: 360,
              padding: "0 20px 28px 20px",
              fontSize: "clamp(34px, 10vw, 56px)"
            } : {
              padding: "min(clamp(40px, 9vw, 120px), 9vh) 20px min(clamp(24px, 4vw, 44px), 5vh) clamp(20px, 9vw, 118px)",
              fontSize: "min(clamp(34px, 7.6vw, 80px), 9.2vh)"
            })
          }}>
            <div>STREAMLINING</div>
            <div>THE</div>
            <div>SURVEYS</div>
            <div style={{ paddingLeft: isMobile ? "min(120px, 20vw)" : "min(238px, 28vw)" }}>FOR</div>
            <div style={{ paddingLeft: isMobile ? "min(120px, 20vw)" : "min(238px, 28vw)" }}>YOUR</div>
            <div style={{
              paddingLeft: isMobile ? "min(120px, 20vw)" : "min(238px, 28vw)",
              color: "#15BCDF"
            }}>
              BUSINESS
            </div>
          </h1>

          {/* CTA Button "GET STARTED" */}
          <div style={{
            paddingLeft: isMobile ? 20 : "calc(clamp(20px, 9vw, 118px) + min(238px, 28vw))",
            paddingBottom: isMobile ? 40 : "min(clamp(36px, 6vw, 80px), 7vh)",
            boxSizing: "border-box"
          }}>
            <button
              onClick={() => { if (user && onGoDashboard) onGoDashboard(); else onOpenAuth(); }}
              onMouseEnter={() => setHeroBtnHover(true)}
              onMouseLeave={() => setHeroBtnHover(false)}
              style={{
                background: heroBtnHover ? "#3fd0ef" : "#15BCDF",
                border: "1px solid #0fa3c2",
                color: "#1a1c1e",
                textTransform: "uppercase",
                fontWeight: 700,
                letterSpacing: "0.14em",
                padding: "18px 34px",
                fontSize: "clamp(13px, 2.2vw, 16px)",
                fontFamily: "inherit",
                cursor: "pointer",
                clipPath: "polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 16px 100%, 0 calc(100% - 16px))",
                boxShadow: heroBtnHover
                  ? "0 0 0 2px rgba(21,188,223,0.6), 0 14px 36px -8px rgba(15,163,194,0.85)"
                  : "0 0 0 1px rgba(21,188,223,0.35), 0 10px 30px -12px rgba(15,163,194,0.6)",
                display: "inline-flex",
                alignItems: "center",
                gap: 14,
                transition: "all 0.2s ease",
                outline: "none"
              }}
            >
              <span>{user ? "GO TO DASHBOARD" : "GET STARTED"}</span>
              <span style={{
                display: "inline-block",
                width: 22,
                height: 1,
                background: "#1a1c1e"
              }} />
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 2 — ABOUT
         ========================================================================= */}
      <section
        id="about-section"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 40,
          background: "linear-gradient(180deg, #F2F1F0 0%, #F7F6F8 18%, #F7F6F8 100%)",
          padding: isMobile
            ? "60px 20px 60px 20px"
            : "clamp(60px, 10vw, 140px) 0 clamp(30px, 5vw, 70px) clamp(20px, 9vw, 118px)",
          boxSizing: "border-box",
          position: "relative"
        }}
      >
        {/* Left Column */}
        <div style={{
          flex: "1 1 420px",
          minWidth: 300,
          boxSizing: "border-box"
        }}>
          {/* h2 Staircase */}
          <h2 style={{
            margin: 0,
            textTransform: "uppercase",
            fontWeight: 700,
            letterSpacing: "0.01em",
            lineHeight: 0.98,
            color: "#2b3033",
            fontSize: "clamp(34px, 6.5vw, 72px)"
          }}>
            <div>ABOUT</div>
            <div style={{
              paddingLeft: isMobile ? "min(80px, 14vw)" : "min(160px, 18vw)",
              color: "#15BCDF"
            }}>
              PLATFORM
            </div>
          </h2>

          {/* Paragraph text */}
          <p style={{
            maxWidth: 520,
            margin: isMobile ? "24px 0 0 0" : "32px 0 0 min(160px, 18vw)",
            fontSize: "clamp(14px, 1.6vw, 17px)",
            lineHeight: 1.7,
            color: "#6b6f72",
            fontFamily: "inherit"
          }}>
            SurveyPulse builds the survey and consignment monitoring infrastructure modern teams rely on. From field surveyor assignments to real-time financial tracking and loss estimation, we make sure your field operations move fast and break nothing. Thousands of inspections, zero surprises.
          </p>

          {/* LEARN MORE / EXPLORE PORTAL Button */}
          <div style={{
            margin: isMobile ? "28px 0 0 0" : "36px 0 0 min(160px, 18vw)"
          }}>
            <button
              onClick={() => { if (user && onGoDashboard) onGoDashboard(); else onOpenAuth(); }}
              onMouseEnter={() => setAboutBtnHover(true)}
              onMouseLeave={() => setAboutBtnHover(false)}
              style={{
                background: aboutBtnHover ? "#3fd0ef" : "#15BCDF",
                border: "1px solid #0fa3c2",
                color: "#1a1c1e",
                textTransform: "uppercase",
                fontWeight: 700,
                letterSpacing: "0.14em",
                padding: "18px 34px",
                fontSize: "clamp(13px, 2.2vw, 16px)",
                fontFamily: "inherit",
                cursor: "pointer",
                clipPath: "polygon(0 0, calc(100% - 16px) 0, 100% 16px, 100% 100%, 16px 100%, 0 calc(100% - 16px))",
                boxShadow: aboutBtnHover
                  ? "0 0 0 2px rgba(21,188,223,0.6), 0 14px 36px -8px rgba(15,163,194,0.85)"
                  : "0 0 0 1px rgba(21,188,223,0.35), 0 10px 30px -12px rgba(15,163,194,0.6)",
                display: "inline-flex",
                alignItems: "center",
                gap: 14,
                transition: "all 0.2s ease",
                outline: "none"
              }}
            >
              <span>{user ? "OPEN DASHBOARD" : "LEARN MORE"}</span>
              <span style={{
                display: "inline-block",
                width: 22,
                height: 1,
                background: "#1a1c1e"
              }} />
            </button>
          </div>
        </div>

        {/* Right Column: Video flush to right edge with cyan mix-blend-mode overlay */}
        <div style={{
          flex: "1 1 360px",
          minWidth: 280,
          display: "flex",
          justifyContent: "flex-end",
          position: "relative",
          overflow: "hidden"
        }}>
          {/* Section 2 Video */}
          <video
            ref={aboutVideoRef}
            src={ABOUT_VIDEO_URL}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            style={{
              width: "100%",
              maxWidth: 644,
              height: "auto",
              display: "block",
              zIndex: 0
            }}
          />

          {/* Cyan Tint Overlay with mix-blend-mode: hue */}
          <div style={{
            position: "absolute",
            top: 0,
            right: 0,
            width: "100%",
            maxWidth: 644,
            height: "100%",
            background: "#15BCDF",
            mixBlendMode: "hue",
            pointerEvents: "none",
            zIndex: 1
          }} />
        </div>
      </section>
    </div>
  );
}

const navLinkStyle = {
  fontWeight: 700,
  fontSize: "clamp(12px, 2.4vw, 15px)",
  letterSpacing: "0.06em",
  color: "#3a3a3a",
  textDecoration: "none",
  transition: "color 0.2s ease",
  cursor: "pointer"
};

const mobileNavLinkStyle = {
  fontWeight: 700,
  fontSize: 15,
  letterSpacing: "0.06em",
  color: "#1a1c1e",
  textDecoration: "none",
  cursor: "pointer"
};
