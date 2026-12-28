# Thewclubbiggs®

The official site for **mrbiggs717o** — rap & pop artist from Nashville.
Stream the catalog, shop the lookbook and merch, join the listener club, and book a show.

## What's inside

- **Music** — iPod-style player, album crate, SoundCloud / Apple Music catalog
- **Listener Club** — profiles, streaks, XP leaderboard, spin wheel, Top 10 builder, Wrapped
- **Community** — fan wall, forum, live voice room, suggestions
- **Shop & Lookbook** — merch, 3D dress-up studio
- **Tour** — 3D tour globe, live calendar, booking chat (Gemini), city demand leaderboard (fans vote for their city; optional private email/phone so they hear if a show lands there)
- **Biggs is LIVE** — site-wide banner appears while his YouTube stream is live, and the house TVs carry the stream
- **3D House on phones** — adaptive resolution/FPS quality scaling, cheaper shadows and no MSAA on mobile, paused when hidden, friendly fallback if the GPU drops the scene
- **Talent marketplace** — creator profiles and portfolios

## Tech

React 19 + Vite + Tailwind, Three.js, Firebase (Auth + Firestore), and an Express
server (`server.ts`) for the Gemini chat and social feeds. Built and hosted with Google AI Studio.

## Run locally

Requires Node.js.

1. `npm install`
2. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`
3. `npm run dev`

## 3D models

GLBs in `public/assets` are committed uncompressed so they stay editable
with the scripts in `scripts/`. Compression happens at build time:
`npm run build` runs `scripts/compress-models.mjs` after Vite, which
meshopt-compresses (`EXT_meshopt_compression`) every `.glb` in
`dist/assets` in place — 9.0MB → 3.5MB total, so the 3D house and
dress-up download far fewer bytes on phones. `body.glb` textures are
also capped at 1024px. The script dequantizes before meshopt (running
meshopt directly collapses the pre-quantized villa geometry), skips
already-compressed models, and fails the build loudly on error.

Models must be loaded through `createGltfLoader()` in
`src/utils/gltfLoader.ts`, which attaches the meshopt decoder. The
decoder also loads plain GLBs, so `npm run dev` serving the
uncompressed originals works unchanged. Bump a model's `?v=` in code
whenever it is rebuilt, so phones skip the cached copy.

## Firebase setup notes

- **Anonymous sign-in must be enabled** (Firebase Console → Authentication → Sign-in method → Anonymous).
  Every visitor gets a silent guest account so the database can tell whose profile is whose.
- After changing `firestore.rules`, deploy them (`firebase deploy --only firestore:rules`,
  or paste them into Firebase Console → Firestore → Rules). The private
  `tour_city_contacts` collection (city-vote email/phone, admin-read-only) only
  works once the current rules are deployed.
