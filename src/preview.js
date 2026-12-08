import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createReliefMesh } from './relief.js';

/**
 * Gera uma carta topografica sintetica (curvas de nivel derivadas do heightmap,
 * grade UTM azulada, rosa dos ventos e moldura padrao IBGE) em um canvas 2D.
 */
function renderBaseTopographicChart(ctx, width, height, heightMap) {
  // Papel cartografico creme claro
  ctx.fillStyle = '#f6f2e6';
  ctx.fillRect(0, 0, width, height);

  const img = heightMap.image;
  if (img) {
    const sampleCanvas = document.createElement('canvas');
    const sw = 256;
    const sh = 256;
    sampleCanvas.width = sw;
    sampleCanvas.height = sh;
    const sctx = sampleCanvas.getContext('2d');
    sctx.drawImage(img, 0, 0, sw, sh);
    const pixels = sctx.getImageData(0, 0, sw, sh).data;

    // Curvas de nivel via Marching-like threshold crossing (14 niveis)
    const levels = 14;
    const out = ctx.getImageData(0, 0, width, height);
    const outData = out.data;

    const sampleH = (x, y) => {
      const ix = Math.min(sw - 1, Math.max(0, Math.floor((x / width) * sw)));
      const iy = Math.min(sh - 1, Math.max(0, Math.floor((y / height) * sh)));
      return pixels[(iy * sw + ix) * 4] / 255;
    };

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const h = sampleH(x, y);
        const hRight = sampleH(x + 1, y);
        const hDown = sampleH(x, y + 1);
        const lvl = Math.floor(h * levels);
        const isContour =
          Math.floor(hRight * levels) !== lvl ||
          Math.floor(hDown * levels) !== lvl;

        if (isContour) {
          const isMaster = lvl % 4 === 0;
          const idx = (y * width + x) * 4;
          if (isMaster) {
            outData[idx] = 122;
            outData[idx + 1] = 66;
            outData[idx + 2] = 32;
          } else {
            outData[idx] = 166;
            outData[idx + 1] = 112;
            outData[idx + 2] = 68;
          }
        }
      }
    }
    ctx.putImageData(out, 0, 0);
  }

  // Margem da carta e quadricula UTM
  const margin = Math.round(width * 0.045);
  const innerW = width - margin * 2;
  const innerH = height - margin * 2;

  ctx.strokeStyle = 'rgba(24, 92, 148, 0.35)';
  ctx.lineWidth = 1;
  const gridCols = 6;
  const gridRows = 6;
  for (let i = 1; i < gridCols; i++) {
    const gx = margin + (innerW * i) / gridCols;
    ctx.beginPath();
    ctx.moveTo(gx, margin);
    ctx.lineTo(gx, margin + innerH);
    ctx.stroke();
  }
  for (let j = 1; j < gridRows; j++) {
    const gy = margin + (innerH * j) / gridRows;
    ctx.beginPath();
    ctx.moveTo(margin, gy);
    ctx.lineTo(margin + innerW, gy);
    ctx.stroke();
  }

  // Moldura dupla estilo carta sistematica IBGE/DSG
  ctx.strokeStyle = '#1b1d21';
  ctx.lineWidth = 3;
  ctx.strokeRect(margin, margin, innerW, innerH);
  ctx.lineWidth = 1;
  ctx.strokeRect(margin - 6, margin - 6, innerW + 12, innerH + 12);

  // Titulo e seta norte
  ctx.fillStyle = '#1b1d21';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CARTA TOPOGRAFICA (SIMULACAO DEM)', width / 2, margin - 14);

  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('N ▲', width - margin - 10, margin + 24);
}

/**
 * Inicia o Modo Preview 3D interativo usando exatamente os mesmos shaders GLSL
 * do modo WebAR, simulando a camera com um render pass da folha plana.
 */
export function startPreviewMode({
  container,
  heightMap,
  heightMapSize,
  aspectRatio,
  config,
  onReady,
}) {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 20);
  camera.position.set(0, -1.05, 1.05);
  camera.up.set(0, 0, 1);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minDistance = 0.55;
  controls.maxDistance = 3.2;
  controls.target.set(0, 0, 0.04);

  // Canvas 2D editavel representando o papel fisico impresso
  const texW = 1024;
  const texH = Math.max(256, Math.round(texW * aspectRatio));
  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = texW;
  paperCanvas.height = texH;
  const paperCtx = paperCanvas.getContext('2d');
  renderBaseTopographicChart(paperCtx, texW, texH, heightMap);

  const paperTexture = new THREE.CanvasTexture(paperCanvas);
  paperTexture.minFilter = THREE.LinearFilter;
  paperTexture.magFilter = THREE.LinearFilter;
  paperTexture.colorSpace = THREE.NoColorSpace;

  // Pass 1: cena plana simulando o frame da camera sobre o mapa fisico
  const flatScene = new THREE.Scene();
  flatScene.background = new THREE.Color('#191d24');

  const deskGeo = new THREE.PlaneGeometry(6, 6);
  const deskMat = new THREE.MeshBasicMaterial({ color: '#1e242d' });
  const deskFlat = new THREE.Mesh(deskGeo, deskMat);
  deskFlat.position.z = -0.002;
  flatScene.add(deskFlat);

  const flatPaperGeo = new THREE.PlaneGeometry(1, aspectRatio);
  const flatPaperMat = new THREE.MeshBasicMaterial({
    map: paperTexture,
    side: THREE.DoubleSide,
  });
  const flatPaperMesh = new THREE.Mesh(flatPaperGeo, flatPaperMat);
  flatScene.add(flatPaperMesh);

  // RenderTarget que funciona como uCameraTex para o shader de relevo
  const dpr = renderer.getPixelRatio();
  const renderTarget = new THREE.WebGLRenderTarget(
    Math.max(1, Math.floor(width * dpr)),
    Math.max(1, Math.floor(height * dpr)),
    {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    }
  );

  // Pass 2: cena com o relevo 3D que projeta os pixels da folha plana
  const reliefScene = new THREE.Scene();
  reliefScene.background = new THREE.Color('#191d24');

  const deskRelief = new THREE.Mesh(deskGeo, deskMat);
  deskRelief.position.z = -0.002;
  reliefScene.add(deskRelief);

  const reliefMesh = createReliefMesh({
    cameraTexture: renderTarget.texture,
    heightMap,
    heightMapSize,
    aspectRatio,
    segments: config.meshSegments,
    elevationScale: config.elevationScale,
    shadeStrength: config.shadeStrength,
    lightDir: config.lightDir,
    baseDepth: config.baseDepth,
    baseColor: config.baseColor,
  });
  reliefScene.add(reliefMesh);

  // Modo Caneta: desenha no papel plano e reflete imediatamente no relevo 3D
  let drawMode = false;
  let isDrawing = false;
  let lastDrawPt = null;
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const paintAtPointer = (event, isStart) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    const hits = raycaster.intersectObject(flatPaperMesh, false);
    if (!hits.length || !hits[0].uv) return;

    const px = hits[0].uv.x * texW;
    const py = (1 - hits[0].uv.y) * texH;

    paperCtx.strokeStyle = '#d92626';
    paperCtx.fillStyle = '#d92626';
    paperCtx.lineCap = 'round';
    paperCtx.lineJoin = 'round';
    paperCtx.lineWidth = 7;

    if (isStart || !lastDrawPt) {
      paperCtx.beginPath();
      paperCtx.arc(px, py, 3.5, 0, Math.PI * 2);
      paperCtx.fill();
    } else {
      paperCtx.beginPath();
      paperCtx.moveTo(lastDrawPt.x, lastDrawPt.y);
      paperCtx.lineTo(px, py);
      paperCtx.stroke();
    }
    lastDrawPt = { x: px, y: py };
    paperTexture.needsUpdate = true;
  };

  const onPointerDown = (e) => {
    if (!drawMode) return;
    isDrawing = true;
    lastDrawPt = null;
    paintAtPointer(e, true);
  };
  const onPointerMove = (e) => {
    if (!drawMode || !isDrawing) return;
    paintAtPointer(e, false);
  };
  const onPointerUp = () => {
    isDrawing = false;
    lastDrawPt = null;
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderTarget.setSize(
      Math.max(1, Math.floor(w * ratio)),
      Math.max(1, Math.floor(h * ratio))
    );
  };
  window.addEventListener('resize', onResize);

  renderer.setAnimationLoop(() => {
    controls.update();

    // Pass 1: captura a visao da carta plana (como se fosse o feed da camera)
    renderer.setRenderTarget(renderTarget);
    renderer.render(flatScene, camera);

    // Pass 2: renderiza o relevo 3D projetando o RenderTarget em espaco de tela
    renderer.setRenderTarget(null);
    renderer.render(reliefScene, camera);
  });

  if (onReady) onReady();

  return {
    material: reliefMesh.material,
    setDrawMode(enabled) {
      drawMode = Boolean(enabled);
      controls.enabled = !drawMode;
      renderer.domElement.style.cursor = drawMode ? 'crosshair' : 'grab';
    },
    clearDrawings() {
      renderBaseTopographicChart(paperCtx, texW, texH, heightMap);
      paperTexture.needsUpdate = true;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderTarget.dispose();
      paperTexture.dispose();
      deskGeo.dispose();
      deskMat.dispose();
      flatPaperGeo.dispose();
      flatPaperMat.dispose();
      reliefMesh.geometry.dispose();
      reliefMesh.material.dispose();
      renderer.dispose();
    },
  };
}
