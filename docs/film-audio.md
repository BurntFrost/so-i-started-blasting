# Cinema score and sound design

Every scene has a new 30-second stereo score. The 44 sound effects play at 63
events keyed to the existing simulation clock. A three-note chime replaces the
spoken introduction once per visit. The browser loads only the selected sounds
after opt-in. Seeking resumes the bed without replaying previous impacts.

## Listening guide

| Scene | Score and movement |
| --- | --- |
| Independence Day | Detuned brass, rising energy and a pressure hit at 13 seconds followed by a cascade of glass. |
| Deep Impact | Bowed swells, a descending entry whistle and waves of filtered surf moving across the stereo field. |
| The Day After Tomorrow | High ice chimes over a low pedal, rolling thunder and brittle cracks during the freeze. |
| The Day the Earth Stood Still | Hollow reeds, resonant landing, metallic swarm and a pitched ascent. |
| Terminator 2 | Uneven steel pulses give way to a four-second drop in level and high ringing before the shock front. |
| 2012 | Seven-step bass pattern, rubble bursts and three collapses at different levels. |
| War of the Worlds | Heavy alternating footsteps, dissonant brass calls, electrical cracks and passing rays. |
| Knowing | Six overlapping rising voices, plasma wash and a major resolution. |
| Armageddon | Driven strings, accelerating countdown, detonation and fragments crossing the stereo field. |
| Interstellar | Organ arpeggios with alternating clock ticks and a falling horizon chord. |
| Twister | Plucked figures, circling wind, wood impacts and successive thunder rolls. |
| Dante’s Peak | Deep brass, lava impacts, lightning snaps and an advancing turbulent roar. |
| Gravity | Filtered breaths, paired heartbeat accents, alarms and hull resonances. The pulse drops out at 22 seconds. |
| The Wandering Earth | A beating cluster of engine tones rises through ignition and resolves into major harmony for the escape. |
| The End of Evangelion | Staggered choral phrases, six bells, luminous cross impacts and a final wash. |

## Rebuild and audition

Run from the repository root. The score uses Python with NumPy and SciPy,
Node 24 and FFmpeg with libmp3lame. The creative-python wrapper selects the
existing environment. All intermediate audio stays in ignored work/studio.

```sh
creative-python tools/score-cinema.py
creative-python tools/cinema-mix.py
```

Pass scene IDs to either Python command for selective development after the
initial full run. Review each scene's Reference.wav and Cues.json before
installing. The installer consumes the **whole staged set**. It refuses to
overwrite local audio that differs from its tracked baseline.

```sh
node tools/install-score.mjs
npm run assets:verify
npm test
npm run build
npx playwright test --project=chromium -g 'every scene decodes|local soundtrack obeys'
```

The generator seeds each sound independently and applies a short score dip
at each cue. Beds peak at −9 dBFS before encoding. Most effects peak at −7 dBFS,
alarms at −13 dBFS and the chime at −14 dBFS. Check decoded levels after changing
the synthesis or the encoder. The web source of truth for event times and gains
is dist/audio.js.

## Local video exports

Build the development site and run it on an available loopback port.

```sh
npm run build:dev
PORT=4287 npm run serve:dev
```

In another terminal, run the following after generating the mixes above.

```sh
node tools/produce-scenes.mjs
node tools/master-scenes.mjs
```

The browser capture uses Chrome on the classic HIGH renderer, a fixed frame step
and a canvas-only 1280 × 720 crop at 24 fps. The browser override to lock quality
is local to the capture. Use --refresh to recapture after visual changes.
The capture command skips completed scenes otherwise. Set CINEMA_URL for another
local server. The master command uses the Mac's media-studio installation and
writes to /Volumes/Flash/Creative/Studio/Projects/Blasting-<id>. Set STUDIO_PREFIX
to a fresh name for another pass. Optional positional scene IDs select masters.

The camera export carries the score on Source.wav and events on Effects.wav.
The offline mix includes the opening chime only on the first scene and compensates
for the production command's effects gain. Twister uses additional headroom for
overlapping impacts. Each project contains Preview.mp4, Master.mov, Mix.wav,
Edit.blend, Cues.json and the verification summary. Only MP3 assets ship with
the interactive player. Keep the Flash drive mounted to edit the local timelines.

<details>
<summary>Historical soundtrack, retired December 2026</summary>

# Film-signature audio

Each scene now has its own 30-second bed composed against that scene's visual
timeline, plus scene-specific transient cues. Nothing is sampled from any film:
every sound is synthesized by `tools/author-audio.py` with SoX and FFmpeg, and the
remaining musical reference is a public-domain composition rendered from scratch. The
audio behavior (consent before download, beds resuming at the timeline position,
cues that fire only when playback crosses them, no replay while scrubbing) is
unchanged from the earlier pass.

## Per-scene design

| Scene | Bed (time-locked) | Cues (fired on crossing) |
|---|---|---|
| Independence Day | Sub-bass mothership hum with metallic craft resonance, sonar-like signal pings and radio static while the signal is detected; the weapon charge builds under the ship 9–13 s; blast tail, rolling firestorm and debris rattle through the collapse | charge 9 s, blast 13 s, collapse 16 s |
| Deep Impact | Ocean and storm gusts under a mournful string pad that lifts from D minor to B-flat major; a descending comet whistle and rip of air 4–13 s; the wall of water rises 14–28 s with sea spray | entry 10 s, impact 13 s, surge 25 s |
| The Day After Tomorrow | Howling wind and a lower moan, both heavier than before, with gusts strengthening from 6 s; the superstorm arrives 8–20 s with hail hiss, blown-snow hiss from 12 s and thunder rolls; from 20 s the deep freeze brings groaning ice and a crystalline shimmer | pressure drop 9 s, thunder 12 s and 16.5 s, freeze 20 s |
| The Day the Earth Stood Still | The sphere's sub-harmonic hum and night air under an original theremin-style line (a nod to the 1951 score's instrument, not its melody); pressure falls through the descent and the landing thumps at 9 s; GORT's metallic groan 10–14 s and the visor's charge hiss 14–19 s; from 19 s an insectile buzz of detuned reeds thickens as the swarm spreads, with matter crackling apart; the sphere departs at 27 s | landing 9 s, visor 14.5 s, swarm 19 s, ascent 27 s |
| Terminator 2 | The last quiet morning with soft wind, a city hum and wind chimes; the thermal flash rings at 4 s and the fireball roars up; the shock front's hurricane, debris and glass 13–23 s; fallout wind with a sparse industrial metallic figure | flash 4 s, shockwave 13 s, collapse 15.5 s |
| 2012 | Earth groans and rising pressure; the fault opens at 3 s and the ground never settles, with rock cracking, two distant sirens and three building collapses; dust after 24 s | rupture 3 s, collapse 10 s, 14.5 s and 21 s |
| War of the Worlds | Ominous drone, ground tremor and electrical charge with three thunder rolls as the lightning strikes; emergence at 6 s; the machines walk from 9 s with servo whines on each step and a mechanical pulse | lightning 1.5 s, 3.5 s, 5.5 s; horn blasts 8 s, 16 s, 26 s; heat rays 20.5 s and 23.5 s |
| Knowing | The solar roar and plasma hiss under a low-string figure on the dactylic rhythm of Beethoven's Seventh (second movement) with an original melodic line and an A-minor pad; eruption tail at 5 s; the ejection rushes 8–27 s; engulfment crescendo from 20 s | eruption 5 s, engulf 23 s |
| Armageddon | Cosmic drones and asteroid rumble with a mission clock and comms static; drilling and grinding 6–15 s; detonation tail, fracturing and the shock 16–21 s; fragment field rumble | countdown beeps 13 s, detonation 16 s, flybys 21 s, 24 s, 27 s |
| Interstellar | An original sustained organ cluster (A minor add 9) swelling over a sub pedal, with a clock ticking every 1.25 s that accelerates as the orbit tightens from 17 s; upper voices and a suspension resolve 17–30 s; at the event horizon everything sinks to a pedal tone | orbit 17 s, horizon 26 s |
| Twister | Plains wind and gusts with a distant tornado siren wailing through the sighting; rain hiss from 4 s; the freight-train roar and sub pressure build from the descent at 8 s through the rope-out, with debris rattle from 14 s, the farmstead splintering at 16 s and three thunder rolls | thunder 11.2 s, 16.6 s and 21.3 s; touchdown 13 s; crash 15.9 s |
| Dante's Peak | Mountain wind and three seismic rumbles under a harmonic tremor; blast tail and jet roar from 6 s with lava-bomb thuds and four lightning cracks; an ominous D-minor string pad from 9 s; the surge's roar and hiss grow from 13 s with ash hiss after 18 s | eruption 6 s, lightning 9.4 s and 17.7 s, surge 13.5 s and 24 s |
| Gravity | Sub drone and suit breathing with radio static; an alert tone at 6 s; an original rising string figure and shimmer from 8 s; muffled thumps and metallic rattle at each impact with a quickening heartbeat from 10 s; the tumble's rotating whoosh and comms hiss from 22 s | alert 6 s, impacts 11.3 s, 14.6 s and 17.9 s, adrift 22 s |
| The Wandering Earth | Planetary-engine sawtooth chord, roar and plasma hiss under an original D-minor pad; the siphoned atmosphere shimmers 8–22 s; engines rise to full burn 14–17 s and hold; Jupiter's ignition tail and fracture crackle at 22 s, the shock at 23.5 s, and the pad turns to D major for the escape | ignition 16 s, detonation 22 s, escape 25.5 s |
| The End of Evangelion | Geofront sub-harmonic hum and thin dusk air under an original hymn-like string progression (A minor, F, D minor, E) that resolves to an A-major organ at 24 s; slow wing beats through the first ten seconds and a metallic shriek as the units settle at 7.5 s; the lance whistles down 10–12 s and lands with a sub thump; crosses of light erupt at 12, 13.4, 14.9, 16.3, 17.6 and 18.7 s, each with a choral ring over a blast tail; the A.T. field shimmers 12–26 s; a deep organ swell and rumble carry the giant's rise from 19 s; the anti-A.T. pulse at 24 s rings out in bells and the sea of souls ascends as a rising shimmer from 26 s | lance 10 s, crosses 12 s, 13.4 s, 14.9 s and 16.3 s, rise 19 s, pulse 24 s |

Timings follow the render modules' own easing windows (for example the Terminator 2
ignition at 4 s, the 2012 rupture at 3 s, the Armageddon split at 16 s, the
Interstellar orbit tightening at 17 s and horizon at 26 s).

## Why nothing is sampled

The site is public and the repository rule is that no film soundtrack or film
recording is included. Film scores and sound design are copyrighted, so
"reflecting the movie" is done by evoking each film's sonic identity with original
synthesis. Wagner's Tristan und Isolde (1859) and Beethoven's Seventh Symphony
(1812) is a public-domain composition; the Knowing bed borrows only the Allegretto's
rhythm with a different melodic line. No recording of the work was used. The Melancholia
bed and its Tristan rendering were retired with that scene on 2026-09-13.
MusicGen output was not used because the local model is licensed for
noncommercial prototyping only.

## Budget

| Set | Files | Size |
|---|---:|---:|
| Beds | 15 | 7.2 MB |
| Cues | 44 | 2.7 MB |
| Intro | 1 | 48 KB |

Audio still downloads only after sound consent, and only the selected scene's bed
and cues are fetched. The previous eleven files totaled 3.6 MB.

The 2026-09-13 scene pass regenerated only `day_after_tomorrow` (heavier wind, gusts and
blown-snow hiss) and rendered the new `day_the_earth_stood_still` bed and four cues; the
three Melancholia files were deleted. Listening review of these nine files is pending.

## Verification (2026-09-13)

Technical checks, run on this Mac with Node 24, the Homebrew SoX build, FFmpeg 9.0.1 and installed Chrome:

| Check | Result |
|---|---|
| Decode and duration | All 37 MP3s decode; beds are exactly 30.00 s, cues 2.0 to 5.0 s |
| Encoded peaks | Beds -12.4 to -13.8 dBFS; cues -8.5 to -13.2 dBFS |
| Band balance | Interstellar organ (150–1200 Hz) within 2 dB of its sub pedal, ticks 20 dB under; Melancholia strings level with the sub; Knowing ostinato 4 dB above the roar |
| Spectrogram review | Six beds inspected: ticks accelerate from 17 s in Interstellar, the Tristan phrase spans 2–18 s, tripod steps land every 2.4 s from 9.2 s, Terminator 2 shows the quiet morning, 4 s flash, fireball, 13 s shock front and 23–30 s metallic figure |
| JavaScript unit/build tests | 94 passed, including the new bed-ownership and on-disk existence test |
| Committed asset checksums | 52 passed |
| Chromium browser suite | 11 passed, including consent-gated audio, playback, scrubbing, volume and scene changes |
| WebKit browser suite | 3 passed, including audio consent, pause/resume and scene changes |

AI observation, separate from the technical checks: CLAP text-to-audio ranking over
all 37 files (10-second windows) placed the intended file first for 5 of 19 short
captions ("countdown beeps", "blizzard wind", "drilling machine", "sun roaring",
"whoosh flyby") and in the top three for 11 of 19 ("church organ", "ticking
clock" and "orchestral strings" ranked second; "ocean waves", "giant footsteps"
and "spaceship hum" third). Broadband beds (rumble, roar, wind) are confused with
each other, and short cues are outranked by beds that contain similar events, so
the ranking is a sanity check, not a measure of quality. Nobody has listened to
these files in this pass; listening review is the remaining step.

Driving the built site in the desktop app's Browser pane with sound enabled
confirmed the consent gate, the per-scene downloads (bed plus that scene's cues
only), the playing state and the intro cue. That pane delivered one animation
frame per second during the check, so the simulation clock crawled and cue
timing could not be judged there; the Chromium suite's soundtrack test covers
cue crossings at full speed.

The four scenes added afterwards (Twister, Dante's Peak, Gravity, The Wandering
Earth) were checked the same way for decode, duration (beds 30 s, cues 2.5 to 6 s)
and encoded peaks (beds -12.4 to -12.6 dBFS, cues -8.4 to -13.5 dBFS); their
listening review is still pending.

The End of Evangelion files (2026-09-15) were checked the same way: the bed is
30.00 s at -12.5 dBFS and the four cues run 2.6 to 5.0 s at -8.4 to -10.5 dBFS.
The hymn-like progression is an original chord sequence; nothing from the film's
score or its closing song was transcribed. Listening review is pending.

## Rebuilding

```sh
python3 tools/author-audio.py
npm run assets:verify   # fails until tools/asset-baseline.json is updated intentionally
```

Regenerated bytes can differ between SoX and FFmpeg versions; review before
updating the checksum manifest.


</details>
