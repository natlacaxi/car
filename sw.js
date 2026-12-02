// Réseau d'abord (le jeu est toujours à jour), copie locale si la connexion manque ou traîne
const VERSION = 'talco-city-v12';
const FILES = ['./', './index.html', './manifest.webmanifest', './css/style.css',
  './js/main.js', './js/world.js', './js/entities.js', './js/stunts.js', './js/districts.js', './js/bank.js', './js/crime.js', './js/quality.js', './js/audio.js', './js/input.js', './js/missions.js', './js/extras.js', './js/venues.js', './favicon.png', './favicon-512.png', './favicon.svg',
  './vendor/three.module.js',
  ...['postprocessing/Pass', 'postprocessing/EffectComposer', 'postprocessing/RenderPass', 'postprocessing/ShaderPass', 'postprocessing/MaskPass', 'postprocessing/UnrealBloomPass', 'postprocessing/OutputPass',
    'shaders/CopyShader', 'shaders/LuminosityHighPassShader', 'shaders/OutputShader', 'utils/BufferGeometryUtils'].map(f => `./vendor/addons/${f}.js`),
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION)
  .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
  .then(() => self.skipWaiting())));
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
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && e.request.url.startsWith(self.registration.scope)) e.respondWith(respond(e));
});
