import * as THREE from 'three';
import {
  VERTEX_SHADER,
  FRAGMENT_SHADER,
  computeVideoUvTransform,
  computeHeightmapNormal,
} from './projection.js';

export {
  VERTEX_SHADER,
  FRAGMENT_SHADER,
  computeVideoUvTransform,
  computeHeightmapNormal,
};

/**
 * Configura parametros ideais de amostragem para heightmaps DEM e texturas de camera.
 */
export function configureHeightmapTexture(heightMap) {
  heightMap.minFilter = THREE.LinearFilter;
  heightMap.magFilter = THREE.LinearFilter;
  heightMap.wrapS = THREE.ClampToEdgeWrapping;
  heightMap.wrapT = THREE.ClampToEdgeWrapping;
  heightMap.generateMipmaps = false;
  heightMap.needsUpdate = true;
}

/**
 * Cria o ShaderMaterial com deslocamento de vertices + projecao de camera em tempo real + hillshade.
 */
export function createReliefMaterial({
  cameraTexture,
  heightMap,
  heightMapSize,
  aspectRatio,
  elevationScale,
  shadeStrength,
  lightDir,
}) {
  configureHeightmapTexture(heightMap);

  if (cameraTexture) {
    cameraTexture.minFilter = THREE.LinearFilter;
    cameraTexture.magFilter = THREE.LinearFilter;
    cameraTexture.generateMipmaps = false;
    cameraTexture.colorSpace = THREE.NoColorSpace;
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uCameraTex: { value: cameraTexture },
      uHeightMap: { value: heightMap },
      uHeightMapSize: {
        value: new THREE.Vector2(heightMapSize[0], heightMapSize[1]),
      },
      uElevationScale: { value: elevationScale },
      uAspectRatio: { value: aspectRatio },
      uVideoUvScale: { value: new THREE.Vector2(1, 1) },
      uVideoUvOffset: { value: new THREE.Vector2(0, 0) },
      uLightDir: { value: new THREE.Vector3(...lightDir).normalize() },
      uShadeStrength: { value: shadeStrength },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: true,
  });
}

/**
 * Cria a malha 3D alinhada as proporcoes fisicas da carta (largura = 1.0, altura = aspectRatio).
 */
export function createReliefMesh({
  cameraTexture,
  heightMap,
  heightMapSize,
  aspectRatio,
  segments,
  elevationScale,
  shadeStrength,
  lightDir,
}) {
  const geometry = new THREE.PlaneGeometry(1, aspectRatio, segments, segments);
  const material = createReliefMaterial({
    cameraTexture,
    heightMap,
    heightMapSize,
    aspectRatio,
    elevationScale,
    shadeStrength,
    lightDir,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'topographic-relief';
  mesh.frustumCulled = false;
  return mesh;
}
