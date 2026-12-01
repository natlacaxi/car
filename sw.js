// Mode hors ligne. Change le numéro de VERSION à chaque mise à jour du jeu.
const VERSION = 'talco-city-v3';
const FILES = ['./', './index.html', './manifest.webmanifest', './css/style.css',
  './js/main.js', './js/world.js', './js/entities.js', './js/audio.js', './js/input.js', './js/missions.js', './js/stunts.js',
  './vendor/three.module.js',
  ...['postprocessing/Pass', 'postprocessing/EffectComposer', 'postprocessing/RenderPass', 'postprocessing/ShaderPass', 'postprocessing/MaskPass', 'postprocessing/UnrealBloomPass', 'postprocessing/OutputPass',
    'shaders/CopyShader', 'shaders/LuminosityHighPassShader', 'shaders/OutputShader', 'utils/BufferGeometryUtils'].map(f => `./vendor/addons/${f}.js`), './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('talco-city-') && k !== VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
