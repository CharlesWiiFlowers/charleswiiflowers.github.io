import { Link, NavLink, useLocation } from "react-router-dom";
import "./NavBar.css";
import type { ThemePreference } from "../hooks/useTheme";
import { siteConfig, themeFamilies, THEME_MODES, type ThemeMode } from "../data/siteConfig";
import { assetUrl } from "../utils/assets";

interface NavBarProps {
  theme: ThemePreference;
  family: string;
  onThemeChange: (next: ThemePreference) => void;
  particlesEnabled: boolean;
  onToggleParticles: () => void;
}

const MODE_LABELS: Record<ThemeMode, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

function themeLabel(value: string): string {
  const dash = value.lastIndexOf("-");
  const family = siteConfig.families[value.slice(0, dash)]?.label ?? "";
  const mode = MODE_LABELS[value.slice(dash + 1) as ThemeMode] ?? "";
  return `${family} ${mode}`.trim();
}

function NavBar({ theme, family, onThemeChange, particlesEnabled, onToggleParticles }: NavBarProps) {
  const location = useLocation();
  const isHome = location.pathname === "/" || location.pathname === "";
  const particles = siteConfig.families[family]?.particles;
  const particlesLabel = particles?.label ?? "Particles";

  return (
    <header className="navbar-wrap">
      <nav className="navbar" aria-label="Primary">
        <div className="navbar-left">
          <img src={assetUrl("extra/unu.webp")} className="navbar-mini-icon" alt="" />
          <Link className="navbar-brand" to="/">
            Cosmic Place
          </Link>
          <ul className="navbar-links">
            {isHome ? (
              <>
                <li>
                  <a href="#projects">Projects</a>
                </li>
                <li>
                  <a href="#about">About</a>
                </li>
                <li>
                  <a href="#toolkit">Toolkit</a>
                </li>
                <li>
                  <a href="#contact">Contact</a>
                </li>
              </>
            ) : (
              <li>
                <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-active" : "")}>
                  Home
                </NavLink>
              </li>
            )}
            <li className="navbar-divider" aria-hidden="true" />
            <li>
              <NavLink
                to="/knowledge-base"
                className={({ isActive }) => (isActive ? "nav-active" : "")}
              >
                Knowledge Base
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/mission-log"
                className={({ isActive }) => (isActive ? "nav-active" : "")}
              >
                Mission Log
              </NavLink>
            </li>
          </ul>
        </div>
        <div className="navbar-right">
          <label className="theme-label" htmlFor="theme">
            Theme
          </label>
          <select
            name="theme"
            id="theme"
            className="select-theme"
            value={theme}
            onChange={(e) => onThemeChange(e.target.value)}
            aria-label={`Appearance, currently ${themeLabel(theme)}`}
          >
            {themeFamilies.map((id) => (
              <optgroup key={id} label={siteConfig.families[id].label}>
                {THEME_MODES.map((mode) => (
                  <option key={mode} value={`${id}-${mode}`}>
                    {themeLabel(`${id}-${mode}`)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button
            type="button"
            className="particles-toggle"
            onClick={onToggleParticles}
            aria-pressed={particlesEnabled}
            title={`Turn ${particlesEnabled ? "off" : "on"} the ${particlesLabel.toLowerCase()}`}
          >
            {particlesEnabled
              ? `${particles?.icon.on ?? ""} ${particlesLabel} on`
              : `${particles?.icon.off ?? ""} ${particlesLabel} off`}
          </button>
        </div>
      </nav>
    </header>
  );
}

export default NavBar;
