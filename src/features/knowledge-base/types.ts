export const DEFAULT_KB_CATEGORIES = [
  "Technical Article",
  "Tutorial & Guide",
  "Experiment",
  "Research Note",
  "Resource & Reference",
] as const;

export type KnowledgeCategory = (typeof DEFAULT_KB_CATEGORIES)[number] | (string & {});

export interface KnowledgeArticle {
  slug: string;
  title: string;
  description: string;
  date: string;
  updated?: string;
  category: KnowledgeCategory;
  tags: string[];
  readingTimeMinutes: number;
  body: string;
  draft?: boolean;
}

export interface ArticleFilterOptions {
  query?: string;
  category?: string;
  tag?: string;
  sort?: "newest" | "oldest";
}
