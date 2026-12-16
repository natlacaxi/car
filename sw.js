// Réseau d'abord (le jeu est toujours à jour), copie locale si la connexion manque ou traîne
const VERSION = 'talco-city-v40';
// Les musiques sont téléchargées avec le jeu (cache séparé qui survit aux mises à jour) : le jeu et la radio marchent hors ligne
const MUSIC_CACHE = 'talco-music';
const MUSIC = ['flowers', 'lunch', 'rhyno'].map(n => `https://natlacaxi.github.io/car/music-${n}.m4a`);
const isMusic = url => MUSIC.includes(url.split('?')[0]);
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/main.js',
  './js/upgrade.js',
  './js/world.js',
  './js/streetlife.js',
  './js/entities.js',
  './js/vehicles27.js',
  './js/craft27.js',
  './js/stunts.js',
  './js/districts.js',
  './js/bank.js',
  './js/crime.js',
  './js/quality.js',
  './js/pbr.js',
  './js/audio.js',
  './js/input.js',
  './js/missions.js',
  './js/extras.js',
  './js/venues.js',
  './js/country.js',
  './js/route.js',
  './js/civic.js',
  './js/v15.js',
  './js/version.js',
  './js/diag.js',
  './js/airport.js',
  './js/craft2.js',
  './js/continents.js',
  './js/batch.js',
  './js/environment.js',
  './vendor/three.module.js',
  './vendor/addons/postprocessing/Pass.js',
  './vendor/addons/postprocessing/EffectComposer.js',
  './vendor/addons/postprocessing/RenderPass.js',
  './vendor/addons/postprocessing/ShaderPass.js',
  './vendor/addons/postprocessing/MaskPass.js',
  './vendor/addons/postprocessing/UnrealBloomPass.js',
  './vendor/addons/postprocessing/OutputPass.js',
  './vendor/addons/shaders/CopyShader.js',
  './vendor/addons/shaders/LuminosityHighPassShader.js',
  './vendor/addons/shaders/OutputShader.js',
  './vendor/addons/utils/BufferGeometryUtils.js',
  './favicon.png',
  './favicon-512.png',
  './favicon-maskable-512.png',
  './apple-touch-icon.png',
  './logo.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
const TEXTURES = [
  './assets/textures/roof_albedo_1k.jpg',
  './assets/textures/roof_albedo_512.jpg',
  './assets/textures/roof_normal_1k.jpg',
  './assets/textures/roof_normal_512.jpg',
  './assets/textures/roof_orm_1k.jpg',
  './assets/textures/roof_orm_512.jpg',
  './assets/textures/asphalt_albedo_1k.jpg',
  './assets/textures/asphalt_albedo_512.jpg',
  './assets/textures/asphalt_normal_1k.jpg',
  './assets/textures/asphalt_normal_512.jpg',
  './assets/textures/asphalt_orm_1k.jpg',
  './assets/textures/asphalt_orm_512.jpg',
  './assets/textures/facade_brique_normal_1k.jpg',
  './assets/textures/facade_brique_normal_512.jpg',
  './assets/textures/facade_brique_orm_1k.jpg',
  './assets/textures/facade_brique_orm_512.jpg',
  './assets/textures/facade_moderne_normal_1k.jpg',
  './assets/textures/facade_moderne_normal_512.jpg',
  './assets/textures/facade_moderne_orm_1k.jpg',
  './assets/textures/facade_moderne_orm_512.jpg',
  './assets/textures/facade_verre_normal_1k.jpg',
  './assets/textures/facade_verre_normal_512.jpg',
  './assets/textures/facade_verre_orm_1k.jpg',
  './assets/textures/facade_verre_orm_512.jpg',
  './assets/textures/foliage_normal_512.jpg',
  './assets/textures/foliage_rgba_512.png',
  './assets/textures/grass_albedo_1k.jpg',
  './assets/textures/grass_albedo_512.jpg',
  './assets/textures/grass_normal_1k.jpg',
  './assets/textures/grass_normal_512.jpg',
  './assets/textures/grass_orm_1k.jpg',
  './assets/textures/grass_orm_512.jpg',
  './assets/textures/paving_albedo_1k.jpg',
  './assets/textures/paving_albedo_512.jpg',
  './assets/textures/paving_normal_1k.jpg',
  './assets/textures/paving_normal_512.jpg',
  './assets/textures/paving_orm_1k.jpg',
  './assets/textures/paving_orm_512.jpg',
  './assets/textures/sand_albedo_1k.jpg',
  './assets/textures/sand_albedo_512.jpg',
  './assets/textures/sand_normal_1k.jpg',
  './assets/textures/sand_normal_512.jpg',
  './assets/textures/sand_orm_1k.jpg',
  './assets/textures/sand_orm_512.jpg',
  './assets/textures/bark_albedo_1k.jpg',
  './assets/textures/bark_albedo_512.jpg',
  './assets/textures/bark_normal_1k.jpg',
  './assets/textures/bark_normal_512.jpg',
  './assets/textures/bark_orm_1k.jpg',
  './assets/textures/bark_orm_512.jpg',
  './assets/textures/leaves_albedo_1k.jpg',
  './assets/textures/leaves_albedo_512.jpg',
  './assets/textures/leaves_normal_1k.jpg',
  './assets/textures/leaves_normal_512.jpg',
  './assets/textures/leaves_orm_1k.jpg',
  './assets/textures/leaves_orm_512.jpg',
  './assets/textures/carpaint_albedo_1k.jpg',
  './assets/textures/carpaint_albedo_512.jpg',
  './assets/textures/carpaint_normal_1k.jpg',
  './assets/textures/carpaint_normal_512.jpg',
  './assets/textures/carpaint_orm_1k.jpg',
  './assets/textures/carpaint_orm_512.jpg',
  './assets/textures/tire_albedo_1k.jpg',
  './assets/textures/tire_albedo_512.jpg',
  './assets/textures/tire_normal_1k.jpg',
  './assets/textures/tire_normal_512.jpg',
  './assets/textures/tire_orm_1k.jpg',
  './assets/textures/tire_orm_512.jpg',
  './assets/textures/water_normal_1k.jpg',
  './assets/textures/water_normal_512.jpg'
];

self.addEventListener('install', e => e.waitUntil(Promise.all([
  // Le cœur du jeu est obligatoire ; les textures et musiques sont préchargées sans faire échouer l'installation si le réseau coupe.
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))),
  caches.open(VERSION).then(c => Promise.allSettled(TEXTURES.map(async f => {
    if (await c.match(f)) return;
    const r = await fetch(f, { cache: 'reload' });
    if (r.ok) await c.put(f, r);
  }))),
  caches.open(MUSIC_CACHE).then(c => Promise.allSettled(MUSIC.map(async u => { if (await c.match(u)) return; const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); }))),
]).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('talco-city-') && k !== VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));

async function respond(event) {
  const cache = await caches.open(VERSION);
  const saved = await cache.match(event.request, { ignoreSearch: true });
  const network = fetch(event.request.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await cache.put(event.request, r.clone());
    else if (saved) return saved;
    return r;
  });
  if (!saved) return network;
  event.waitUntil(network.catch(() => {}));
  const slow = new Promise(resolve => setTimeout(() => resolve(saved), 2500));
  return Promise.race([network, slow]).catch(() => saved);
}
// Lecture d'un titre depuis le cache, avec prise en charge des requêtes « Range » (indispensable pour l'audio sur iPhone / Chrome)
async function musicResponse(event) {
  const cache = await caches.open(MUSIC_CACHE), url = event.request.url.split('?')[0], hit = await cache.match(url);
  if (!hit) { event.waitUntil(fetch(url, { mode: 'cors' }).then(r => r.ok && cache.put(url, r)).catch(() => {})); return fetch(event.request); }
  const buf = await hit.arrayBuffer(), range = event.request.headers.get('range'), type = 'audio/mp4';
  if (!range) return new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Content-Length': buf.byteLength, 'Accept-Ranges': 'bytes' } });
  const m = /bytes=(\d+)-(\d*)/.exec(range), start = +m[1], end = Math.min(buf.byteLength - 1, m[2] ? +m[2] : buf.byteLength - 1);
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && isMusic(e.request.url)) return e.respondWith(musicResponse(e));
  // Les fichiers audio (requêtes « Range ») passent directement par le réseau : sinon la lecture échoue sur plusieurs navigateurs
  if (e.request.headers.has('range') || /\.(m4a|mp3|ogg|wav)$/i.test(new URL(e.request.url).pathname)) return;
  if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(respond(e));
});
