---
title: "1U CubeSat Power Budget Estimation Guide"
description: "A practical walkthrough for modeling orbital sunlight/eclipse duty cycles, subsystem power modes, and battery depth of discharge."
date: "2026-12-04"
category: "Tutorial & Guide"
tags: [cubesat, space-engineering, systems-engineering, python]
---

Before choosing solar panels or battery cells for a 1U CubeSat, you need a conservative orbital power budget. The goal is simple: average generated energy per orbit must comfortably exceed average consumed energy, while keeping battery Depth of Discharge (DoD) within safe cycle-life limits.

## Step 1: Define Orbital Parameters

For a typical 500 km Low Earth Orbit (LEO):

| Parameter | Typical Value |
| --- | --- |
| Orbital period | ~94.6 minutes |
| Maximum eclipse duration | ~35.6 minutes |
| Sunlight duration | ~59.0 minutes |

## Step 2: Sum Subsystem Modes

Group subsystems by operational mode (**Safe**, **Nominal**, **Payload**, **Downlink**) and assign a duty cycle per orbit. Always include conversion losses for buck/boost regulators (typically 85–90% efficiency).

```python
def orbit_energy_wh(power_w: float, duration_min: float, efficiency: float = 0.88) -> float:
    return (power_w / efficiency) * (duration_min / 60.0)

def depth_of_discharge(eclipse_load_wh: float, battery_capacity_wh: float) -> float:
    return eclipse_load_wh / battery_capacity_wh

eclipse_wh = orbit_energy_wh(power_w=1.8, duration_min=35.6)
dod = depth_of_discharge(eclipse_wh, battery_capacity_wh=20.0)
print(f"Eclipse draw: {eclipse_wh:.2f} Wh | DoD: {dod * 100:.1f}%")
```

## Step 3: Reserve Margin for Aging

Solar cells degrade under radiation and thermal cycling, and Li-ion capacity fades over thousands of LEO cycles. Designing for at least **20% power margin** at end-of-life prevents brownouts late in the mission.
