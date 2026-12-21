"""Prepare lossless timeline-aligned inputs for the media-studio build command."""

import json
import sys
from pathlib import Path
from subprocess import check_output

import numpy as np
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "work" / "studio"
RATE = 48000
tracks = json.loads(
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


def decode(key):
    data = check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            OUT / "sound" / (key + ".mp3"),
            "-ac",
            "2",
            "-ar",
            str(RATE),
            "-f",
            "f32le",
            "-",
        ]
    )
    a = np.frombuffer(data, dtype="<f4").reshape(-1, 2).copy()
    assert np.isfinite(a).all() and a.std() > 0.001 and np.max(abs(a)) < 0.95, key
    a[:960] *= np.linspace(0, 1, 960)[:, None]
    return a


def prepare(scene):
    folder = OUT / scene
    folder.mkdir(exist_ok=True, parents=True)
    track = tracks[scene]
    bed = decode(track["bed"]) * 0.72
    assert len(bed) == RATE * 30
    hits = np.zeros_like(bed)
    cues = list(track["cues"])
    if scene == "independence-day":
        cues.insert(0, {"asset": "intro", "at": 0.6, "gain": 0.9})
    for cue in cues:
        start = round(RATE * cue["at"])
        samples = decode(cue["asset"])[: len(bed) - start]
        hits[start : start + len(samples)] += samples * cue["gain"]
    hits[-2400:] *= np.linspace(1, 0, 2400)[:, None]
    # media-studio mixes a source at unity and effects at 0.4. Preserve cue ratios.
    gain = min(1, 0.39 / np.max(np.abs(hits)))
    for name, a in [("Effects", hits / 0.4), ("Bed", bed)]:
        wavfile.write(folder / (name + ".wav"), RATE, (a * gain).astype("float32"))
    mix = (bed + hits) * gain
    assert np.max(abs(mix)) < 0.88
    wavfile.write(folder / "Reference.wav", RATE, mix)
    print(scene, "gain", round(float(gain), 3), "peak", round(float(np.max(abs(mix))), 3), flush=True)
    (folder / "Cues.json").write_text(
        json.dumps(
            {"scene": scene, "bed": track["bed"], "cues": cues, "gain": float(gain), "bedGain": 0.72},
            indent=2,
        )
    )


if __name__ == "__main__":
    for scene in sys.argv[1:] or tracks:
        prepare(scene)
