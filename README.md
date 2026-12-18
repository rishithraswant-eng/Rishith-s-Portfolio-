# Rishith Raswant — The Living Pond

A responsive, interactive portfolio landing page. No framework, build step, API key, or runtime dependencies are required.

## Run locally

Run `npm run dev` from this directory and open `http://127.0.0.1:5188`. Use `npm run check` and `node verify.mjs` for syntax and behavior checks.

## Experience

- Five koi use individual scale textures and flexible spines. They pursue the normal mouse pointer and gently separate from each other.
- Three pink axolotls have body-attached articulated feet, a flexible tail, and six feathery gills inspired by the supplied reference.
- Five luminous moon jellies steer away from the pointer.
- A WebGL water surface adds moving caustics and ripple refraction over the pond bed. Canvas ripples remain available if WebGL is unsupported.
- Glass navigation, inhabitants and context dialogs, an original felt-piano ambient score and synthesized pond sounds, starting on first interaction, and an icon mute control in the navigation.
- Touch interaction, keyboard-accessible controls and section focus management. Reduced-motion preferences start the pond paused.

The landing page includes working About me, Work, and Journey sections. The Work section features the Living Pond itself; the introduction and first journey entry use only established project context. No invented jobs, credentials, projects, or contact details are included.

## Files

`dist/index.html` contains the accessible page structure; `dist/styles.css` controls the glass surfaces and responsive layout; `dist/pond.js` contains creature rendering, steering and UI controls; `dist/audio.js` generates original music, reverb, water ambience and droplets without third-party audio; `dist/water.js` contains the WebGL water renderer. The static deployment is described in `.openai/hosting.json`.

## Artwork

The botanical pond bed in `dist/assets/pond-bed.png` was created with the built-in image-generation tool for this project. The animals, ripples, and water movement are rendered in code. The final generation prompt is preserved in `asset-provenance.json`. The reference photograph was used for axolotl anatomy and coloring, rather than inserted as a rectangular photograph.

Audio provenance and the reference licensing pages are preserved in `dist/assets/audio/credits.json`. No Minecraft samples, stock recordings or game compositions are packaged.

## Themes and navigation

Use the sun/moon switch to change between the sunlit botanical pond and a moonlit blue pond. The preference is stored in browser local storage. Water caustics and refraction respond to the selected theme, jellyfish glow more strongly at night, and reduced-motion preferences remain respected. Navigation uses real hash links, supports direct section URLs, and returns to the pond with Escape or the section return link.

## About landing

The About section pairs the supplied biography with a transparent subject cutout. `dist/portrait.js` samples only visible subject pixels into a WebGL particle portrait: move over it to scatter locally, or click/tap to disperse the silhouette. Particles return to their source positions. Rendering stops outside About; reduced-motion preferences disable dispersal, and a static cutout remains available without WebGL. Light and dark palettes share the site theme switch. Portrait generation provenance is recorded in `portrait-provenance.json`.

The portrait is rendered as a monochrome grey particle cloud with a drifting edge haze. The original cutout supplies the silhouette and tonal detail; no background is sampled. Theme-aware grey shading keeps the cloud visible against both backgrounds.

## About chapters and skill rooms

About scrolls through the portrait introduction, five arched skill doors, and a three-bench technical stack. Each door has a native dialog article with its own skill list, hinged opening, Escape dismissal and focus return. The chapter navigator scrolls within About; it does not leave the route or start pond audio. The workbench groups all supplied tools by use. Reduced motion skips the door transition and smooth scrolling. The portrait renderer sleeps while its introduction is outside the scroll viewport. The dark palette uses graphite surfaces and restrained sage accents; the night pond has two softly lit channels near the planted banks.

## Work cave
Work lazy-loads a local Three.js module and a cinematic cave plate. Scroll moves a perspective camera past 13 raycast project frames, water, dust and emerald geometry. The filmstrip and collection provide keyboard-friendly alternatives. Reduced motion and WebGL failure use a static collection. Rendering pauses off Work and while an article is open. Projects are sourced from dist/projects.json; source links and prototype boundaries are included in each case study. Run node verify-work.mjs for content and image-reference validation. Artwork provenance is in cave-asset-provenance.json; Three.js MIT license is in dist/vendor.


## Integrated cave, day and night
The Work route now embeds the recording-based cave experience while retaining the global portfolio header. The scene combines a depth-displaced chamber photograph with a perspective tunnel mesh and stalactites. Night mode adds animated gold fireflies, mirrored glimmers and warped cyan water caustics. Same-origin messages carry theme, visibility and project selection between the scene and shared native article reader. Each of 13 projects has a distinct code-native illustration generated by tools/project_art.py. The All projects dialog provides touch and keyboard access. The reader pauses scene rendering while open. The motion preview URL remains available with the complete site header and functional articles.

## Clear-water night and cave wildlife
Night uses a separate photographic environment plate with visible submerged stones; the daylight composition is preserved. Fine UV refraction animates the surface without emissive contour lines. The pond shares broad blue/cyan/violet submerged illumination, multiplied into its existing stone detail. The cave has 300 fireflies with a separate additive, water-clipped mirrored pass. Six procedural mesh bats have keyboard-accessible projected hit targets and one-shot wake, unfold, flight and disappearance states. Product covers are source-grounded illustrative UI compositions, including original repository brand artwork where available; they are not captured app screenshots. Run verify-bats.mjs for the flight lifecycle test. Night asset provenance is in cave-water-v3-provenance.json.


## Mobile performance and QA

Scene images use compressed WebP versions; the portrait loads on entering About. Phones render the pond, portrait, cave and forest at 30 fps with lower pixel counts and simpler cave geometry. The phone project ribbon is a native swipe gallery instead of a second WebGL renderer. Touch capsule physics, all case studies, cave interactions, forest touch controls and Guided Walk remain available. Narrow/landscape layouts include safe-area spacing and larger navigation targets.

Run `npm run check` for simulation and source checks. Run `node mobile-browser-qa.mjs` from this directory for Chrome touch-emulation tests (set `CHROME_BIN` if Chrome is elsewhere). It covers five skill dialogs, 18 capsules and dragging, 13 project dialogs, gallery scrolling, theme synchronization, simultaneous touch movement/jumping, all 12 guided stops, 320/360/390/430-pixel portrait and 667-pixel landscape layouts, desktop navigation, and reduced motion. It also records first paint under 100 ms network latency, 750 KB/s download and 4x CPU slowdown. Browser screenshots go to a temporary QA directory. Emulation is not a substitute for testing physical iOS/Android devices.
