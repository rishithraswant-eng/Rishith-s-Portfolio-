# Rishith Raswant — The Living Pond

A responsive, interactive portfolio landing page. No framework, build step, API key, or runtime dependencies are required.

## Run locally

Run `npm run dev` from this directory and open `http://127.0.0.1:5188`. Use `npm run check` and `node verify.mjs` for syntax and behavior checks.

## Experience

- Five koi use individual scale textures and flexible spines. They pursue the normal mouse pointer and gently separate from each other.
- Three pink axolotls have body-attached articulated feet, a flexible tail, and six feathery gills inspired by the supplied reference.
- Five luminous moon jellies steer away from the pointer.
- A WebGL water surface adds moving caustics and ripple refraction over the pond bed. Canvas ripples remain available if WebGL is unsupported.
- Glass navigation, inhabitants and context dialogs, Minecraft water and swimming sound effects with an original ambient melody, starting on first interaction, and an icon mute control in the navigation.
- Touch interaction, keyboard-accessible controls and native modal focus handling. Reduced-motion preferences start the pond paused.

Only the landing page is implemented. No invented projects, contact details, or unfinished section links are included.

## Files

`dist/index.html` contains the accessible page structure; `dist/styles.css` controls the glass surfaces and responsive layout; `dist/pond.js` contains creature rendering, steering and UI controls; `dist/audio.js` combines locally hosted Minecraft water samples with an original generative melody; `dist/water.js` contains the WebGL water renderer. The static deployment is described in `.openai/hosting.json`.

## Artwork

The botanical pond bed in `dist/assets/pond-bed.png` was created with the built-in image-generation tool for this project. The animals, ripples, and water movement are rendered in code. The final generation prompt is preserved in `asset-provenance.json`. The reference photograph was used for axolotl anatomy and coloring, rather than inserted as a rectangular photograph.

Minecraft audio source information and asset hashes are preserved in `dist/assets/audio/credits.json`. The original game soundtrack is not included.
