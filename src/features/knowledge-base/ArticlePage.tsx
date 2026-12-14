import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { getArticleBySlug, getRelatedArticles } from "./loader";
import { renderMarkdown } from "./markdown";
import "./KnowledgeBase.css";

function formatDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return isoDate;
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function ArticlePage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const article = useMemo(() => getArticleBySlug(slug), [slug]);
  const related = useMemo(
    () => (article ? getRelatedArticles(article, 3) : []),
    [article],
  );
  const renderedHtml = useMemo(
    () => (article ? renderMarkdown(article.body) : ""),
    [article],
  );

  useEffect(() => {
    if (article) {
      document.title = `${article.title} · Knowledge Base · Cosmic Place`;
    } else {
      document.title = "Article not found · Knowledge Base · Cosmic Place";
    }
    return () => {
      document.title = "Cosmic place";
    };
  }, [article]);

  if (!article) {
    return (
      <section className="section-card kb-empty">
        <p className="kicker">Knowledge Base · 404</p>
        <h1>Article not found</h1>
        <p>
          No published article matches <code>{slug}</code>. It may have been moved or is still a
          draft.
        </p>
        <div className="kb-not-found-actions">
          <Link className="btn btn-primary" to="/knowledge-base">
            Browse Knowledge Base
          </Link>
          <Link className="btn btn-ghost" to="/">
            Return to Cosmic Place
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="kb-article-wrap">
      <nav className="kb-article-nav" aria-label="Breadcrumb">
        <Link to="/knowledge-base">← Knowledge Base</Link>
        <span aria-hidden="true">/</span>
        <Link to="/">Cosmic Place</Link>
      </nav>

      <article className="section-card kb-article">
        <header className="kb-article-header">
          <div className="kb-card-meta">
            <Link
              className="kb-category-badge"
              to={`/knowledge-base?category=${encodeURIComponent(article.category)}`}
            >
              {article.category}
            </Link>
            <time className="kb-date" dateTime={article.date}>
              Published {formatDate(article.date)}
            </time>
            {article.updated && (
              <time className="kb-date" dateTime={article.updated}>
                · Updated {formatDate(article.updated)}
              </time>
            )}
            <span className="kb-reading-time">
              {article.readingTimeMinutes} min read
            </span>
          </div>

          <h1 className="kb-article-title">{article.title}</h1>
          {article.description && (
            <p className="kb-article-description">{article.description}</p>
          )}

          {article.tags.length > 0 && (
            <ul className="kb-tag-list" aria-label="Article tags">
              {article.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    className="kb-tag-pill"
                    to={`/knowledge-base?tag=${encodeURIComponent(tag)}`}
                  >
                    #{tag}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </header>

        <div
          className="kb-prose"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />

        <footer className="kb-article-footer">
          <Link className="btn btn-ghost" to="/knowledge-base">
            ← All Knowledge Base articles
          </Link>
          <Link className="btn btn-ghost" to="/">
            Cosmic Place Home
          </Link>
        </footer>
      </article>

      {related.length > 0 && (
        <section className="section-card kb-related" aria-labelledby="kb-related-title">
          <p className="kicker">Continue reading</p>
          <h2 id="kb-related-title" className="section-title">
            Related articles
          </h2>
          <ul className="kb-related-grid">
            {related.map((item) => (
              <li key={item.slug} className="kb-related-card">
                <span className="kb-category-badge">{item.category}</span>
                <h3>
                  <Link to={`/knowledge-base/${item.slug}`}>{item.title}</Link>
                </h3>
                <p>{item.description}</p>
                <span className="kb-reading-time">
                  {item.readingTimeMinutes} min read
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
