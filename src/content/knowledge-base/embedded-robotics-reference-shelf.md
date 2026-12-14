---
title: "Embedded Systems, Robotics & Space Engineering Reference Shelf"
description: "A curated set of technical handbooks, standards, and open tools I revisit when working on hardware, control, and orbital analysis."
date: "2026-11-05"
category: "Resource & Reference"
tags: [robotics, embedded, space-engineering, references]
---

A living reference shelf of reliable documentation and tools across embedded firmware, robotics kinematics, and small-satellite engineering.

## Space & Orbital Systems

- **NASA Systems Engineering Handbook (SP-2016-6105)** — clear coverage of requirements verification, margins, and trade studies.
- **CubeSat Design Specification (Cal Poly)** — mechanical, electrical, and deployment constraints for 1U–6U form factors.
- **Astropy Documentation** — units, coordinates, FITS I/O, and visualization intervals in Python.

## Embedded & Robotics

- **Modern Robotics (Lynch & Park)** — screw theory, forward/inverse kinematics, and dynamics with open code repositories.
- **Making Embedded Systems (Elecia White)** — pragmatic patterns for state machines, interrupts, and hardware bring-up.
- **The Embedded Rust Book** — zero-cost abstractions and HAL patterns for microcontrollers.

## Quick Verification Checklist Before Hardware Power-Up

1. Continuity-check `VCC` to `GND` on every power rail before plugging in a supply.
2. Current-limit the bench supply to 120% of expected nominal draw on first bring-up.
3. Verify logic-level compatibility (`3.3V` vs `5V`) on UART, I2C, and SPI lines.
