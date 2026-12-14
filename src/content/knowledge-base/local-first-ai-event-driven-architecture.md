---
title: "Designing Event-Driven Local-First AI Assistants"
description: "Architectural notes on decoupling tool discovery, inference backends like Ollama, and persistent desktop services with a typed event bus."
date: "2026-12-10"
category: "Technical Article"
tags: [local-first, ai, architecture, python, ollama]
---

Local-first AI assistants fail most often when inference, tool execution, and UI state are tangled into a single synchronous request loop. When a local model takes four seconds to warm up or a hardware sensor times out, the entire interface freezes.

## Core Separation of Concerns

A clean local service splits into three loosely coupled layers:

1. **Ingress adapters** (CLI, desktop hotkey, voice, or HTTP) emit structured intent events.
2. **An event bus** routes messages without requiring producers to know which plugins are listening.
3. **Tool & model workers** subscribe to topics, execute asynchronously, and publish results back onto the bus.

```python
from dataclasses import dataclass
from typing import Callable, DefaultDict
from collections import defaultdict

@dataclass(frozen=True)
class Event:
    topic: str
    payload: dict

class EventBus:
    def __init__(self) -> None:
        self._handlers: DefaultDict[str, list[Callable[[Event], None]]] = defaultdict(list)

    def subscribe(self, topic: str, handler: Callable[[Event], None]) -> None:
        self._handlers[topic].append(handler)

    def publish(self, event: Event) -> None:
        for handler in list(self._handlers[event.topic]):
            handler(event)
```

## Why Local-First Matters

Running inference against a local endpoint such as Ollama (`http://localhost:11434`) keeps personal notes, telemetry, and workspace files on your own hardware. Because the provider is hidden behind a small adapter interface, swapping a local model for an external OpenAI-compatible endpoint requires changing configuration rather than application logic.

> Keep the model adapter replaceable and the domain records plain JSON or Markdown. Models change every quarter; your data should outlive all of them.
