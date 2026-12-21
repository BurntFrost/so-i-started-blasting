"""Bake the Unreal ridge and light samples into a Blender world panorama."""
import json
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import noise

random.seed(73)
noise.seed_set(73)
source, output = map(Path, sys.argv[-2:])
data = json.loads(source.read_text())
width = len(data["profiles"][0])
height = width // 2
lon = ((np.arange(width) + .5) / width - .79) * 2 * np.pi
lat = ((np.arange(height)[:, None] + .5) / height - .5) * np.pi
x, z = np.sin(lon) * np.cos(lat), np.cos(lon) * np.cos(lat)
y = np.sin(lat)
# Project a turbulent cloud deck onto the upper hemisphere. The sight line
# towards the horizon spans much more cloud than the zenith.
cloud = np.zeros_like(x)
for row in np.where(lat[:, 0] > -.02)[0]:
    scale = 1.7 / (.25 + y[row, 0])
    cloud[row] = [noise.fractal((a, b, 1.2), .72, 2.07, 8)
                  for a, b in zip(x[row] * scale, z[row] * scale)]
edge = np.clip(np.roll(cloud, 3, axis=0) - cloud, 0, 1)
cover = np.clip((cloud + .18) * 2.3, 0, 1) * np.clip(y * 18, 0, 1)
sun = np.exp(13 * (z * np.cos(.105) + y * np.sin(.105) - 1))
belt = np.exp(-np.abs(y - .05) * 7)
cold = np.array(data["sky"]) * [.46, .76, .83]
warm = np.array(data["dawn"])
def rgb(field, color):
    return field[:, :, None] * color

sky = rgb(.026 + .09 * belt, cold) + rgb(belt * (.065 + .83 * sun), warm)
sky *= (1 - cover * .78)[:, :, None]
sky += rgb(cover * (.024 + .014 * cloud), cold) + rgb(edge * cover * (.04 + sun), warm)
for i, profile in enumerate(data["profiles"]):
    ridge = .068 - i * .046 + np.array(profile) * .068
    haze = np.exp(-np.abs(y - ridge + .052) * 33)
    rock = rgb((.093 - i * .034) * (.8 + .48 * haze), cold)
    rock += rgb((.23 - .09 * i) * sun * (.8 + haze * .42), warm)
    sky = np.where((y < ridge)[:, :, None], rock, sky)
# Keep the nadir uniform for elevated orbit views.
sky = rgb(np.clip(1 + (y + .1) * 6, 0, 1), sky - .018 * cold) + .018 * cold
pixels = np.ones((height, width, 4), dtype=np.float32)
pixels[:, :, :3] = sky
image = bpy.data.images.new("First light", width=width, height=height, float_buffer=True)
image.pixels.foreach_set(pixels.ravel())
image.file_format = 'PNG'
image.filepath_raw = str(output.resolve())
image.save()
