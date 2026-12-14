import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "./App";
import { assetUrl } from "./utils/assets";

// Avoid canvas/tsparticles side effects in jsdom
vi.mock("./components/ParticlesBg.tsx", () => ({
  default: () => null,
}));

describe("Cosmic Place integrated routing & portfolio preservation", () => {
  it("preserves existing portfolio sections and adds editorial hub on home route", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /Carlos Flores/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /^Projects$/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /About me/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Toolkit/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Knowledge Base & Mission Log/i })).toBeInTheDocument();
  });

  it("resolves local and external asset URLs cleanly", () => {
    expect(assetUrl("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(assetUrl("/projects/mikupet.webp")).toBe("/projects/mikupet.webp");
    expect(assetUrl("./extra/unu.webp")).toBe("/extra/unu.webp");
  });
});
