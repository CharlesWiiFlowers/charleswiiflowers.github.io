import { useCallback, useEffect, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Card from "./components/card.tsx";
import ProfileCard, { type HeroData } from "./components/ProfileCard.tsx";
import SkillCard, { type SkillItem } from "./components/SkillCard.tsx";
import SocialCard, { type SocialItem } from "./components/SocialCard.tsx";
import ProjectCard, { type ProjectItem } from "./components/ProjectCard.tsx";
import ParticlesBg from "./components/ParticlesBg.tsx";
import NavBar from "./components/NavBar.tsx";
import Footer from "./components/Footer.tsx";
import AmbientField from "./ambient/AmbientField.tsx";
import KnowledgeBasePage from "./features/knowledge-base/KnowledgeBasePage.tsx";
import ArticlePage from "./features/knowledge-base/ArticlePage.tsx";
import { getAllArticles } from "./features/knowledge-base/loader.ts";
import MissionLogPage from "./features/mission-log/MissionLogPage.tsx";
import publishedLogData from "./data/published-mission-log.json";
import { useTheme } from "./hooks/useTheme.ts";
import { siteConfig } from "./data/siteConfig.ts";
import data from "./assets/data.json";
import "./App.css";

const PARTICLES_KEY = "cosmic-place-particles";

function initialParticlesEnabled(): boolean {
  try {
    const stored = localStorage.getItem(PARTICLES_KEY);
    if (stored === "on") {
      return true;
    }
    if (stored === "off") {
      return false;
    }
  } catch {
    /* storage unavailable — fall through to media query default */
  }
  if (typeof window !== "undefined" && window.matchMedia) {
    // Respect reduced-motion by default; the user can still opt back in.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return false;
    }
  }
  return siteConfig.particles.enabledByDefault;
}

function useParticles() {
  const [enabled, setEnabled] = useState<boolean>(initialParticlesEnabled);
  useEffect(() => {
    try {
      localStorage.setItem(PARTICLES_KEY, enabled ? "on" : "off");
    } catch {
      /* storage unavailable — preference applies for this session only */
    }
  }, [enabled]);
  const toggle = useCallback(() => setEnabled((prev) => !prev), []);
  return { enabled, toggle };
}

interface PortfolioData {
  name: string;
  "about-me": string;
  "avatar-url": string;
  hero: HeroData;
  "skill-list": SkillItem[];
  "social-media": SocialItem[];
  "project-list": ProjectItem[];
  "currently-exploring"?: string[];
}

const portfolio = data as PortfolioData;

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [pathname, hash]);
  return null;
}

function NowSection({ items }: { items: string[] }) {
  if (items.length === 0) {
    return null;
  }
  return (
    <Card id="now" kicker="Now" title="Currently exploring" content="">
      <ul className="now-list">
        {items.map((item) => (
          <li key={item} className="now-item">
            <span className="now-dot" aria-hidden="true">
              ✦
            </span>
            {item}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function EditorialHubSection() {
  const articleCount = getAllArticles().length;
  const publishedLogCount = publishedLogData.entries.length;
  return (
    <Card
      id="editorial"
      kicker="Editorial & Notes"
      title="Knowledge Base & Mission Log"
      subtitle="Structured public engineering documentation paired with a private-first personal field journal."
    >
      <div className="editorial-hub-grid">
        <div className="editorial-hub-card">
          <span className="editorial-hub-tag">Public · {articleCount} articles</span>
          <h3>Knowledge Base</h3>
          <p>
            Technical articles, guides, experiment write-ups, research notes, and curated
            engineering references maintained in Markdown.
          </p>
          <Link className="btn btn-primary" to="/knowledge-base">
            Explore Knowledge Base →
          </Link>
        </div>
        <div className="editorial-hub-card">
          <span className="editorial-hub-tag">
            Private-first · {publishedLogCount} published
          </span>
          <h3>Mission Log</h3>
          <p>
            Fast local-only idea and observation capture in your browser, plus a public feed of
            explicitly approved field dispatches.
          </p>
          <div className="editorial-hub-actions">
            <Link className="btn btn-ghost" to="/mission-log">
              Published Notes
            </Link>
            <Link className="btn btn-ghost" to="/mission-log?view=local">
              Open Local Workspace
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

function HomePage() {
  return (
    <>
      <ProfileCard hero={portfolio.hero} avatarUrl={portfolio["avatar-url"]} />
      <EditorialHubSection />
      <ProjectCard title="Projects" data={portfolio["project-list"]} />
      <Card id="about" kicker="About" title="About me" content={portfolio["about-me"]} />
      <SkillCard title="Toolkit" data={portfolio["skill-list"]} />
      <NowSection items={portfolio["currently-exploring"] ?? []} />
      <SocialCard title="Elsewhere" data={portfolio["social-media"]} />
    </>
  );
}

function NotFoundPage() {
  return (
    <section className="section-card" style={{ marginTop: "2rem" }}>
      <p className="kicker">404 · Out of Orbit</p>
      <h1 className="section-title">Page not found</h1>
      <p className="section-lede">
        The route you requested does not exist on Cosmic Place.
      </p>
      <div className="editorial-hub-actions" style={{ marginTop: "1.2rem" }}>
        <Link className="btn btn-primary" to="/">
          Cosmic Place Home
        </Link>
        <Link className="btn btn-ghost" to="/knowledge-base">
          Knowledge Base
        </Link>
        <Link className="btn btn-ghost" to="/mission-log">
          Mission Log
        </Link>
      </div>
    </section>
  );
}

export default function App() {
  const { preference, family, resolved, setPreference } = useTheme();
  const { enabled: particlesEnabled, toggle: toggleParticles } = useParticles();

  const familyConfig = siteConfig.families[family];
  const { particle: particleColor, link: linkColor } = familyConfig.particles.colors[resolved];

  return (
    <div className="app-shell">
      <ScrollManager />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <ParticlesBg
        variant={familyConfig.particles.style}
        particleColor={particleColor}
        linkColor={linkColor}
        enabled={particlesEnabled}
      />
      <NavBar
        theme={preference}
        family={family}
        onThemeChange={setPreference}
        particlesEnabled={particlesEnabled}
        onToggleParticles={toggleParticles}
      />
      <main id="main" className="page">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
          <Route path="/knowledge-base/:slug" element={<ArticlePage />} />
          <Route path="/mission-log" element={<MissionLogPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      <AmbientField visibleIds={familyConfig.ambientObjects} />
    </div>
  );
}
