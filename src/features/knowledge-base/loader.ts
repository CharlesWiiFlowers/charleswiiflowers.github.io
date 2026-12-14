import { estimateReadingTime, parseFrontmatter } from "./frontmatter";
import type { ArticleFilterOptions, KnowledgeArticle } from "./types";

const rawArticleModules = import.meta.glob("../../content/knowledge-base/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

function filenameToSlug(filePath: string): string {
  const base = filePath.split("/").pop() ?? filePath;
  return base.replace(/\.md$/i, "");
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export function parseArticleMarkdown(filePath: string, raw: string): KnowledgeArticle {
  const { data, body } = parseFrontmatter(raw);
  const slug = asString(data.slug).trim() || filenameToSlug(filePath);
  const title = asString(data.title).trim() || slug;
  const description = asString(data.description).trim();
  const date = asString(data.date).trim() || "1970-01-01";
  const updated = asString(data.updated).trim() || undefined;
  const category = asString(data.category).trim() || "Technical Article";
  const tags = asStringArray(data.tags);
  const readingTimeMinutes =
    typeof data.readingTime === "number" && data.readingTime > 0
      ? Math.round(data.readingTime)
      : estimateReadingTime(body);
  const draft = data.draft === true;

  return {
    slug,
    title,
    description,
    date,
    updated,
    category,
    tags,
    readingTimeMinutes,
    body,
    draft,
  };
}

const allArticlesCache: KnowledgeArticle[] = Object.entries(rawArticleModules)
  .map(([path, raw]) => parseArticleMarkdown(path, raw))
  .filter((article) => !article.draft)
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

export function getAllArticles(): KnowledgeArticle[] {
  return allArticlesCache;
}

export function getArticleBySlug(slug: string): KnowledgeArticle | undefined {
  return allArticlesCache.find((article) => article.slug === slug);
}

export function getAllCategories(articles: KnowledgeArticle[] = allArticlesCache): string[] {
  const set = new Set<string>();
  for (const article of articles) {
    set.add(article.category);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function getAllTags(articles: KnowledgeArticle[] = allArticlesCache): string[] {
  const set = new Set<string>();
  for (const article of articles) {
    for (const tag of article.tags) {
      set.add(tag);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function filterArticles(
  articles: KnowledgeArticle[],
  options: ArticleFilterOptions,
): KnowledgeArticle[] {
  const query = (options.query ?? "").trim().toLowerCase();
  const category = options.category && options.category !== "all" ? options.category : null;
  const tag = options.tag && options.tag !== "all" ? options.tag : null;
  const sort = options.sort ?? "newest";

  const filtered = articles.filter((article) => {
    if (category && article.category !== category) {
      return false;
    }
    if (tag && !article.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      return false;
    }
    if (query) {
      const haystack = [
        article.title,
        article.description,
        article.category,
        article.tags.join(" "),
        article.body,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return filtered.sort((a, b) =>
    sort === "oldest"
      ? a.date.localeCompare(b.date) || a.title.localeCompare(b.title)
      : b.date.localeCompare(a.date) || a.title.localeCompare(b.title),
  );
}

export function getRelatedArticles(
  current: KnowledgeArticle,
  limit = 3,
  articles: KnowledgeArticle[] = allArticlesCache,
): KnowledgeArticle[] {
  const currentTags = new Set(current.tags.map((t) => t.toLowerCase()));

  return articles
    .filter((candidate) => candidate.slug !== current.slug)
    .map((candidate) => {
      let score = 0;
      if (candidate.category === current.category) {
        score += 2;
      }
      for (const tag of candidate.tags) {
        if (currentTags.has(tag.toLowerCase())) {
          score += 3;
        }
      }
      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.candidate.date.localeCompare(a.candidate.date))
    .slice(0, limit)
    .map((entry) => entry.candidate);
}
