#!/usr/bin/env node
/**
 * Regression guard for Mike's settled site decisions.
 * Grep-level checks only — no install needed: `node scripts/check-decisions.mjs`
 * Exits non-zero and names the decision that broke.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TEXT = /\.(ts|tsx|js|jsx|mjs|html|css|json)$/;

function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) collect(path, out);
    else if (TEXT.test(name)) out.push(path);
  }
  return out;
}

const files = [
  ...collect(join(root, 'src')),
  join(root, 'server.ts'),
  join(root, 'index.html'),
].map((path) => ({ path: relative(root, path), text: readFileSync(path, 'utf8') }));

const failures = [];
const check = (ok, label) => {
  if (!ok) failures.push(label);
};
const absent = (pattern, label) => {
  const hits = files.filter((f) => pattern.test(f.text)).map((f) => f.path);
  check(hits.length === 0, `${label} — found in: ${hits.join(', ')}`);
};
const present = (file, pattern, label) => {
  const entry = files.find((f) => f.path === file);
  check(Boolean(entry && pattern.test(entry.text)), `${label} — missing from ${file}`);
};

// Removed / shelved — must stay out
absent(/\bvalet\b/i, 'Valet stays removed');
absent(/\bblitz\b/i, 'BLITZ stays shelved');
absent(/paramount\s*\+|paramount plus/i, 'Paramount+ stays shelved');
absent(/musicPhone|music-phone|music phone/i, 'Music phone stays out');
// Teleport removed, places kept (Mike 2026-12-30): no teleport sheet/
// destinations/buttons or HUD Go-to menu — Nashville places stay for info
// and GPS routing to walk/drive; stairs and the car elevator stay.
absent(/TeleportSheet|TELEPORT_DESTINATIONS|teleportTo|onTeleport/, 'Teleport places stay removed');
absent(/⚡ Teleport|Teleport destinations/, 'Teleport buttons stay removed');
// Red marker removed (Mike 2026-12-30): no Marker HUD button, draw bar,
// stroke system, or held marker. Prop/feed/map markers are a different
// thing and stay.
absent(/RedMarkerBar|redMarkerDraw|createRedMarkerSystem|setMarkerState|setMarkerAim|undoMarkerStroke|clearMarkerStrokes|onMarkerCountChange/, 'Red marker stays removed');
absent(/showMarker|markerOpen|onToggleMarker|red marker/i, 'Marker button stays removed');
// (Scoped to the AI-chat copy in server.ts: ClassicIpodPlayer's own comments
// still call its in-house open state a floating widget, which is fine.)
{
  const server = files.find((f) => f.path === 'server.ts');
  check(Boolean(server) && !/persistent floating iPod/i.test(server.text), 'AI chat does not describe a floating home-screen iPod');
}

// The Gulch stays in (Mike 2026-12-30): district, wings mural, GPS
// place — places kept for GPS walk/drive, no teleport back in.
present('src/room3d/city/places.ts', /the-gulch/, 'The Gulch GPS place stays in');
present('src/room3d/city/gulch.ts', /buildTheGulch/, 'The Gulch district stays in');
present('src/room3d/city/gulch.ts', /WhatLiftsYou wings mural/, 'Gulch wings mural stays in');
present('src/room3d/cityNav.ts', /'the-gulch': \[-84, 838\]/, 'Gulch GPS street edge stays Demonbreun/12th');

// Website slow + hard to move (Mike 2026-12-30): the aquarium's eleven
// point lights were paid by every lit pixel in the house — consolidated
// to three spill lights, and Biggs moves at real frame time (100ms cap,
// not 50ms half-speed at low FPS) with a small joystick deadzone.
{
  const aquarium = files.find((f) => f.path === 'src/room3d/buildAquarium.ts');
  const lights = aquarium ? (aquarium.text.match(/new THREE\.PointLight/g) || []).length : 99;
  check(lights <= 1, `Aquarium point lights stay consolidated (one spill constructor, 3 lights) — found ${lights} constructors`);
}
present('src/room3d/createVillaScene.ts', /Math\.min\(clock\.getDelta\(\), 0\.1\)/, 'Biggs moves at real frame time, no 50ms half-speed cap');
absent(/push < 0\.16/, 'Joystick deadzone stays small (0.08), Biggs moves on a light push');
present('src/room3d/createVillaScene.ts', /villa\.petBird\.group/, 'Pet bird stays out of static batches so it can fly/roam');
present('src/room3d/buildAquarium.ts', /boundingSphere = new THREE\.Sphere/, 'Aquarium fish stay frustum-culled by tank sphere, not always drawn');
// Game lagging & skipping hard (Mike 2026-12-30): Nashville's district-sized
// joined meshes are split into ~300m cells so the frustum can cull them,
// traffic compacts to active cars only (pooled cars submit zero vertices),
// the river reflection stays in its corridor, and adaptive sharpness reacts
// in well under a second instead of cooking at full ratio.
present('src/room3d/buildSkyline.ts', /splitCityCells\(land\)/, 'City meshes stay split into frustum-cullable cells');
present('src/room3d/buildSkyline.ts', /splitCityCells\(below\)/, 'River reflection stays cell-split');
present('src/room3d/city/buildTraffic.ts', /b\.mesh\.count = b\.slot/, 'Traffic submits active cars only, pooled cars cost zero vertices');
present('src/room3d/createVillaScene.ts', /slowFor > 0\.6/, 'Adaptive sharpness steps down fast when frames skip');

// iPod stays in, inside the 3D house. Spotify radio/GTA stations
// removed at Mike's word (2026-12-30) — Biggs songs/SoundCloud/
// YouTube/Club and the AM/FM his-songs radio stay.
present('src/App.tsx', /ClassicIpodPlayer/, 'Classic iPod stays in');
present('src/App.tsx', /3D HOUSE ONLY/, 'iPod stays house-only');
absent(/stationPlayer|CLUB_STATIONS|Radio Los Santos|West Coast Classics|iFruit Radio|The Vibe 98\.8|The Beat 102\.7|San Andreas Radio|blonded 97\.8|Dirty South Classics/, 'Spotify radio stations stay removed');
absent(/Spotify/, 'Spotify stays removed (app + stations)');

// No autoplay: SoundCloud embeds default off, Iron Meridian gets no autoplay permission
present('src/app/soundcloud.ts', /autoPlay = false/, 'SoundCloud autoplay stays off by default');
{
  const tv = files.find((f) => f.path === 'src/components/room/IronMeridianTv.tsx');
  check(Boolean(tv) && !/allow="[^"]*autoplay/.test(tv.text), 'Iron Meridian iframe gets no autoplay permission');
}

// Exactly Mike's two house mirrors (walk-in closet, bed ceiling —
// showroom mirror became the blank room doorway 2026-12-31), and
// they must actually show: full-quality
// HalfFloat/MSAA/mipmap target with a framebuffer-completeness fallback ladder
// (some GPUs give an incomplete target for that combo = black mirror), bright
// plain-silver glass for weak-GPU light mode, low size gate so a mirror across
// the room still reflects Biggs
{
  const arch = files.find((f) => f.path === 'src/room3d/buildArchitecture.ts');
  const block = arch?.text.match(/mirrors: \[([\s\S]*?)\n {4}\],/);
  const entries = block ? block[1].split('\n').filter((l) => l.trim().endsWith(',')).length : -1;
  check(entries === 2, `House keeps exactly 2 mirrors (closet, bed ceiling) — found ${entries}`);
  const mirrors = files.find((f) => f.path === 'src/room3d/mirrors.ts');
  check(
    !!mirrors &&
      /checkFramebufferStatus/.test(mirrors.text) &&
      /targetLevel/.test(mirrors.text) &&
      /isMobile \? 512 : 640/.test(mirrors.text) &&
      /minSize = isMobile \? 0\.08/.test(mirrors.text),
    'Mirrors keep 512/640 reflection + completeness fallback ladder + low size gate'
  );
}

// Cheese crackers display stays in the showroom; behind it, through
// the doorway where the mirror was, is an EMPTY BLANK ROOM (Mike
// cancelled the logistics part 2026-12-31) — no racks/packing/delivery
present('src/room3d/buildBlankRoom.ts', /CHEESE/, 'Cheese crackers box branding stays');
present('src/room3d/buildBlankRoom.ts', /buildCheeseCrackerBox/, 'Cheese crackers box builder stays');
present('src/room3d/buildBlankRoom.ts', /BLANK_ROOM_DOOR/, 'Blank room doorway stays');
present('src/room3d/buildBlankRoom.ts', /buildBlankRoom/, 'Empty blank room builder stays');
present('src/room3d/buildArchitecture.ts', /buildTabletopSnacks/, 'Showroom cheese crackers display stays');
present('src/room3d/createVillaScene.ts', /goToBlankRoom/, 'Blank room walk-in stays');
absent(/Backlit Showroom Mirror/, 'Showroom mirror stays removed (blank room doorway instead)');
present('src/room3d/createVillaScene.ts', /inBlankRoom/, 'Blank room classification stays');
present('src/room3d/buildBackyard.ts', /BLANK_ROOM_DOOR\.x0/, 'Blank room doorway stays open in back wall');
{
  const room = files.find((f) => f.path === 'src/room3d/buildBlankRoom.ts');
  check(!!room && !/logistics|printful|shopify|conveyor|packing|OUT FOR DELIVERY/i.test(room.text), 'Blank room stays empty — no logistics/Printful/packing inside');
}
absent(/buildLogistics|goToLogistics|inLogistics/, 'Logistics room stays removed (empty blank room instead)');
// No graphics downgrades for performance (Mike): full-res body/museum
// artwork, phone pixel-ratio steps and shadow map stay at full quality
present('src/room3d/biggsBody.ts', /isMobile \? 1024 : 2048/, 'Body texture stays full-res on phones');
present('src/room3d/buildMuseum.ts', /maxDim = 4096/, 'Museum artwork stays full-res');
present('src/room3d/createVillaScene.ts', /\[1\.85, 1\.5, 1\.2, 0\.9\]/, 'Phone pixel-ratio steps stay at 720p crisp quality');
present('src/room3d/createVillaScene.ts', /isMobile \? 1024 : 2048/, 'Phone shadow map stays 1024');
absent(/\battic\b|flip couch/i, 'Secret attic/flip couch stays cancelled');

// Calendar + tour map placement stays
present('src/room3d/createVillaScene.ts', /calendar: scheduleStop\(/, '3D calendar stop stays');
present('src/room3d/createVillaScene.ts', /map: scheduleStop\(/, '3D tour-map stop stays');
present('src/components/LiveCalendarModal.tsx', /WorldBookingMap/, 'Tour map stays on the live calendar');

// One big fishtank filling inside Mike's red line in the divider wall
// (full span between the doorways, floor to top line; museum + Biggs
// halves one open volume, arched top under the stairs) plus another
// wall tank expanding south from the stair pillar (Mike: keep what
// he has, just add on, expand from that pillar) — no tank anywhere
// else: not globe, closet, ceiling or calendar wall.
{
  const calls = files.filter((f) => /buildAquarium\(\)/.test(f.text) && !f.path.endsWith('buildAquarium.ts'));
  check(calls.length === 1, `Exactly one aquarium build (one big tank) — call sites: ${calls.map((f) => f.path).join(', ') || 'none'}`);
  const aquarium = files.find((f) => f.path === 'src/room3d/buildAquarium.ts');
  check(
    !!aquarium && /BIG_TANK/.test(aquarium.text) && /MUSEUM_TANK/.test(aquarium.text) && /BIGGS_TANK/.test(aquarium.text) && /STAIR_ARCH/.test(aquarium.text) && /STAIR_SURROUND/.test(aquarium.text) && /surroundArchY/.test(aquarium.text) && /ARCH_CREST/.test(aquarium.text) && /ENTRANCE_ARCH/.test(aquarium.text) && /entranceUnderY/.test(aquarium.text) && /ARCH_TUNNEL/.test(aquarium.text) && /tunnelUnderY/.test(aquarium.text) && /tunnelWaypoint/.test(aquarium.text) && /PILLAR_TANK/.test(aquarium.text) && /pillarWaypoint/.test(aquarium.text) && /DOORWAY_ARCH/.test(aquarium.text) && /doorwayUnderY/.test(aquarium.text),
    'One big red-line tank + museum/Biggs halves + arched top over stair opening + arched stairway entrance + arch tank tunnel / staircase ceiling over whole flight + stair surround + pillar wall tank expanding from the pillar + curved arch tank over the museum doorway all present'
  );
  check(
    !!aquarium && ['tiger', 'lion', 'puffer', 'stingray', 'oscar', 'clown'].every((sp) => aquarium.text.includes(`'${sp}'`)),
    "Biggs's fish species all present: tiger, lion, puffer, stingray, Oscar, clown"
  );
}

// Night lighting: Biggs never a silhouette after dark with the room's
// lights on — rooftop first, then house-wide (Mike 2026-12-30). Warm
// key light follows him, rim becomes camera-side fill, per-room remote
// off stays dark.
{
  const scene = files.find((f) => f.path === 'src/room3d/createVillaScene.ts');
  check(
    !!scene && /biggsNightLight/.test(scene.text) && /nightFill/.test(scene.text) && /zoneLightsOn/.test(scene.text),
    'Night key/fill lighting present (Biggs visible after dark, room lights on, house-wide + rooftop)'
  );
}

// Ice statue (Mike 2026-12-30, his picture): stacked THE / giant W /
// CLUB / BIGGS at the end of the entry hall. Jewelry casing removed at
// Mike's word the same day — solid ice stack only, no tap exhibit; the
// showroom jewelry case is a different thing and stays.
{
  const statue = files.find((f) => f.path === 'src/room3d/buildIceStatue.ts');
  check(
    !!statue && /'THE'/.test(statue.text) && /'CLUB'/.test(statue.text) && /'BIGGS'/.test(statue.text),
    'Ice statue THE/W/CLUB/BIGGS present'
  );
  check(
    !!statue && !/jewelry casing|pendant|caseGlass/i.test(statue.text),
    'Ice statue jewelry casing stays removed'
  );
  absent(/Ice statue jewelry/, 'Ice statue tap exhibit stays removed');
}

// Biggs's pet bird (Mike 2026-12-30, his picture): green/orange/gold/
// black, crest + fan tail, flies and roams the property outside, perches
// rooftop/patio/fence, follows Biggs outside sometimes, chirp on tap only.
{
  const bird = files.find((f) => f.path === 'src/room3d/buildPetBird.ts');
  check(
    !!bird && /crest/i.test(bird.text) && /fan tail/i.test(bird.text) && /follow/i.test(bird.text) &&
      /crossesHouse/.test(bird.text) && /chirp/i.test(bird.text),
    "Pet bird present: crest, fan tail, property flight, follow, tap chirp"
  );
  present('src/room3d/createVillaScene.ts', /petBird\.chirp/, 'Pet bird chirp is tap-only');
}

// Gameplay HUD (Mike 2026-12-30, his video): portrait + HP/XP top-left,
// Nashville clock top-right, round minimap bottom-left always (house +
// city). Mike then removed the iPod/MP3
// widget and duplicate level displays — portrait HUD Lv is the only one.
{
  check(!/MP3 PLAYER|showMp3/.test(files.find((f) => f.path === 'src/components/room/GameplayHud.tsx')?.text ?? ''), 'iPod/MP3 widget stays removed from gameplay HUD');
  present('src/components/room/GameplayHud.tsx', /Lv\{level\}/, 'Portrait HUD keeps the one level display');
  check(!/Lv\{|Level \{/.test(files.find((f) => f.path === 'src/components/room/VillaTopHud.tsx')?.text ?? ''), 'Top bar duplicate level stays removed');
  check(!/Lv\{|Level \{/.test(files.find((f) => f.path === 'src/components/room/BiggsVipPhone.tsx')?.text ?? ''), 'VIP phone duplicate level stays removed');
  present('src/components/room/GameplayHud.tsx', /HP \{hp\}\/100/, 'Gameplay HP bar stays');
  present('src/components/BiggsRoom3DModal.tsx', /<GameplayHud/, 'Gameplay HUD mounted');
  present('src/components/room/CityMiniMap.tsx', /rounded-full overflow-hidden/, 'Round minimap stays');
  absent(/yardCat|buildYardCat/, 'Yard cat stays removed (Mike 2026-12-30)');
  present('src/room3d/buildPetBird.ts', /pet bird/i, 'Pet bird stays');
}

// Biggs VIP phone (Mike 2026-12-30): not only Club Social —
// YouTube, SoundCloud, all 314 songs, Nashville weather/time, energy &
// wins on the home screen (level only in portrait HUD), sponsors on phone.
{
  present('src/components/room/BiggsVipPhone.tsx', /Biggs Songs/, 'VIP phone Biggs Songs app stays');
  present('src/components/room/BiggsVipPhone.tsx', /badge: '314'/, 'VIP phone 314 songs badge stays');
  present('src/components/room/BiggsVipPhone.tsx', /youtube-nocookie/, 'VIP phone YouTube in-house stays');
  present('src/components/room/BiggsVipPhone.tsx', /Advertise Here — on Biggs/, 'VIP phone sponsor standby stays');
  present('src/components/room/BiggsVipPhone.tsx', /wins\.toLocaleString\(\) \} wins|wins\.toLocaleString\(\)/, 'VIP phone wins widget stays');
  present('src/room3d/adSpaces.ts', /'vip-phone'/, 'VIP phone sponsor space stays');
  present('src/components/BiggsRoom3DModal.tsx', /spaceId === 'vip-phone'/, 'VIP phone sponsor ad wiring stays');
  present('src/components/BiggsRoom3DModal.tsx', /label: 'VIP Phone'/, 'VIP phone stays in Biggs menu');
  check(!/VIP Phone/.test(files.find((f) => f.path === 'src/components/room/GameplayHud.tsx')?.text ?? ''), 'Duplicate VIP phone HUD button stays removed');
  check(!/ADVERTISE HERE/.test(files.find((f) => f.path === 'src/components/room/ShopTvRemoteModal.tsx')?.text ?? ''), 'ADVERTISE HERE stays off the main HUD');
  present('src/components/room/ShopTvRemoteModal.tsx', /Advertise here/, 'Small Advertise here link stays inside TV channel surfer');
}

// No player driving (Mike 2026-12-30/31): chauffeur only for his cars
// (Uber & bus rides removed, Mike 2027-01-01), dually removed entirely.
// Chauffeur arrival skip (Mike 2027-01-01): picking a destination skips
// the point-A-to-point-B drive to the chauffeur arriving and Biggs
// stepping out as passenger — no heading-to copy, no mph prompt.
{
  absent(/Lifted Dually|buildDually|CarRadioDeck/, 'Dually + car deck stay removed');
  absent(/Drive the \$\{|I'll drive|WASD drives/, 'Player-driving copy stays removed');
  absent(/Call Uber · take the bus|buildUberCar|buildBusStopSign|BUS_STOPS|passengerTransport/, 'Uber & bus stay removed (chauffeur only)');
  present('src/room3d/buildChauffeur.ts', /buildChauffeur/, 'Chauffeur stays');
  present('src/room3d/createVillaScene.ts', /Chauffeur arriving/, 'Chauffeur arrival skip stays (Mike 2027-01-01)');
  present('src/room3d/chauffeurArrival.ts', /planChauffeurArrival/, 'Chauffeur arrival planner stays');
  absent(/Chauffeur heading to|Chauffeur driving|chauffeur drives|pick where to drive/, 'Long chauffeur drive copy stays removed');
  absent(/irl-skyline-window|irl-gulch-railing|irl-gulch-profile|irl-gulch-stance|irl-broadway-night|Skyline Window View|Gulch Glass Railing|Gulch Balcony Profile|Gulch Balcony Stance|Bridgestone Arena Night/, 'Removed wall pics 4/7/8/9/14 stay removed (Mike 2027-01-01)');
  present('src/room3d/museumCatalog.ts', /Day One Strong/, 'Kept IRL wall pics stay');
  absent(/videoReel|createVideoReel|360° Reveal Reel/, '360 reveal stays off museum/TV walls (art photos instead)');
  present('src/room3d/museumCatalog.ts', /art-360-reveal/, '360 reveal lives in Biggs art photos');
  present('src/room3d/museumCatalog.ts', /lookbook-cover/, 'Lookbook photos live in Biggs art photos');
  present('src/room3d/museumCatalog.ts', /lookbook-suv/, 'Lookbook SUV photo in art photos');
}

// House modal speed (Mike 2026-12-31): no 1s full-modal re-renders while
// playing, forced snapshot emits stay key-gated, first mirror deferred.
{
  absent(/careerNow|setCareerNow|msToBolt|msToNextBolt/, 'Energy timer/countdown stays removed (Mike 2026-12-31)');
  absent(/\+1 in \$\{formatCountdown/, 'Energy countdown UI stays removed');
  present('src/App.tsx', /activeModalRef\.current === 'room' \? 4000 : 1000/, 'Playback progress stays throttled in house');
  present('src/room3d/createVillaScene.ts', /force means "check now"/, 'Snapshot force stays key-gated');
  present('src/room3d/mirrors.ts', /age: -1\.5/, 'First mirror pass stays deferred past boot');
}

// Sit anywhere removed (Mike 2026-12-31): no floor/stairs/ledge sit
// prompt or action — real seats (sofa/chairs/benches/stools) only.
{
  absent(/Sit here|Sit on the ledge|Sit over the city/, 'Sit-anywhere/ledge prompts stay removed');
  absent(/goToRoof\('ledge'\)/, 'Ledge sit action stays removed');
  present('src/room3d/createVillaScene.ts', /canSit: canSitHere\(\) && seatNear\(\) !== null/, 'Sit prompt only near a real seat');
  present('src/room3d/createVillaScene.ts', /currentFloor !== 'stairs'/, 'No sitting on the stairs');
  present('src/room3d/seats.ts', /Sit on the sofa/, 'Normal sofa seats stay');
  present('src/room3d/seats.ts', /Sit in the armchair/, 'Normal chair seats stay');
}

// Slow-again levers (Mike 2026-12-31): chunked build, intent prefetch,
// serialized GLBs, gamma-2 epoxy, bucketed traffic, memoized room props.
{
  present('src/room3d/createVillaScene.ts', /export async function createVillaScene/, 'Scene build stays chunked/async');
  present('src/room3d/createVillaScene.ts', /yieldBuild/, 'Build yields keep spinner alive');
  present('src/app/lazyComponents.ts', /preloadBiggsRoom/, 'House intent prefetch stays');
  present('src/components/home/HeroRunway.tsx', /onPointerDown=\{preloadBiggsRoom\}/, 'Hero house button prefetches on press');
  present('src/room3d/detailedRooms.ts', /showroom: '\/assets\/villa\/showroom\.glb/, 'Showroom GLB queues first');
  check(!/mobileLoading && entry\.area !== 'outside'/.test(files.find((f) => f.path === 'src/room3d/detailedRooms.ts')?.text ?? ''), 'Outside GLB stays serialized (no queue bypass)');
  present('src/room3d/createVillaScene.ts', /loft: cutawayEnabled \|\| loftInView\(\)/, 'Loft GLB gated to upstairs/view');
  present('src/room3d/marble.ts', /GAMMA_LUT/, 'Epoxy gamma-2 pre-decode stays');
  check(!/pow\(\(c \+ 0\.055\) \/ 1\.055, vec3/.test(files.find((f) => f.path === 'src/room3d/marble.ts')?.text ?? ''), 'Epoxy shader pow decode stays removed');
  present('src/room3d/city/buildTraffic.ts', /noCellSplit = true/, 'Traffic buckets protected from static cell-split');
  present('src/room3d/city/buildTraffic.ts', /weldGeometry/, 'Traffic geometry weld stays');
  present('src/App.tsx', /roomRuntimeSync = useMemo/, 'Room runtimeSync stays memoized');
  present('src/App.tsx', /roomAudio = useMemo/, 'Room audio stays memoized');
  present('src/room3d/nashvilleSky.ts', /nashvilleFormatter/, 'Nashville formatter stays hoisted');
}

// Site not loading (Mike 2026-12-31): data-booted only once the real App
// mounts, watchdog banner (not root replacement) if it never does, stale
// HTML-for-JS chunk errors route to recovery, house open clears the
// WebGL-blocked latch, context-loss callback never touches TDZ ctrl.
present('src/main.tsx', /function MountedApp/, 'Booted marker waits for real App mount');
present('index.html', /boot-watchdog/, 'Boot watchdog banner stays');
present('src/utils/lazyWithRetry.ts', /failed to load module script/, 'Stale chunk MIME errors recover');
present('src/components/BiggsRoom3DModal.tsx', /explicit retry: a WebGL-blocked latch/, 'House open clears WebGL latch');
absent(/controllerRef\.current === ctrl\) setWebglUnavailable/, 'Context-loss callback stays TDZ-safe');
absent(/new THREE\.Clock\(/, 'Deprecated THREE.Clock stays out (console warning)');
absent(/PCFSoftShadowMap/, 'PCFSoftShadowMap removed in three r187 stays out (console warning)');
present('src/room3d/createVillaScene.ts', /sceneBuildReady = true/, 'scene build ready guard');

// VIP rename stays
present('src/App.tsx', /WClub VIP/, 'WClub VIP rename stays');

if (failures.length > 0) {
  console.error('Mike-decision regression guard FAILED:');
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`Mike-decision regression guard passed (${files.length} files checked).`);
