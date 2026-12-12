import "./ParticlesBg.css";
import { useEffect, useMemo, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import {
  type ISourceOptions,
  MoveDirection,
  OutMode,
} from "@tsparticles/engine";
import { loadSlim } from "@tsparticles/slim";
import type { ParticleStyle } from "../data/siteConfig";

interface ParticlesBgProps {
  variant: ParticleStyle;
  particleColor: string;
  linkColor: string;
  enabled: boolean;
}

// Original: a slow linked starfield behind the content.
function starOptions(particleColor: string, linkColor: string): ISourceOptions {
  return {
    background: {
      // Transparent so the themed page background shows through.
      color: { value: "transparent" },
    },
    fpsLimit: 60,
    interactivity: {
      events: {
        onClick: { enable: true, mode: "push" },
        onHover: { enable: true, mode: "repulse" },
      },
      modes: {
        push: { quantity: 3 },
        repulse: { distance: 160, duration: 0.4 },
      },
    },
    particles: {
      color: { value: particleColor },
      links: {
        color: linkColor,
        distance: 150,
        enable: true,
        opacity: 0.45,
        width: 1,
      },
      move: {
        direction: MoveDirection.none,
        enable: true,
        outModes: { default: OutMode.out },
        random: false,
        speed: 1.6,
        straight: false,
      },
      number: {
        density: { enable: true },
        value: 60,
      },
      opacity: { value: 0.55 },
      shape: { type: "circle" },
      size: { value: { min: 1, max: 3.5 } },
    },
    detectRetina: true,
  };
}

// Christmas: soft flakes drifting down over the whole screen.
function snowOptions(particleColor: string, linkColor: string): ISourceOptions {
  return {
    background: {
      color: { value: "transparent" },
    },
    fpsLimit: 60,
    fullScreen: { enable: false },
    interactivity: {
      detectsOn: "window",
      events: {
        onHover: { enable: true, mode: "repulse" },
      },
      modes: {
        repulse: { distance: 110, duration: 0.6, speed: 0.4 },
      },
    },
    particles: {
      color: { value: particleColor },
      links: { enable: false, color: linkColor },
      move: {
        direction: MoveDirection.bottom,
        enable: true,
        drift: { min: -0.4, max: 0.4 },
        outModes: { default: OutMode.out },
        random: false,
        speed: { min: 0.6, max: 2 },
        straight: false,
      },
      number: {
        density: { enable: true },
        value: 140,
      },
      opacity: { value: { min: 0.35, max: 0.95 } },
      shape: { type: "circle" },
      size: { value: { min: 1.5, max: 5 } },
      zIndex: { value: { min: 0, max: 100 }, opacityRate: 0.5, sizeRate: 1, velocityRate: 1 },
    },
    detectRetina: true,
  };
}

function ParticleLayer({ variant, particleColor, linkColor }: Omit<ParticlesBgProps, "enabled">) {
  const [init, setInit] = useState(false);

  // this should be run only once per application lifetime
  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSlim(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  const particlesLoaded = async (): Promise<void> => {
    // Intentionally quiet: background decoration needs no logging.
  };

  const options: ISourceOptions = useMemo(
    () => (variant === "snow" ? snowOptions(particleColor, linkColor) : starOptions(particleColor, linkColor)),
    [variant, particleColor, linkColor],
  );

  if (!init) {
    return <></>;
  }

  return <Particles id="tsparticles" key={variant} particlesLoaded={particlesLoaded} options={options} />;
}

function ParticlesBg({ variant, particleColor, linkColor, enabled }: ParticlesBgProps) {
  if (!enabled) {
    return null;
  }
  return (
    <div className={`particles-bg particles-bg--${variant}`} aria-hidden="true">
      <ParticleLayer variant={variant} particleColor={particleColor} linkColor={linkColor} />
    </div>
  );
}

export default ParticlesBg;
