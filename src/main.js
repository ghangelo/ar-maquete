import * as THREE from 'three';
import { MAP_CONFIG } from './config.js';
import { createReliefMesh, computeVideoUvTransform } from './relief.js';

const ui = {
  container: document.getElementById('ar-container'),
  loadingScreen: document.getElementById('loading-screen'),
  spinner: document.getElementById('loading-spinner'),
  loadingTitle: document.getElementById('loading-title'),
  loadingMessage: document.getElementById('loading-message'),
  previewBtn: document.getElementById('btn-preview'),
  retryCameraBtn: document.getElementById('btn-retry-camera'),
  retryArBtn: document.getElementById('btn-retry-ar'),
  hud: document.getElementById('hud'),
  statusDot: document.getElementById('status-dot'),
  statusText: document.getElementById('status-text'),
  elevationSlider: document.getElementById('elevation-slider'),
  elevationValue: document.getElementById('elevation-value'),
  shadeSlider: document.getElementById('shade-slider'),
  shadeValue: document.getElementById('shade-value'),
  previewActions: document.getElementById('preview-actions'),
  penToggleBtn: document.getElementById('btn-pen-toggle'),
  clearDrawBtn: document.getElementById('btn-clear-draw'),
  version: document.getElementById('app-version'),
};
ui.version.textContent = `v${MAP_CONFIG.appVersion}`;

let activeMaterial = null;
let previewSession = null;
let arSession = null;

function setLoadingState({
  title,
  message,
  showSpinner = true,
  showPreviewBtn = false,
  showRetryCameraBtn = false,
}) {
  ui.loadingScreen.hidden = false;
  ui.loadingTitle.textContent = title;
  ui.loadingMessage.textContent = message;
  ui.spinner.hidden = !showSpinner;
  ui.previewBtn.hidden = !showPreviewBtn;
  ui.retryCameraBtn.hidden = !showRetryCameraBtn;
}

function hideLoadingScreen() {
  ui.loadingScreen.hidden = true;
  ui.hud.hidden = false;
}

function setTrackingStatus(state, label) {
  ui.statusDot.dataset.state = state;
  ui.statusText.textContent = label;
}

function loadHeightmap(url) {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (texture) => resolve(texture),
      undefined,
      (err) => reject(err instanceof Error ? err : new Error(`Falha ao carregar ${url}`))
    );
  });
}

function wireHudControls() {
  ui.elevationSlider.value = String(MAP_CONFIG.elevationScale);
  ui.elevationValue.textContent = MAP_CONFIG.elevationScale.toFixed(2);

  ui.shadeSlider.value = String(MAP_CONFIG.shadeStrength);
  ui.shadeValue.textContent = MAP_CONFIG.shadeStrength.toFixed(2);

  ui.elevationSlider.addEventListener('input', () => {
    const val = Number.parseFloat(ui.elevationSlider.value);
    ui.elevationValue.textContent = val.toFixed(2);
    if (activeMaterial) {
      activeMaterial.uniforms.uElevationScale.value = val;
    }
  });

  ui.shadeSlider.addEventListener('input', () => {
    const val = Number.parseFloat(ui.shadeSlider.value);
    ui.shadeValue.textContent = val.toFixed(2);
    if (activeMaterial) {
      activeMaterial.uniforms.uShadeStrength.value = val;
    }
  });
}

async function launchPreview(heightMap, heightMapSize, aspectRatio) {
  setLoadingState({
    title: 'Iniciando Modo Preview 3D',
    message: 'Preparando carta topografica interativa e shader de relevo...',
    showSpinner: true,
    showPreviewBtn: false,
  });

  const { startPreviewMode } = await import('./preview.js');

  previewSession = startPreviewMode({
    container: ui.container,
    heightMap,
    heightMapSize,
    aspectRatio,
    config: {
      ...MAP_CONFIG,
      elevationScale: Number.parseFloat(ui.elevationSlider.value),
      shadeStrength: Number.parseFloat(ui.shadeSlider.value),
    },
    onReady: () => {
      hideLoadingScreen();
      setTrackingStatus('preview', 'Modo Preview 3D');
      ui.previewActions.hidden = false;
    },
  });

  activeMaterial = previewSession.material;

  // onclick (e nao addEventListener) para nao empilhar handlers se o preview reiniciar.
  let penEnabled = false;
  ui.penToggleBtn.onclick = () => {
    penEnabled = !penEnabled;
    previewSession.setDrawMode(penEnabled);
    ui.penToggleBtn.setAttribute('aria-pressed', String(penEnabled));
    ui.penToggleBtn.textContent = penEnabled ? 'Girar mapa' : 'Caneta';
  };

  ui.clearDrawBtn.onclick = () => {
    previewSession.clearDrawings();
  };
}

async function checkMindTargetExists(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

async function withPreferredCameraConstraints(resolution, fn) {
  const mediaDevices = navigator.mediaDevices;
  const origGetUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);
  mediaDevices.getUserMedia = (constraints = {}) => {
    const videoConstraint =
      constraints?.video && typeof constraints.video === 'object'
        ? {
            width: { ideal: resolution.width },
            height: { ideal: resolution.height },
            ...constraints.video,
          }
        : constraints?.video;
    return origGetUserMedia({ ...constraints, video: videoConstraint });
  };
  try {
    return await fn();
  } finally {
    mediaDevices.getUserMedia = origGetUserMedia;
  }
}

async function launchWebAR(heightMap, heightMapSize, aspectRatio) {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Contexto seguro HTTPS ou API de camera indisponivel neste navegador.'
    );
  }

  setLoadingState({
    title: 'Iniciando Camera WebAR',
    message: 'Carregando rastreador MindAR e preparando a camera do dispositivo...',
    showSpinner: true,
    showPreviewBtn: false,
  });

  const { MindARThree } = await import('mindar-image-three');

  const mindarThree = new MindARThree({
    container: ui.container,
    imageTargetSrc: MAP_CONFIG.mindTargetSrc,
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'no',
    ...MAP_CONFIG.mindarFilter,
  });

  arSession = mindarThree;
  const { renderer, scene, camera } = mindarThree;
  // Pixel ratio 1: o render disputa a GPU com o TensorFlow.js do rastreamento.
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);

  await withPreferredCameraConstraints(MAP_CONFIG.cameraIdealResolution, () =>
    mindarThree.start()
  );

  const video = mindarThree.video;
  if (video) {
    video.muted = true;
    video.playsInline = true;
    video.style.zIndex = '0';
    await video.play().catch(() => {});

    const track = video.srcObject?.getVideoTracks?.()[0];
    const caps = track?.getCapabilities?.();
    if (caps?.focusMode?.includes('continuous')) {
      track
        .applyConstraints({ advanced: [{ focusMode: 'continuous' }] })
        .catch((e) => console.warn('Foco continuo nao aplicado:', e));
    } else {
      console.warn('Camera sem foco continuo controlavel; modos:', caps?.focusMode);
    }

    window.addEventListener(
      'pagehide',
      () => {
        video.srcObject?.getTracks?.().forEach((t) => t.stop());
      },
      { once: true }
    );
  }
  renderer.domElement.style.zIndex = '1';

  const videoTexture = new THREE.VideoTexture(video);
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  videoTexture.generateMipmaps = false;
  videoTexture.colorSpace = THREE.NoColorSpace;

  const reliefMesh = createReliefMesh({
    cameraTexture: videoTexture,
    heightMap,
    heightMapSize,
    aspectRatio,
    segments: MAP_CONFIG.meshSegments,
    elevationScale: Number.parseFloat(ui.elevationSlider.value),
    shadeStrength: Number.parseFloat(ui.shadeSlider.value),
    lightDir: MAP_CONFIG.lightDir,
    baseDepth: MAP_CONFIG.baseDepth,
    baseColor: MAP_CONFIG.baseColor,
  });
  reliefMesh.scale.setScalar(MAP_CONFIG.mapWidthFraction ?? 1);
  if (Array.isArray(MAP_CONFIG.mapOffset)) {
    reliefMesh.position.set(
      MAP_CONFIG.mapOffset[0] || 0,
      MAP_CONFIG.mapOffset[1] || 0,
      0
    );
  }
  activeMaterial = reliefMesh.material;

  const syncVideoUvTransform = () => {
    if (!video) return;
    const containerRect = ui.container.getBoundingClientRect();
    const videoRect = video.getBoundingClientRect();
    const { scale, offset } = computeVideoUvTransform(containerRect, videoRect);
    reliefMesh.material.uniforms.uVideoUvScale.value.set(scale[0], scale[1]);
    reliefMesh.material.uniforms.uVideoUvOffset.value.set(offset[0], offset[1]);
  };

  window.addEventListener('resize', syncVideoUvTransform);
  window.addEventListener('orientationchange', syncVideoUvTransform);
  if (video) {
    video.addEventListener('loadedmetadata', syncVideoUvTransform);
  }
  syncVideoUvTransform();
  requestAnimationFrame(() => syncVideoUvTransform());

  const anchor = mindarThree.addAnchor(0);
  anchor.group.add(reliefMesh);

  anchor.onTargetFound = () => {
    syncVideoUvTransform();
    setTrackingStatus('found', 'Carta rastreada');
  };

  anchor.onTargetLost = () => {
    setTrackingStatus('searching', 'Aponte para a carta');
  };

  hideLoadingScreen();
  setTrackingStatus('searching', 'Aponte para a carta');

  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera);
  });
}

async function init() {
  wireHudControls();

  setLoadingState({
    title: 'Carregando modelo digital de elevacao',
    message: 'Lendo heightmap da carta topografica...',
    showSpinner: true,
    showPreviewBtn: false,
  });

  let heightMap;
  try {
    heightMap = await loadHeightmap(MAP_CONFIG.heightmapSrc);
  } catch (err) {
    setLoadingState({
      title: 'Erro ao carregar heightmap',
      message: err.message,
      showSpinner: false,
      showPreviewBtn: false,
    });
    return;
  }

  const img = heightMap.image;
  const imgWidth = img?.naturalWidth || img?.width || 512;
  const imgHeight = img?.naturalHeight || img?.height || 512;
  const heightMapSize = [imgWidth, imgHeight];
  const aspectRatio = MAP_CONFIG.paperAspectRatio ?? imgHeight / Math.max(imgWidth, 1);

  const params = new URLSearchParams(window.location.search);
  const forcePreview = params.get('preview') === '1';

  ui.previewBtn.addEventListener('click', () => {
    launchPreview(heightMap, heightMapSize, aspectRatio);
  });

  ui.retryArBtn.addEventListener('click', () => {
    window.location.search = '';
  });

  if (forcePreview) {
    await launchPreview(heightMap, heightMapSize, aspectRatio);
    return;
  }

  const hasTarget = await checkMindTargetExists(MAP_CONFIG.mindTargetSrc);
  if (!hasTarget) {
    setLoadingState({
      title: 'Arquivo carta.mind nao encontrado',
      message:
        'Compile uma foto/PDF da carta topografica para assets/carta.mind para ativar o WebAR com camera, ou teste agora no Modo Preview 3D.',
      showSpinner: false,
      showPreviewBtn: true,
    });
    return;
  }

  async function startArWithFallback() {
    try {
      await launchWebAR(heightMap, heightMapSize, aspectRatio);
    } catch (err) {
      console.error('Erro ao iniciar WebAR:', err);
      // Libera camera e canvas da tentativa que falhou, senao cada "tentar de novo" empilha outra.
      try {
        await arSession?.stop();
      } catch {}
      arSession = null;
      const detail = err?.message ? ` (${err.message})` : '';
      setLoadingState({
        title: 'Nao foi possivel acessar a camera',
        message: `Verifique se a pagina esta em HTTPS com permissao de camera liberada${detail}, ou teste no Modo Preview 3D.`,
        showSpinner: false,
        showPreviewBtn: true,
        showRetryCameraBtn: true,
      });
    }
  }

  ui.retryCameraBtn.addEventListener('click', () => {
    startArWithFallback();
  });

  await startArWithFallback();
}

init();
