# So I Started Blasting

An interactive 3D apocalypse cinema at [soistartedblasting.com](https://soistartedblasting.com/), with fifteen original movie-inspired scenes and cosmic visualizations.

| Film inspiration | Visualization |
| --- | --- |
| Independence Day | Mothership, energy beam, collapsing skyline |
| Deep Impact | Coastal skyline, Blender-authored breaking wave, patchy foam, crest spray and shoreline wash |
| The Day After Tomorrow | Directional blizzard, windward frost, descending facade ice, frozen streets |
| The Day the Earth Stood Still | Luminous sphere, sculpted metallic GORT, sweeping nanite ribbons, departing arks |
| Terminator 2 | Brief thermal flash, rising volumetric mushroom cloud, pressure front and lingering fallout |
| 2012 | Travelling fault surges, buckling freeway, low dust and a surviving skyline |
| War of the Worlds | Dominant metallic tripod, staggered steps, staggered heat rays and damaged streets |
| Knowing | Textured Sun, directed accelerating flare, timed engulfment and a settling aftermath |
| Armageddon | Angular fractured asteroid, brief core blast, asymmetric fragments, backlit Earth |
| Interstellar | Black hole, accretion disk, lensed halo, orbiting craft |
| Twister | Soft rotating storm ceiling, continuous F5 funnel, clustered debris and settling farm wreckage |
| Dante's Peak | Ridged volcano, rolling ash crown, volcanic lightning and advancing ground-hugging surge |
| Gravity | Backlit Earth, articulated station breakup, directional debris, astronaut drifting from the wreckage |
| The Wandering Earth | Jupiter storm belts, clustered fusion exhaust, surface ignition and Earth’s escape |
| The End of Evangelion | Winged procession, staggered coral crosses, restrained A.T. field, sculpted pale giant rising above Tokyo-3 |

All scenes use the same reversible 30-second timeline and adaptive quality tiers, including an ULTRA tier that renders native Retina and 4K pixels with higher-resolution sky, nebula and explosion assets on dense desktop displays (see [the 4K upgrade](docs/ultra-4k.md)). Cosmic visuals are cinematic interpretations; the black-hole halo is a geometric lensing approximation. No new remote model downloads are needed for the ten scenes added after the original four; the newest four reuse the landscape and space worlds, and The Day the Earth Stood Still replaced Melancholia in the landscape world. The End of Evangelion joins the city world and is the first scene with an ULTRA asset of its own: a 4096-pixel A.T. field lattice with a 1K fallback for every other tier.

The simulation includes authored architectural and spacecraft models, physically based surface materials, HDR lighting, animated weather and particles, and adaptive graphics quality for phones. Scene playback, timeline scrubbing, camera orbit, replay, and graphics controls run entirely in the browser.

The Deep Impact approach now extends across the other fourteen scenes: authored geometry and poses combine with absolute-time rigid motion, shader effects, and instanced particles. New optional GLBs provide 2012’s fault deformation, Twister’s evolving funnel, Knowing’s braided solar prominence, and Interstellar’s ring craft. The shared baked-motion sampler uses C1-continuous Hermite interpolation between poses; the camera remains freely orbitable during playback and pause. Each asset loads on first use and retains its procedural fallback if unavailable. See [the rollout asset pipeline](tools/README.md#remaining-scenes-web-animation-rollout) for the generators and runtime contracts.

Enable **Sound** beneath the player for an original film-signature soundscape for every scene (each bed composed against its timeline, with synchronized transients; see [the audio design](docs/film-audio.md)) and a short three-note opening chime. Volume, pause, replay, speed changes, and timeline scrubbing share the simulation clock. Audio downloads only after consent; missing sounds do not interrupt rendering. Layered storm clouds, distant haze, planetary cloud decks, wave foam, and a generated nebula backdrop add depth while respecting the adaptive quality tiers. See [the media upgrade](docs/media-upgrade.md) for tooling, provenance, and verification.

## Run locally

To create or refine scenes with Codex, use `$blasting-scene-director`. The
[scene authoring guide](docs/scene-authoring.md) covers the five reusable skills,
matching agents, creative briefs, starter factory and browser verification.

From the repository root:

```sh
npm ci
npm run build
npm run serve
```

Open the localhost URL printed by the server. Node 24, npm, Python 3 (verification), and a WebGPU- or WebGL-capable browser are required. Three.js 0.186.0 and its used addons are copied from the locked npm dependency into the hashed build, with their license. Rendering has no runtime CDN dependency; Google Fonts is optional and falls back to system fonts. Models, texture maps, and the HDR environment are included in this repository.

There is no application backend or required environment variable. Edit `dist`, then rebuild; its bare module imports require the build step. Baseline scenes render before optional artwork finishes loading. Failed maps use simpler materials, failed models retain procedural geometry, and each new terrestrial/cosmic scene is constructed only on its first selection. The authored landscape tree is HIGH-tier geometry; BALANCED and LITE keep the procedural crowns so the landscape scenes fit the phone budget.

Run the complete release gate:

```sh
npx playwright install chromium webkit
npm run check
```

`npm run check` remains the full local validation: unit and certificate-tool tests, asset checksums, the hashed build, and browser regressions including exact reverse-pixel, HIGH and ULTRA rendering. The required GitHub **Essential checks** workflow selects the smaller `@essential` browser suite alongside the core checks. Run that browser selection locally with `npx playwright test --project=chromium --project=node-webgl --project=webkit --grep @essential` after building. The exhaustive browser suites are available in **Graphics regression (manual)**; see [release operations](docs/release-operations.md#required-and-manual-checks).

## Code and assets

| Path | Purpose |
| --- | --- |
| `dist/index.html`, `dist/style.css` | Interface and layout |
| `dist/boot.js` | Browser startup and failure handling |
| `dist/simulation.js` | Scene construction, animation, camera, and controls |
| `dist/scenes.js` | Shared scene catalogue for the picker, analytics, and control API |
| `dist/scene-config.js` | Stable renderer identity, camera, and centralized scene environment settings |
| `dist/runtime-state.js` | Privacy-aware bootstrap failures and shared failure UI |
| `dist/terrestrial.js`, `dist/cosmic.js` | Thirteen procedural scene visualizations (terrestrial storms, invasions, the visitation and the Third Impact; cosmic events) |
| `dist/cinema.js` | Materials, effects, and adaptive graphics |
| `dist/atmosphere.js`, `dist/audio.js` | Optional atmospheric textures and consent-based synchronized sound |
| `dist/production.js` | Model loading, instancing, and environment setup |
| `dist/analytics.js`, `dist/telemetry.js` | Analytics bootstrap and sampled graphics measurements |
| `dist/node-runtime.js`, `dist/node-pipeline.js`, `dist/node-materials.js`, `dist/node-shadows.js`, `dist/node-surfaces.js` | Default WebGPU renderer: finishing graph, material adapter, shadows, surface descriptors |
| `dist/node-fields.js` | Generated TSL programs for every custom shader (built by `tools/tsl-generate.mjs`; do not edit) |
| `dist/classic-runtime.js`, `dist/ao-pass.js`, `dist/light-shafts-pass.js` | Previous WebGL renderer and composer chain, loaded only by `?renderer=classic` |
| `dist/render-kit.js`, `dist/shader-program.js`, `dist/particle-atlas.js`, `dist/soft-shadows.js`, `dist/light-shafts.js`, `dist/adaptive-quality.js` | Shared effect, particle, shadow and quality helpers |
| `dist/asset-loading.js`, `dist/sky-loading.js`, `dist/baked-explosion.js` | Optional-asset lifecycle, progressive sky policy, baked explosion sprites |
| `dist/baked-motion.js`, `dist/terrestrial-motion.js`, `dist/cosmic-motion.js`, `dist/invasion-motion.js` | Absolute-time pose sampling, authored motion paths, and procedural fallbacks |
| `dist/assets/` | Compressed GLB models, WebP textures, HDR, and provenance |
| `tools/author-assets.py` | Blender source for the original procedural models |
| `tools/author-terrestrial-motion.mjs`, `tools/author-cosmic-assets.py` | Original fault, funnel, solar prominence, and ring-craft GLB generators |
| `tools/build.mjs` | Deterministic asset fingerprints and rewritten dependency URLs |
| `tools/README.md` | Asset rebuilding and compression commands |
| `tools/check-certificates.py`, `docs/certificate-operations.md` | Verified edge/origin expiry checks and DNS renewal operations |
| `vercel.json` | Static deployment configuration for the connected Vercel project |

See [the asset pipeline](tools/README.md) for rebuilding the models, and [asset sources](dist/assets/SOURCES.md) for Poly Haven texture and environment credits under CC0. Film titles identify visual inspiration; this is an unofficial interactive tribute.

## Deployment

The checked-in `dist` directory remains the editable static source. Vercel runs `npm ci` and `npm run build`, then serves the generated, ignored `build` directory. GitHub `main` deploys to the `so-i-started-blasting` project in `burntfrosts-projects`. Changes reach `main` through pull requests gated by the required `quality` check, or as direct pushes by repository administrators; every push to `main` runs `quality`, and production is assigned only after `release-quality` succeeds for that commit. Previews and direct origins remain protected.

The **Essential checks** workflow runs Build & assets, Chromium/WebGL essentials, and WebKit essentials on pull requests and main pushes. It checks every scene loads, player controls and mobile layout, audio consent, download/renderer fallbacks, and the targeted authored-mesh regression. Both browser jobs are required by `quality`; the existing `release-quality` production gate stays in place. Superseded runs are cancelled together.

The full screenshot/reverse-pixel matrix, HIGH/ULTRA effects and exhaustive renderer tests run only through **Actions → Graphics regression (manual) → Run workflow**. They remain available for graphics changes and visual release review, but do not block routine publication. The hosted deployment smoke and daily Operations checks continue independently. See [release operations](docs/release-operations.md#required-and-manual-checks) for local and manual commands.

`soistartedblasting.com` and `www.soistartedblasting.com` now use Vercel behind Cloudflare's proxy. Their former Sites custom-domain attachments were removed during the September 12, 2026 cutover; that project's configuration is preserved in Git history.

The build fingerprints JavaScript, CSS, models, textures, and HDR files from their SHA-256 content hashes. Local and vendored dependency URLs are rewritten before hashing the importing file, so an asset update changes its importer URLs all the way back to the HTML entrypoint. Runtime asset URLs must be explicit local string literals; dynamically assembled filenames fail the build. Vercel's `/_vercel/` scripts remain provider supplied. `build/asset-manifest.json` records the source-to-output mapping. Dependency resolution validates before staged publication replaces the previous successful build.

Vercel caches only fingerprinted files under `/immutable/` for one year with `immutable`. HTML, the manifest, and other unversioned files revalidate. The configuration retains the existing Vercel project alias redirect to the public domain and security headers. The public domain's hosting and Cloudflare access policy are managed separately from the repository build.

Vercel Authentication protects every deployment and direct origin request. Cloudflare injects a dedicated origin credential for HTTPS requests to the two public hostnames. The credential is managed in provider settings and must never be committed or exposed in client code. Cloudflare removes the bypass-cookie request header and blocks reserved bypass query parameters, including recursively encoded forms. Existing US-only, crawler, bot, and TLS protections remain enabled; origin TLS uses Full (strict).

Certificate renewal uses the [DNS challenge runbook](docs/certificate-operations.md), preserving the audience rules. Run `python3 tools/check-certificates.py` to verify the Cloudflare edge and both Vercel origin hostnames with fresh handshakes. The origin lead time is 45 days; Cloudflare's managed edge lead time is 14 days. DNS issuance was exercised during the September 13 UTC remediation. Do not rely on a historical expiry date or existing TXT values; verify the certificates currently served and publish fresh challenge values for each issuance.

The public header policy matches `vercel.json`: DENY framing, nosniff, strict-origin referrers, restricted device permissions, and two-year HSTS with subdomains/preload intent. Cloudflare's generic security-header transform is disabled so it cannot overwrite these values; its HSTS setting matches the same policy. The preload token does not mean the domain has been submitted to a browser preload list. Cloudflare's content-cache rule retains its immutable legacy ruleset name but is described as Vercel cache ownership and still bypasses duplicate caching.

Content Security Policy enforces compatible resource and document restrictions. The stricter script policy remains **report-only** because Cloudflare injects a bot-detection inline script: a response-header Transform Rule nonce arrives too late to nonce that script. Do not enforce the script restriction until a fresh per-response nonce reaches Cloudflare before injection and both public and preview paths pass browser checks. No script `unsafe-inline`, static nonce, bot-protection exemption, or extra application server was added to hide this incompatibility. Reports are observable in browser security-policy events/console; there is no central report collector.

The essential browser checks include WebKit scene loading, controls, audio, security-policy compatibility and history restoration. These validate the browser engine, not physical iPhone performance or guaranteed back/forward-cache restoration. Optional artwork has a 15-second per-asset deadline and is canceled when the renderer fails; late results are disposed rather than applied to a failed renderer.

The daily Operations workflow verifies certificate lead times. Public delivery, immutable caching, and origin isolation can be checked on demand with `npm run check:public`. Deployment-specific verification and rollback are documented in [release operations](docs/release-operations.md). Workflow files must be activated and verified in provider settings before they constitute a production gate.

Dependabot groups weekly npm and action updates. Three.js upgrades require a coordinated manual change to the pinned version, vendoring assertion, and visual baselines; they are excluded from automatic version updates.

The project uses the Basic build machine. The first remediation preview completed successfully there, and the required Linux CI suite separately validates the full build and browser regressions. Hardware rendering performance comes from the client graphics changes, not the build-machine size.

This replacement preserves the previous video-clip application in Git history. Its API functions, scheduled clip checks, and package dependencies are no longer part of the current application.

## Graphics telemetry

Local GPU profiling and renderer comparisons are documented in [the performance lab](docs/performance-lab.md). `npm run build:dev` produces a separate `build-dev/` with opt-in `stats-gl`. The production build excludes it. Automatic quality now reduces pixel resolution before dropping scene detail, targets 60 FPS with one-second sample windows, and restores quality only after eight healthy windows.

Base Web Analytics is enabled for the Vercel project, and `/_vercel/insights/script.js` is available on the public domain. The repository uses the standard HTML analytics API and does not require Analytics Plus. For another project, enable Web Analytics and redeploy to activate its collection endpoint. Vercel Authentication protects previews and production origins; Cloudflare authenticates the public domain's origin requests.

Speed Insights loads through `/_vercel/speed-insights/script.js` alongside Web Analytics. Both collectors stay disabled on localhost and for DNT/GPC opt-outs, remove URL query strings and fragments before sending, and discard their own pending queue if their script cannot load. This static site uses Vercel's [HTML script integration](https://vercel.com/docs/speed-insights/quickstart), with the [beforeSend hook](https://vercel.com/docs/speed-insights/package#beforesend) shared by both collectors.

| Event | Meaning |
| --- | --- |
| `Scene Ready` | Navigation to the first baseline render; later scenes measure selection to first render. Hidden loading time is excluded. Once per scene. |
| `First Render Work` | CPU/driver time submitting a scene's first frame, including initially paused scenes; not GPU presentation time. |
| `Authored Render Work` | One measurement of the first non-space frame after optional artwork becomes available. |
| `First Load Stall` | Peak visible active frame interval during the initial second, separate from steady-state sampling. |
| `Graphics Quality` | Automatic tier changes and their reason (`slow`, `headroom`, or `viewport`). Deduplicated, with at most eight transitions per page. |
| `Frame Rate` | Average rendered FPS within one sampled window per scene/tier. |
| `Frame Time P95` | 95th-percentile frame interval from the same window, in milliseconds. |
| `Scene Load Failed` | Allowlisted module-load, WebGL-init, authored-assets, or context-lost stage. Deduplicated per scene/stage with a page cap; no URLs or raw error messages. Optional artwork failure does not stop rendering. |

Frame measurements exclude paused/background gaps, allow one second of settling, and collect up to ten seconds or 1,200 frame intervals. Useful partial windows of at least five seconds flush on scene/tier changes or page exit. Each event has two properties to fit base Pro analytics. No per-frame network requests, custom identifiers, or browser storage are used. DNT and Global Privacy Control disable tracking; page URLs have query strings and fragments removed. Analytics is disabled on localhost, and a blocked analytics script does not stop rendering.
