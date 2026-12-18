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

Touch devices keep the same quality policy in portrait and landscape. The Effects switch defaults to Light: 30 fps scene updates, a photographed pond bed without the full-screen water shader, resting portrait particles that wake on tap, reduced forest geometry/reflection work, and a native swipe project gallery. All case studies, capsule physics, cave crystal/bat interactions, the playable forest and Guided Walk remain available. Mobile layouts reserve room for navigation, controls and safe areas. Desktop retains its full scenes.

Run `npm run check` for simulation/source checks and `node mobile-browser-qa.mjs` for Chrome touch tests. The latter covers dialogs, capsules, multi-touch gameplay, 12 guided stops, effects, theme synchronization, panel overlaps, and portrait/landscape widths from 320 to 932 CSS pixels. Set `CHROME_BIN` if Chrome is installed elsewhere; `QA_SCREENSHOTS` chooses its screenshot directory.

`webkit-browser-qa.mjs` runs the corresponding iPhone-emulated WebKit suite, including native dialog behavior, chapter scroll positioning, all 13 blogs and eight rotation/viewport transitions. Install Playwright into ignored `outputs/phone-qa` and its WebKit binary into `outputs/browsers`; set `PLAYWRIGHT_BROWSERS_PATH` to that absolute path. `PLAYWRIGHT_MODULE` can point to another Playwright installation, and `QA_URL` can target production. Screenshots are saved under ignored `outputs/phone-screens`. Neither browser emulation nor the Windows WebKit port measures physical iPhone GPU performance; physical iOS testing remains separate.
