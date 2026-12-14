---
title: "ZScale Contrast and Multi-Epoch Infrared Coaddition"
description: "Research notes on visualizing NASA SPHEREx infrared sky survey frames with ZScale stretching and median stacking."
date: "2026-11-18"
category: "Research Note"
tags: [astronomy, space-engineering, python, data-visualization]
---

Raw astronomical FITS frames span an enormous dynamic range: a handful of bright foreground stars can be orders of magnitude brighter than faint background galaxies or dust lanes. A naive linear min-max stretch turns almost the entire frame black.

## ZScale Intensity Stretching

Instead of using absolute extrema, the **ZScale** algorithm samples pixel intensities, fits a line to the sorted central distribution, and clips outliers using a contrast factor. This preserves faint nebular structure while preventing bright stars from washing out the display.

```python
import numpy as np
from astropy.visualization import ZScaleInterval

def normalize_frame(image_2d: np.ndarray) -> np.ndarray:
    interval = ZScaleInterval(contrast=0.25)
    vmin, vmax = interval.get_limits(image_2d)
    clipped = np.clip(image_2d, vmin, vmax)
    return (clipped - vmin) / max(vmax - vmin, 1e-9)
```

## Median Coaddition Across Epochs

When combining aligned infrared exposures across multiple epochs, **median stacking** suppresses transient artifacts like cosmic-ray hits and hot pixels far better than a simple arithmetic mean, at a small trade-off in signal-to-noise ratio.
