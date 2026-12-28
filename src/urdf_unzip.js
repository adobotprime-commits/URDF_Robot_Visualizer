import { unzipSync } from 'fflate';
import * as THREE from 'three';

function normalizeZipPath(p) {
    return p.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
}

export async function loadURDFZip(file, onUrdfReady) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const entries = unzipSync(bytes);
    const urlMap = new Map();
    let urdfPath = null;
    let urdfXml = null;

    const decoder = new TextDecoder();

    for (const [rawName, data] of Object.entries(entries)) {
        if (rawName.endsWith('/') || rawName.includes('__MACOSX/')) continue;
        const norm = normalizeZipPath(rawName);
        const mime = norm.endsWith('.gltf')
            ? 'model/gltf+json'
            : norm.endsWith('.urdf')
                ? 'application/xml'
                : 'application/octet-stream';
        const url = URL.createObjectURL(new Blob([data], { type: mime }));
        urlMap.set(norm, url);

        if (norm.endsWith('.urdf') && !urdfPath) {
            urdfPath = norm;
            urdfXml = decoder.decode(data);
            //console.log(urdfXml.slice(0, 120))
        }
    }

    const manager = new THREE.LoadingManager();
    const baseDir = urdfPath ? urdfPath.slice(0, urdfPath.lastIndexOf('/') + 1) : '';

    manager.setURLModifier((requestedUrl) => {
      // Ignore already-resolved blob/data URLs
      if (requestedUrl.startsWith('blob:') || requestedUrl.startsWith('data:')) {
        return requestedUrl;
      }

      const clean = decodeURIComponent(requestedUrl)
        .split('?')[0]
        .replace(/^package:\/\/[^/]+\//, '')
        .replace(/\\/g, '/')
        .replace(/^(\.\/)+/, '');

      const candidates = [
        normalizeZipPath(clean),
        normalizeZipPath(baseDir + clean),
      ];

      // Also collapse any "../" segments against baseDir
      try {
        const resolvedPath = new URL(clean, `https://zip.local/${baseDir}`)
          .pathname
          .replace(/^\/+/, '');
        candidates.push(normalizeZipPath(resolvedPath));
      } catch {
        // Ignore invalid relative URLs
      }

      for (const key of candidates) {
        if (urlMap.has(key)) {
          return urlMap.get(key);
        }
      }

      // Basename fallback if the ZIP has a different subfolder structure
      const baseName = clean.split('/').pop()?.toLowerCase();
      if (baseName) {
        for (const [key, blobUrl] of urlMap.entries()) {
          if (key === baseName || key.endsWith('/' + baseName)) {
            return blobUrl;
          }
        }
      }

      console.warn('ZIP MISS -> falling back to Vite:', { requestedUrl, candidates, urlMapSize: urlMap.size });
      return requestedUrl;
    });

    console.log(manager);
    await onUrdfReady({ urdfXml, manager, revoke: () => urlMap.forEach(URL.revokeObjectURL) });
}


let revokeCurrentZipUrls = null;
let isLoadingZip = false;

export function setupZipUploadHandler(inputEl, onNewUrdfLoaded) {
    inputEl.addEventListener('change', async (event) => {
        const file = event.target.files?.[0];
        if (!file || isLoadingZip) return;
        isLoadingZip = true;

        try {
            if (revokeCurrentZipUrls) {
                revokeCurrentZipUrls();
                revokeCurrentZipUrls = null;
            }

            await loadURDFZip(file, async ({ urdfXml, manager, revoke }) => {
                revokeCurrentZipUrls = revoke;
                console.log(manager);
                await onNewUrdfLoaded( urdfXml, manager, file.name );

            });
        } catch (err) {
            console.error('Failed to load URDF zip;', err);
        } finally {
            event.target.value = '';
            isLoadingZip = false;
        }
    });
}
