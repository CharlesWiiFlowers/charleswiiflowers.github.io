import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  filterArticles,
  getAllArticles,
  getAllCategories,
  getAllTags,
} from "./loader";
import "./KnowledgeBase.css";

function formatDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return isoDate;
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function KnowledgeBasePage() {
  const articles = useMemo(() => getAllArticles(), []);
  const categories = useMemo(() => getAllCategories(articles), [articles]);
  const tags = useMemo(() => getAllTags(articles), [articles]);

  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [selectedCategory, setSelectedCategory] = useState(
    () => searchParams.get("category") ?? "all",
  );
  const [selectedTag, setSelectedTag] = useState(
    () => searchParams.get("tag") ?? "all",
  );
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const updateParams = (next: { q?: string; category?: string; tag?: string }) => {
    const params = new URLSearchParams();
    const q = next.q !== undefined ? next.q : query;
    const cat = next.category !== undefined ? next.category : selectedCategory;
    const t = next.tag !== undefined ? next.tag : selectedTag;
    if (q.trim()) params.set("q", q.trim());
    if (cat && cat !== "all") params.set("category", cat);
    if (t && t !== "all") params.set("tag", t);
    setSearchParams(params, { replace: true });
  };

  const filtered = useMemo(
    () =>
      filterArticles(articles, {
        query,
        category: selectedCategory,
        tag: selectedTag,
        sort,
      }),
    [articles, query, selectedCategory, selectedTag, sort],
  );

  const hasActiveFilters =
    query.trim().length > 0 || selectedCategory !== "all" || selectedTag !== "all";

  const clearFilters = () => {
    setQuery("");
    setSelectedCategory("all");
    setSelectedTag("all");
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="kb-page">
      <header className="kb-hero section-card">
        <div className="kb-breadcrumb">
          <Link to="/">← Back to Cosmic Place</Link>
        </div>
        <p className="kicker">Knowledge Base · Public Editorial</p>
        <h1 className="kb-title">Engineering Notes, Guides &amp; References</h1>
        <p className="kb-lede">
          Structured technical articles, tutorials, experiments, research notes, and curated
          references documented in Git-versioned Markdown.
        </p>

        <div className="kb-controls" role="search" aria-label="Search Knowledge Base">
          <div className="kb-search-row">
            <label htmlFor="kb-search" className="sr-only">
              Search articles
            </label>
            <input
              id="kb-search"
              type="search"
              className="kb-input"
              placeholder="Search titles, topics, tags, or content..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                updateParams({ q: e.target.value });
              }}
            />
            <label htmlFor="kb-sort" className="sr-only">
              Sort order
            </label>
            <select
              id="kb-sort"
              className="kb-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as "newest" | "oldest")}
              aria-label="Sort articles"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          <div className="kb-filter-group" aria-label="Filter by category">
            <span className="kb-filter-label">Category</span>
            <div className="kb-chip-row">
              <button
                type="button"
                className={`kb-chip ${selectedCategory === "all" ? "is-active" : ""}`}
                aria-pressed={selectedCategory === "all"}
                onClick={() => {
                  setSelectedCategory("all");
                  updateParams({ category: "all" });
                }}
              >
                All ({articles.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`kb-chip ${selectedCategory === cat ? "is-active" : ""}`}
                  aria-pressed={selectedCategory === cat}
                  onClick={() => {
                    setSelectedCategory(cat);
                    updateParams({ category: cat });
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {tags.length > 0 && (
            <div className="kb-filter-group" aria-label="Filter by tag">
              <span className="kb-filter-label">Tags</span>
              <div className="kb-chip-row">
                <button
                  type="button"
                  className={`kb-chip kb-chip-subtle ${selectedTag === "all" ? "is-active" : ""}`}
                  aria-pressed={selectedTag === "all"}
                  onClick={() => {
                    setSelectedTag("all");
                    updateParams({ tag: "all" });
                  }}
                >
                  All tags
                </button>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={`kb-chip kb-chip-subtle ${selectedTag === tag ? "is-active" : ""}`}
                    aria-pressed={selectedTag === tag}
                    onClick={() => {
                      setSelectedTag(tag);
                      updateParams({ tag });
                    }}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="kb-results-bar">
          <p className="kb-results-count" role="status">
            Showing <strong>{filtered.length}</strong> of {articles.length}{" "}
            {articles.length === 1 ? "article" : "articles"}
          </p>
          {hasActiveFilters && (
            <button type="button" className="kb-clear-btn" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </header>

      {filtered.length === 0 ? (
        <section className="section-card kb-empty" aria-label="No matching articles">
          <h2>No articles match these filters</h2>
          <p>Try broadening your search query or resetting the category and tag filters.</p>
          <button type="button" className="btn btn-ghost" onClick={clearFilters}>
            Reset filters
          </button>
        </section>
      ) : (
        <ul className="kb-grid" aria-label="Knowledge Base articles">
          {filtered.map((article) => (
            <li key={article.slug} className="kb-card">
              <div className="kb-card-meta">
                <span className="kb-category-badge">{article.category}</span>
                <time className="kb-date" dateTime={article.date}>
                  {formatDate(article.date)}
                </time>
                <span className="kb-reading-time">
                  {article.readingTimeMinutes} min read
                </span>
              </div>
              <h2 className="kb-card-title">
                <Link to={`/knowledge-base/${article.slug}`}>{article.title}</Link>
              </h2>
              <p className="kb-card-desc">{article.description}</p>
              {article.tags.length > 0 && (
                <ul className="kb-tag-list" aria-label={`Tags for ${article.title}`}>
                  {article.tags.map((tag) => (
                    <li key={tag}>
                      <button
                        type="button"
                        className="kb-tag-pill"
                        onClick={() => {
                          setSelectedTag(tag);
                          updateParams({ tag });
                        }}
                      >
                        #{tag}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="kb-card-footer">
                <Link className="kb-read-link" to={`/knowledge-base/${article.slug}`}>
                  Read article →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
