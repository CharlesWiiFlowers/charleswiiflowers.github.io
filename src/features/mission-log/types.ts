export const DEFAULT_CLASSIFICATIONS = [
  "Idea",
  "Observation",
  "Experiment",
  "Experience",
  "Reflection",
  "Discovery",
  "Other",
] as const;

export type DefaultClassification = (typeof DEFAULT_CLASSIFICATIONS)[number];

export interface OriginalTextRevision {
  text: string;
  editedAt: string;
}

export interface MissionLogAiMetadata {
  generatedTitle?: string;
  suggestedClassification?: string;
  summary?: string;
  suggestedTags?: string[];
  provider?: string;
  model?: string;
  processedAt?: string;
}

export interface MissionLogPublicDraft {
  title: string;
  body: string;
  summary?: string;
  classification: string;
  tags: string[];
  updatedAt: string;
}

export type PublicationStatus = "private" | "exported";

export interface MissionLogEntry {
  id: string;
  originalText: string;
  originalTextHistory: OriginalTextRevision[];
  title: string;
  createdAt: string;
  updatedAt: string;
  classification: string;
  tags: string[];
  summary: string;
  aiMetadata?: MissionLogAiMetadata;
  publicationStatus: PublicationStatus;
  publicDraft?: MissionLogPublicDraft;
}

export interface CreateMissionLogInput {
  originalText: string;
  title?: string;
  classification?: string;
  tags?: string[];
  summary?: string;
}

export interface PublishedMissionLogEntry {
  id: string;
  title: string;
  body: string;
  summary?: string;
  classification: string;
  tags: string[];
  publishedAt: string;
  originalCreatedAt: string;
}

export interface PublishedMissionLogArtifact {
  schemaVersion: 1;
  updatedAt: string;
  entries: PublishedMissionLogEntry[];
}

export interface MissionLogBackup {
  schemaVersion: 1;
  exportedAt: string;
  customClassifications: string[];
  entries: MissionLogEntry[];
}
