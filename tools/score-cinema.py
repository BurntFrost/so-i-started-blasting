"""Original stereo score and foley. Stage only; review before publishing."""

import json
import sys
import zlib
from pathlib import Path
from subprocess import check_output, run

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "work" / "studio" / "sound"
OUT.mkdir(exist_ok=True, parents=True)
SR = 44100
TAU = 2 * np.pi
catalogue = json.loads(
    check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {sceneSoundtracks as s} from './dist/audio.js';console.log(JSON.stringify(s))",
        ],
        cwd=ROOT,
    )
)

# MIDI pedal, pulse length, changes in seconds, bass movement, original melodic figure,
# orchestration, percussion accents, dramatic peak, environmental noise colour.
scores = {
    "independence-day": (
        38,
        0.375,
        [0, 5.9, 9, 13, 16, 22, 26],
        [0, -2, 1, -5, 0, -4, -2],
        [0, 7, 12, 13, 7, 3, 2, 0],
        "brass",
        "X..x..X.x..x",
        13,
        110,
    ),
    "deep-impact": (
        33,
        0.56,
        [0, 6, 10, 13, 19, 25],
        [0, 3, -2, -5, 0, -2],
        [12, 10, 7, 3, 5, 0],
        "bow",
        "X..x..",
        25,
        510,
    ),
    "day-after-tomorrow": (
        42,
        0.47,
        [0, 7.5, 12, 16.5, 20, 25],
        [0, -4, 3, 1, 0, 7],
        [19, 15, 14, 7, 12, 2, 3, 10],
        "ice",
        "........",
        20,
        1850,
    ),
    "day-the-earth-stood-still": (
        36,
        0.67,
        [0, 5, 9, 14.5, 19, 23, 27],
        [0, 7, 1, 0, -5, 1, 7],
        [0, 12, 7, 8, 3, 2, 0],
        "reed",
        "X...x..",
        19,
        270,
    ),
    "terminator-2": (
        35,
        0.25,
        [0, 4, 8, 13, 15.5, 21, 26],
        [0, 1, 0, -4, 1, 0, -2],
        [0, 0, 7, 6, 0, 1, 0, 12],
        "steel",
        "X..x.X.x..",
        13,
        82,
    ),
    "2012": (
        40,
        0.29,
        [0, 3, 6, 10, 14.5, 18, 21, 26],
        [0, -2, 3, 0, -5, 1, 0, -2],
        [0, 3, 2, 0, 7, 5, 3],
        "bass",
        "X.x.X..",
        21,
        155,
    ),
    "war-of-the-worlds": (
        32,
        0.49,
        [0, 4, 8, 12, 16, 20.5, 26],
        [0, 1, 0, 6, 1, 0, -1],
        [0, 1, 7, 6, 0, 12],
        "brass",
        "X...X..x.",
        20.5,
        750,
    ),
    "knowing": (
        41,
        0.42,
        [0, 5, 9, 14, 19, 23, 27],
        [0, -5, -2, 3, 5, 0, 0],
        [7, 12, 15, 19, 17, 14, 10, 5],
        "choir",
        "...x...x",
        23,
        1200,
    ),
    "armageddon": (
        38,
        0.30,
        [0, 4.8, 9.6, 13, 16, 21, 25],
        [0, 5, 3, -2, 0, -5, 0],
        [0, 7, 10, 12, 15, 14, 12, 7],
        "bow",
        "X.xx..x.X.x.",
        16,
        185,
    ),
    "interstellar": (
        34,
        0.6,
        [0, 6, 12, 17, 22, 26],
        [0, 5, -2, 3, 0, 7],
        [12, 7, 14, 7, 15, 7, 19, 7, 17, 7],
        "organ",
        "........",
        26,
        95,
    ),
    "twister": (
        43,
        0.32,
        [0, 5, 8, 11.2, 13, 16, 21.3, 26],
        [0, -5, 0, -2, 3, 0, 1, 0],
        [0, 7, 3, 0, 5, 2],
        "pluck",
        "X..xx.X..x..",
        16,
        415,
    ),
    "dantes-peak": (
        36,
        0.45,
        [0, 6, 9.4, 13.5, 17.7, 21, 24],
        [0, 0, -2, 1, 3, -5, 0],
        [0, 3, 7, 6, 3, 1, 0, 0],
        "brass",
        "X..X.x..",
        13.5,
        130,
    ),
    "gravity": (
        37,
        0.52,
        [0, 6, 8, 11.3, 14.6, 17.9, 22],
        [0, 7, 3, 0, -2, 1, 0],
        [12, 19, 14, 10, 7, 3, 2, 0],
        "ice",
        "Xx......",
        17.9,
        950,
    ),
    "wandering-earth": (
        39,
        0.33,
        [0, 5.3, 10.6, 14, 16, 22, 25.5],
        [0, -2, 3, 5, 0, 7, 0],
        [0, 3, 7, 12, 10, 14, 19, 17],
        "organ",
        "X..xX.xx",
        22,
        220,
    ),
    "evangelion": (
        41,
        0.7,
        [0, 7.5, 10, 12, 16.3, 19, 24, 27],
        [0, -5, 1, 3, -2, -5, 0, 5],
        [15, 14, 12, 7, 8, 3, 7, 12],
        "choir",
        "........",
        24,
        620,
    ),
}


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


class Stage:
    def __init__(self, name, duration):
        self.name = name
        self.mix = np.zeros((round(duration * SR), 2))
        self.rng = np.random.default_rng(zlib.crc32(name.encode()))

    def add(self, start, wave, gain, pan=0, attack=0.005, tail=0.05):
        offset = round(start * SR)
        x = wave[: max(0, len(self.mix) - offset)]
        if not len(x):
            return
        t = np.arange(len(x)) / SR
        amp = np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / tail)
        if np.ndim(pan):
            pan = pan[: len(x)]
        angle = (pan + 1) * np.pi / 4
        self.mix[offset : offset + len(t)] += (gain * x * amp)[:, None] * np.array(
            [np.cos(angle), np.sin(angle)]
        ).T

    def air(self, start, dur, low, high, gain, pan=0, decay=0, attack=0.02, rate=0):
        n = round(dur * SR)
        t = np.arange(n) / SR
        sos = signal.butter(2, [low, high], btype="bandpass", fs=SR, output="sos")
        x = signal.sosfilt(sos, self.rng.normal(size=n))
        x /= max(x.std(), 0.001)
        x *= np.exp(-decay * t / dur) * (0.76 + 0.24 * np.cos(TAU * rate * t))
        self.add(start, x, gain, pan, attack, min(0.35, dur * 0.28))

    def tone(self, start, dur, freq, gain, kind="pure", pan=0, glide=1, attack=0.01):
        t = np.arange(round(dur * SR)) / SR
        phase = TAU * freq * (t + (glide - 1) * t * t / (2 * dur)) + self.rng.uniform(0, TAU)
        if kind in ("bow", "choir", "reed", "brass"):
            phase += 0.085 * np.sin(32 * t) + 0.22 * np.sin(4 * t)
        if kind in ("ice", "steel", "pluck"):
            ratios = {
                "ice": [1, 2.015, 3.93, 6.8],
                "steel": [1, 1.48, 2.73, 4.12],
                "pluck": [1, 2, 3, 4],
            }[kind]
            wave = sum(
                a * np.sin(r * phase) * np.exp(-(3 + i * 2) * t / dur)
                for i, (r, a) in enumerate(zip(ratios, [1, 0.48, 0.25, 0.12]))
                if r * freq < 16000
            )
        elif kind == "drum":
            wave = np.sin(phase + 24 * (1 - np.exp(-43 * t))) * np.exp(-6 * t / dur)
        else:
            harmonics = {
                "bow": [1, 0.55, 0.42, 0.23, 0.17, 0.1, 0.08],
                "choir": [1, 0.25, 0.43, 0.1, 0.15],
                "brass": [1, 0.82, 0.67, 0.44, 0.25, 0.2, 0.14, 0.09],
                "bass": [1, 0.32, 0.17],
                "reed": [1, 0.05, 0.45, 0.08, 0.18],
                "organ": [1, 0.48, 0.25, 0.35, 0, 0, 0, 0.1],
            }
            wave = sum(w * np.sin((i + 1) * phase) for i, w in enumerate(harmonics.get(kind, [1])))
            if kind in ("bow", "brass", "choir", "organ", "reed"):
                wave = 0.67 * wave + 0.33 * np.sin(phase * 1.004)
                wave *= 0.4 + 0.6 * np.sin(np.pi * t / dur)
        self.add(start, wave, gain, pan, attack, min(dur * 0.31, 0.8))

    def scatter(self, start, dur, count, freq, gain, kind):
        for at in self.rng.uniform(start, start + dur, count):
            self.tone(
                at,
                self.rng.uniform(0.045, 0.37),
                freq * 2 ** self.rng.uniform(-1.1, 1.1),
                gain * self.rng.uniform(0.3, 1),
                kind,
                self.rng.uniform(-0.94, 0.94),
                0.89,
                0.002,
            )

    def finish(self, peak, room):
        # Decorrelated early reflections and a filtered, exponentially decaying stereo hall.
        x = self.mix
        t = np.arange(int(SR * room)) / SR
        for ch in range(2):
            ir = self.rng.normal(size=len(t)) * np.exp(-6 * t / room)
            ir[t < 0.028] = 0
            ir = signal.sosfilt(signal.butter(2, 5500, fs=SR, output="sos"), ir)
            ir /= np.linalg.norm(ir)
            x[:, ch] += 0.29 * signal.oaconvolve(x[:, ch], ir)[: len(x)]
        x = signal.sosfilt(signal.butter(2, 29, fs=SR, btype="highpass", output="sos"), x, axis=0)
        x = np.tanh(x / (np.std(x) * 4.8))
        x *= 10 ** (peak / 20) / np.max(np.abs(x))
        n = int(SR * min(0.45, room * 0.1))
        x[-n:] *= np.linspace(1, 0, n)[:, None]
        wavfile.write(OUT / (self.name + ".wav"), SR, x.astype("float32"))
        run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-y",
                "-i",
                OUT / (self.name + ".wav"),
                "-map_metadata",
                "-1",
                "-codec:a",
                "libmp3lame",
                "-b:a",
                "128k",
                OUT / (self.name + ".mp3"),
            ],
            check=True,
        )


def score(id):
    root, step, marks, bass, figure, kind, pattern, hit, color = scores[id]
    a = Stage("bed-" + id, 30)
    for bank in (-1, 1):
        a.air(
            0,
            30,
            max(30, color * 0.45),
            color * 2.1,
            0.07,
            bank * 0.83,
            attack=1,
            rate=0.13 + bank * 0.03,
        )
        a.air(max(0, hit - 6), min(11, 36 - hit), 48, color * 3, 0.135, bank * 0.55, attack=5, rate=0.44)
    for i, (at, delta, end) in enumerate(zip(marks, bass, marks[1:] + [30])):
        length = end - at
        major = at >= 23 and id in ("wandering-earth", "evangelion", "knowing")
        intensity = 0.42 + 0.55 * np.exp(-abs(at - hit) / 7)
        pad = kind if kind in ("choir", "organ", "bow", "brass", "reed") else "bow"
        a.tone(at, length + 0.42, hz(root + delta), 0.59 * intensity, "bass", attack=0.32)
        for voice, interval in enumerate([7, 12, 16 if major else 15, 26 if i % 2 else 22]):
            a.tone(
                at + 0.052 * voice,
                length + 0.68,
                hz(root + delta + interval),
                intensity * [0.22, 0.27, 0.17, 0.09][voice],
                pad,
                [-0.45, 0.22, 0.63, -0.77][voice],
                attack=0.7,
            )
    for i, at in enumerate(np.arange(0.12, 29.6, step)):
        energy = 0.24 + 0.75 * np.exp(-abs(hit - at) / 6)
        if id == "gravity" and at > 22:
            continue
        if id == "terminator-2" and 4 < at < 8:
            continue
        k = i % len(figure)
        if i % 2 == 0 or kind in ("pluck", "ice", "organ", "steel") or energy > 0.62:
            note = root + figure[k] + (12 if kind in ("steel", "bass", "brass") else 24)
            if at > 25 and id in ("evangelion", "wandering-earth") and figure[k] % 12 == 3:
                note += 1
            length = step * (3.6 if kind in ("ice", "pluck", "steel") else 1.45)
            a.tone(
                at,
                length,
                hz(note),
                0.32 * energy,
                kind,
                0.58 * np.sin(i * 0.9),
                attack=0.009 if kind in ("ice", "pluck", "steel") else 0.08,
            )
        accent = pattern[i % len(pattern)]
        if accent != ".":
            a.tone(
                at,
                0.85,
                53 if accent == "X" else 83,
                energy * (0.84 if accent == "X" else 0.41),
                "drum",
                attack=0.003,
            )
            a.air(at, 0.18, 210, 1550, 0.09 * energy, 0.32 * np.cos(i), decay=6, attack=0.002)
    # Atmosphere moves with the action independently of the musical grid.
    if id == "deep-impact":
        for t in [13, 17, 21, 24]:
            a.air(t, 6, 280, 6400, 0.11, (t - 19) / 9, attack=2.4, rate=0.7)
    elif id == "day-after-tomorrow":
        a.scatter(14, 15, 115, 1620, 0.105, "ice")
    elif id == "day-the-earth-stood-still":
        a.scatter(18.8, 7, 180, 625, 0.11, "steel")
    elif id == "terminator-2":
        a.mix[4 * SR : 8 * SR] *= 0.12
        a.tone(4, 6, 2140, 0.045, glide=0.84, attack=0.05)
    elif id == "2012":
        a.scatter(3, 24, 150, 81, 0.34, "drum")
    elif id == "war-of-the-worlds":
        for i, t in enumerate([7.8, 10.3, 12.4, 16, 18.7, 23.4]):
            a.tone(t, 1.4, 43, 0.9, "drum", (-1) ** i * 0.32)
    elif id == "knowing":
        for i in range(6):
            a.tone(5 + i * 2, 10, 130 + i * 45, 0.11, "bow", (-1) ** i * 0.7, 2.35, 2)
    elif id == "armageddon":
        a.scatter(16, 10, 68, 245, 0.18, "steel")
    elif id == "interstellar":
        for i, t in enumerate(np.arange(0, 29.6, 0.75)):
            a.air(t, 0.055, 2300, 5100, 0.12, (-1) ** i * 0.54, decay=5, attack=0.001)
    elif id == "twister":
        for t in range(6, 28, 3):
            a.air(t, 3.7, 95, 950, 0.22, np.linspace(-0.9, 0.9, round(3.7 * SR)), attack=1.4)
    elif id == "dantes-peak":
        a.scatter(6, 20, 84, 113, 0.29, "drum")
    elif id == "gravity":
        for t in np.arange(0, 29, 3.3):
            a.air(t, 1.65, 460, 3200, 0.075, attack=0.63, decay=1.6)
    elif id == "wandering-earth":
        for f in [49, 50, 98, 150]:
            a.tone(13, 13, f, 0.18, "bass", glide=1.59, attack=3)
    elif id == "evangelion":
        for t in [12, 13.4, 14.9, 16.3, 17.6, 18.7]:
            a.tone(t, 4, 698.46, 0.15, "ice", 0.48)
    else:
        for f in [49, 73, 99]:
            a.tone(1, 12, f, 0.21, "reed", glide=1.35, attack=4)
    for at in [c["at"] for c in catalogue[id]["cues"]]:
        start = round((at - 0.25) * SR)
        section = a.mix[start : start + SR]
        section *= np.interp(np.arange(len(section)) / SR, [0, 0.24, 0.4, 0.99], [1, 0.68, 0.65, 1])[
            :, None
        ]
    a.finish(-9, 2.3)


# Each transient has an envelope family, centre frequency, duration and material.
events = {
    "independence-day": [
        ("charge", "lift", 88, 4, "plasma"),
        ("blast", "blast", 46, 4.6, "plasma"),
        ("collapse", "fall", 103, 5, "glass"),
    ],
    "deep-impact": [
        ("entry", "pass", 390, 3, "fire"),
        ("impact", "blast", 51, 5, "water"),
        ("surge", "wash", 75, 5, "water"),
    ],
    "day-after-tomorrow": [
        ("pressure", "wash", 128, 3.5, "wind"),
        ("thunder", "blast", 67, 3.4, "rain"),
        ("freeze", "fall", 520, 5, "ice"),
    ],
    "day-the-earth-stood-still": [
        ("landing", "fall", 96, 4, "bell"),
        ("visor", "lift", 320, 2.5, "steel"),
        ("swarm", "wash", 280, 6, "steel"),
        ("ascent", "lift", 168, 3, "bell"),
    ],
    "terminator-2": [
        ("flash", "flash", 1870, 4, "air"),
        ("shockwave", "blast", 42, 5, "fire"),
        ("collapse", "fall", 72, 4, "glass"),
    ],
    "2012": [("rupture", "fall", 61, 6, "rock"), ("collapse", "blast", 81, 4, "rock")],
    "war-of-the-worlds": [
        ("lightning", "flash", 183, 1.8, "arc"),
        ("horn", "horn", 64, 3.4, "steel"),
        ("heatray", "pass", 995, 2.2, "arc"),
    ],
    "knowing": [("eruption", "blast", 102, 6, "fire"), ("engulf", "wash", 144, 6.8, "plasma")],
    "armageddon": [
        ("countdown", "signal", 724, 3, "clock"),
        ("detonation", "blast", 49, 5, "rock"),
        ("flyby", "pass", 155, 1.7, "rock"),
    ],
    "interstellar": [("orbit", "pass", 112, 4.5, "bell"), ("horizon", "fall", 196, 4, "bell")],
    "twister": [
        ("thunder", "blast", 57, 4, "rain"),
        ("touchdown", "wash", 53, 5.4, "wind"),
        ("crash", "fall", 135, 3.4, "wood"),
    ],
    "dantes-peak": [
        ("eruption", "blast", 39, 5.8, "rock"),
        ("lightning", "flash", 252, 2, "arc"),
        ("surge", "wash", 89, 5, "fire"),
    ],
    "gravity": [
        ("alert", "signal", 943, 2.5, "alarm"),
        ("impact", "blast", 133, 2.4, "hull"),
        ("adrift", "pass", 234, 6, "suit"),
    ],
    "wandering-earth": [
        ("ignition", "lift", 53, 5.7, "fire"),
        ("detonation", "blast", 71, 4.6, "plasma"),
        ("escape", "lift", 156, 4.5, "bell"),
    ],
    "evangelion": [
        ("lance", "pass", 602, 2, "steel"),
        ("cross", "blast", 174, 2.3, "bell"),
        ("rise", "lift", 87, 5, "choir"),
        ("pulse", "wash", 349, 5, "bell"),
    ],
}


def effect(id, name, action, f, d, material):
    a = Stage(id + "-" + name, d)
    if action == "blast":
        a.tone(0.005, d * 0.55, f, 1.5, "drum", glide=0.54, attack=0.003)
        a.air(0, 0.24, 480, 4600, 0.49, decay=7, attack=0.002)
        for i, pan in enumerate([-0.59, 0.64]):
            a.air(0.04 + i * 0.07, d * 0.94, 31, 172 + f, 0.68, pan, 3, 0.04, 2.7 + i)
            a.air(0.09, d * 0.7, 155, 1250, 0.22, pan, 4, 0.03)
        if material in ("rain", "rock"):
            for t in [0.32, 0.74, 1, 1.68]:
                a.tone(t, 1.3, f * 0.83, 0.53, "drum", a.rng.uniform(-0.7, 0.7))
    elif action == "fall":
        for j in range(6):
            a.tone(0.032 * j, d * 0.78, f * (1 + 0.26 * j), 0.21, "bass", (-1) ** j * 0.5, 0.29, 0.13)
        a.air(0.05, d * 0.92, 42, 340, 0.32, decay=1.4, attack=0.21, rate=2)
    elif action == "wash":
        for j in range(4):
            a.air(
                j * 0.18,
                d * 0.88,
                38 + 40 * j,
                300 + 560 * j,
                0.29 - j * 0.053,
                (-1) ** j * 0.7,
                attack=d * 0.31,
                rate=1.1 + j * 0.3,
            )
        a.tone(0.03, d * 0.95, f, 0.29, "bass", glide=0.52, attack=0.5)
    elif action == "lift":
        for j in range(5):
            a.tone(
                0.015 * j,
                d * 0.98,
                f * (1, 0.99, 2, 3, 4)[j],
                0.28 / (1 + j * 0.39),
                "bow",
                (-1) ** j * 0.5,
                2.2,
                d * 0.66,
            )
        a.air(0.02, d * 0.98, 100, 1850, 0.15, attack=d * 0.86, rate=6.3)
    elif action == "pass":
        for j in range(3):
            length = d * 0.86
            a.tone(
                0.02 * j,
                length,
                f * (1 + j * 0.018),
                0.22,
                "reed",
                np.linspace(-0.97, 0.97, round(SR * length)),
                0.31,
                length * 0.36,
            )
        a.air(0.04, d * 0.84, 87, 1650, 0.27, np.linspace(-1, 1, round(SR * d * 0.84)), attack=d * 0.33)
    elif action == "flash":
        a.air(0, 0.36, 1100, 8000, 0.5, decay=4, attack=0.002)
        a.tone(0.02, d * 0.97, f, 0.14, glide=0.61)
        a.air(0.065, d * 0.93, 50, 420, 0.48, decay=4)
    elif action == "horn":
        for j, r in enumerate([1, 1.018, 1.49, 2.12]):
            a.tone(0.05 * j, d * 0.9, f * r, 0.4, "brass", (-1) ** j * 0.4, 0.85, 0.19)
        a.air(0.04, 1, 180, 860, 0.13, decay=3)
    elif action == "signal":
        for j, t in enumerate([0, 0.22, 0.85, 1.07, 1.72, 1.94] if name == "alert" else [0, 1, 2, 2.5]):
            a.tone(t, 0.17, f * (1 + 0.25 * (j % 2)), 0.42, attack=0.012)
            a.tone(t, 0.22, f / 4, 0.24, "pluck")
    if material == "glass":
        # A rolling masonry break with short, bright shards above it.
        for at in (0.04, 0.33, 0.7, 1.5, 2.2):
            a.tone(at, 1.2, f * 0.72, 0.87, "drum", glide=0.55)
            a.air(at, 1.3, 50, 760, 0.44, decay=4, attack=0.014)
        for at in a.rng.uniform(0.09, d * 0.83, 155):
            pan = a.rng.uniform(-0.95, 0.95)
            a.air(at, 0.07, 850, 6700, 0.16, pan, decay=5, attack=0.001)
            a.tone(at, 0.04, a.rng.uniform(1350, 3550), 0.061, "ice", pan, attack=0.001)
        a.scatter(0.02, d * 0.87, 105, 93, 0.31, "drum")
    elif material in ("steel", "ice", "hull", "wood", "rock", "arc"):
        pitch = {
            "steel": 524,
            "ice": 1970,
            "hull": 236,
            "wood": 362,
            "rock": 111,
            "arc": 984,
        }[material]
        a.scatter(0.02, d * 0.81, int(18 * d), pitch, 0.28, "ice" if pitch > 1100 else "steel")
        if material == "hull":
            for r in [1, 1.67, 2.73]:
                a.tone(0.03, d * 0.87, 183 * r, 0.43, "steel")
    elif material in ("water", "wind", "rain", "fire", "suit"):
        for j in range(2):
            a.air(
                0.02,
                d * 0.96,
                230,
                5300 if material == "water" else 2250,
                0.13,
                (-1) ** j * 0.81,
                attack=0.23,
                rate=0.94 + j,
            )
        if material == "water":
            a.scatter(0.1, d * 0.86, 115, 830, 0.13, "drum")
        if material == "fire":
            a.scatter(0.03, d * 0.7, 66, 412, 0.15, "pluck")
    elif material in ("bell", "choir", "plasma"):
        for j, r in enumerate([1, 1.5, 2.01, 3]):
            a.tone(
                0.035 * j,
                d * 0.93,
                f * r,
                0.26,
                "choir" if material == "choir" else "ice",
                (-1) ** j * 0.72,
            )
    a.finish(-7 if action != "signal" else -13, 1.5)


def signature():
    a = Stage("intro", 2.1)
    a.air(0, 0.45, 160, 2000, 0.16, attack=0.29)
    a.tone(0.32, 1.6, 63, 0.7, "drum")
    for i, n in enumerate([62, 69, 76]):
        a.tone(0.28 + i * 0.084, 1.5, hz(n), 0.36, "ice", i * 0.55 - 0.55)
    a.finish(-14, 1.6)


if __name__ == "__main__":
    for scene in sys.argv[1:] or scores:
        assert {scene + "-" + e[0] for e in events[scene]} == {
            c["asset"] for c in catalogue[scene]["cues"]
        }
        print(scene, flush=True)
        score(scene)
        for event in events[scene]:
            effect(scene, *event)
    if not sys.argv[1:]:
        signature()
