---
title: "IndexedDB vs localStorage for Offline Field Notes"
description: "Experiment notes comparing browser-local storage options for private-first personal capture without a backend server."
date: "2026-11-28"
category: "Experiment"
tags: [local-first, indexeddb, web, typescript, privacy]
---

When building a static GitHub Pages application that needs private local capture, the browser itself becomes the database. This experiment compares `localStorage` and `IndexedDB` for storing hundreds of personal journal records.

## Hypothesis

`IndexedDB` provides better durability, structured indexing, and higher storage quotas than `localStorage` without adding any server infrastructure or external dependencies.

## Observations

- **`localStorage`** is synchronous and capped around 5 MB per origin. Serializing a growing JSON array on every keystroke blocks the main thread.
- **`IndexedDB`** is asynchronous, supports structured objects natively, handles tens to hundreds of megabytes, and lets us index entries by `createdAt` or `classification`.
- **Shared limitation**: neither store is a cloud backup. Clearing site data in browser settings permanently removes records unless the user exports a JSON backup.

```typescript
const request = indexedDB.open("cosmic-place-mission-log", 1);

request.onupgradeneeded = () => {
  const db = request.result;
  if (!db.objectStoreNames.contains("entries")) {
    const store = db.createObjectStore("entries", { keyPath: "id" });
    store.createIndex("createdAt", "createdAt", { unique: false });
  }
};
```

## Conclusion

Use `IndexedDB` for primary private records and pair it with an explicit, validated JSON export/import workflow so the user retains full ownership of their data.
