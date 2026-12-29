/* 3D 초등 과학 실험실 PWA — Service Worker (v0.4.0)
 * 버전을 올릴 때: 아래 CACHE의 버전과 version.json, index.html의 PAGE_VERSION(및 app-version 메타)을 함께 올리세요.
 * - 설치: 앱 셸(HTML·CSS·JS·매니페스트·아이콘·.glb 8종) 프리캐시
 * - 활성화: 이전 sl3d-* 캐시 삭제 + clients.claim()
 * - 문서(index.html): network-first (업데이트 즉시 반영) / 오프라인 시 캐시 폴백
 * - version.json: network-first (버전 확인용)
 * - 나머지 정적 파일: cache-first + 백그라운드 갱신
 * - 새 SW는 대기 상태로 두고, 페이지의 "새 버전 적용" 버튼이 SKIP_WAITING을 보내면 즉시 활성화
 * - 모든 경로는 상대 경로(./)라 https://<user>.github.io/science-lab-3d/ 하위 경로에서 동작합니다.
 */
const CACHE = 'sl3d-v0.4.0';
const CORE = [  './',
  './assets/models/beaker_250ml.glb',
  './assets/models/dropper.glb',
  './assets/models/lab_door.glb',
  './assets/models/lab_table.glb',
  './assets/models/litmus_paper.glb',
  './assets/models/manifest.json',
  './assets/models/prep_shelf.glb',
  './assets/models/reagent_bottle.glb',
  './assets/models/sink_unit.glb',
  './icons/apple-touch-icon.png',
  './icons/icon-192-maskable.png',
  './icons/icon-192.png',
  './icons/icon-512-maskable.png',
  './icons/icon-512.png',
  './index.html',
  './manifest.webmanifest',
  './src/chem.js',
  './src/content/acid-base.js',
  './src/content/guide.js',
  './src/content/materials.js',
  './src/controls.js',
  './src/effects.js',
  './src/feel.js',
  './src/layout.js',
  './src/main.js',
  './src/manifest.js',
  './src/models.js',
  './src/outside.js',
  './src/textures.js',
  './src/tools.js',
  './src/world.js',
  './style.css',
  './vendor/three/LICENSE',
  './vendor/three/loaders/GLTFLoader.js',
  './vendor/three/three.module.min.js',
  './vendor/three/utils/BufferGeometryUtils.js',
  './version.json'];


self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('sl3d-') && k !== CACHE)
        .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  // 범위 밖 경로는 그대로 통과
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  const rel = url.pathname.slice(scopePath.length); // 예: '', 'index.html', 'src/main.js'

  const isDoc = req.mode === 'navigate' || rel === '' || rel === 'index.html';
  if (isDoc) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(req, { cache: 'no-cache' });
        if (fresh && fresh.ok) {
          await cache.put(new Request('./index.html'), fresh.clone());
        }
        return fresh;
      } catch (e) {
        return (
          (await cache.match(new Request('./index.html'))) ||
          (await cache.match(new Request('./'))) ||
          new Response('오프라인 상태입니다. 한 번 이상 접속한 뒤에는 오프라인에서도 실행됩니다.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        );
      }
    })());
    return;
  }

  if (rel === 'version.json') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) await cache.put(new Request('./version.json'), fresh.clone());
        return fresh;
      } catch (e) {
        return (await cache.match(new Request('./version.json'))) || Response.error();
      }
    })());
    return;
  }

  // 정적 파일(JS·CSS·.glb·아이콘 등): cache-first + 백그라운드 갱신
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req)
      .then(async (res) => {
        if (res && res.ok) await cache.put(req, res.clone());
        return res;
      })
      .catch(() => null);
    if (cached) return cached;
    return (await network) || Response.error();
  })());
});
