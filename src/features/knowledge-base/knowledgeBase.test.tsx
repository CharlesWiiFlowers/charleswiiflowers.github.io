import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import ArticlePage from "./ArticlePage";
import { estimateReadingTime, parseFrontmatter } from "./frontmatter";
import KnowledgeBasePage from "./KnowledgeBasePage";
import {
  filterArticles,
  getAllArticles,
  getArticleBySlug,
  getRelatedArticles,
  parseArticleMarkdown,
} from "./loader";
import { renderMarkdown } from "./markdown";

describe("Knowledge Base content pipeline", () => {
  it("loads published static Markdown articles with complete metadata", () => {
    const articles = getAllArticles();
    expect(articles.length).toBeGreaterThanOrEqual(5);

    const categories = new Set(articles.map((a) => a.category));
    expect(categories.has("Technical Article")).toBe(true);
    expect(categories.has("Tutorial & Guide")).toBe(true);
    expect(categories.has("Experiment")).toBe(true);
    expect(categories.has("Research Note")).toBe(true);
    expect(categories.has("Resource & Reference")).toBe(true);

    for (const article of articles) {
      expect(article.slug).toBeTruthy();
      expect(article.title).toBeTruthy();
      expect(article.description).toBeTruthy();
      expect(article.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(article.readingTimeMinutes).toBeGreaterThanOrEqual(1);
      expect(article.tags.length).toBeGreaterThan(0);
    }
  });

  it("parses YAML frontmatter including arrays, booleans, and reading time", () => {
    const raw = `---
title: "Sample Note"
description: "Quick test"
date: "2026-12-01"
category: "Experiment"
tags: [rust, embedded]
draft: true
---

# Heading

Some technical prose with \`inline code\`.
`;
    const parsed = parseFrontmatter(raw);
    expect(parsed.data.title).toBe("Sample Note");
    expect(parsed.data.tags).toEqual(["rust", "embedded"]);
    expect(parsed.data.draft).toBe(true);

    const article = parseArticleMarkdown("/content/sample.md", raw);
    expect(article.slug).toBe("sample");
    expect(article.draft).toBe(true);
    expect(estimateReadingTime("word ".repeat(450))).toBe(3);

    const escaped = parseFrontmatter(`---
title: "Notes on \\"C:\\\\data\\""
description: "Quote: \\"ok\\""
tags: ["path\\\\a", "say \\"hi\\""]
---
Body
`);
    expect(escaped.data.title).toBe('Notes on "C:\\data"');
    expect(escaped.data.description).toBe('Quote: "ok"');
    expect(escaped.data.tags).toEqual(["path\\a", 'say "hi"']);

    const nestedDraft = parseFrontmatter(`---
title: "Published With Nested Metadata"
metadata:
  draft: true
draft: false
---
Body
`);
    expect(nestedDraft.data.draft).toBe(false);

    const nestedOnly = parseFrontmatter(`---
title: "Published With Nested Draft Only"
metadata:
  draft: true
---
Body
`);
    expect(nestedOnly.data.draft).toBeUndefined();
  });

  it("renders Markdown with syntax-highlighted code blocks and strips unsafe scripts", () => {
    const html = renderMarkdown(
      `## Code Demo\n\n\`\`\`python\ndef add(a: int, b: int) -> int:\n    return a + b\n\`\`\`\n\n<script>window.__xss = true;</script>`,
    );
    expect(html).toContain("<h2");
    expect(html).toContain("language-python");
    expect(html).toContain("hljs-keyword");
    expect(html).not.toContain("<script>");
  });

  it("filters articles by query, category, and tag and computes related articles", () => {
    const all = getAllArticles();
    const byCategory = filterArticles(all, { category: "Tutorial & Guide" });
    expect(byCategory.length).toBeGreaterThanOrEqual(1);
    expect(byCategory.every((a) => a.category === "Tutorial & Guide")).toBe(true);

    const byTag = filterArticles(all, { tag: "local-first" });
    expect(byTag.length).toBeGreaterThanOrEqual(2);

    const byQuery = filterArticles(all, { query: "ZScale" });
    expect(byQuery.some((a) => a.slug === "spherex-infrared-coadd-notes")).toBe(true);

    const cubesat = getArticleBySlug("cubesat-eps-power-budget-guide");
    expect(cubesat).toBeDefined();
    const related = getRelatedArticles(cubesat!, 3);
    expect(related.length).toBeGreaterThan(0);
    expect(related.every((r) => r.slug !== cubesat!.slug)).toBe(true);
  });
});

describe("Knowledge Base UI & routing", () => {
  it("lists articles and filters interactively by search and category", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/knowledge-base"]}>
        <Routes>
          <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
          <Route path="/knowledge-base/:slug" element={<ArticlePage />} />
        </Routes>
      </MemoryRouter>,
    );

    const list = screen.getByRole("list", { name: /knowledge base articles/i });
    expect(within(list).getAllByRole("listitem").length).toBeGreaterThanOrEqual(5);

    const search = screen.getByPlaceholderText(/search titles/i);
    await user.type(search, "IndexedDB");
    expect(screen.getByText(/IndexedDB vs localStorage/i)).toBeInTheDocument();
    expect(screen.queryByText(/1U CubeSat Power Budget/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(screen.getByText(/1U CubeSat Power Budget/i)).toBeInTheDocument();
  });

  it("supports direct navigation to an individual article route with metadata and code blocks", () => {
    render(
      <MemoryRouter initialEntries={["/knowledge-base/cubesat-eps-power-budget-guide"]}>
        <Routes>
          <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
          <Route path="/knowledge-base/:slug" element={<ArticlePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: /1U CubeSat Power Budget Estimation Guide/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/min read/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/orbit_energy_wh/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("heading", { name: /related articles/i })).toBeInTheDocument();
  });

  it("renders a clean not-found view for an unknown article slug", () => {
    render(
      <MemoryRouter initialEntries={["/knowledge-base/does-not-exist"]}>
        <Routes>
          <Route path="/knowledge-base/:slug" element={<ArticlePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /article not found/i })).toBeInTheDocument();
  });
});
