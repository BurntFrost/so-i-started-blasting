"""Unreal Python commandlet. Export seamless elevation profiles and linear skylight."""
import json
import math
from pathlib import Path

import unreal

def spectrum(kelvin):
    light = unreal.LinearColor()
    light.set_temperature(kelvin)
    return [light.r, light.g, light.b]

def ridge(angle, seed):
    # Sample a closed circle at progressively finer frequencies.
    noise = unreal.MathLibrary.perlin_noise1d
    x, y = math.cos(angle), math.sin(angle)
    return sum((noise(seed + x * 2**i) + noise(seed + 39 + y * 2**i)) * .57**i
               for i in range(1, 10))

width = 3072
profiles = [[ridge((x + .5) * math.tau / width, seed) for x in range(width)]
            for seed in (13, 28, 111)]
output = Path(unreal.Paths.project_dir()) / "horizon.json"
output.write_text(json.dumps(dict(profiles=profiles, dawn=spectrum(3300), sky=spectrum(11500))))
