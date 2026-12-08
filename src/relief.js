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

const WALL_VERTEX_SHADER = /* glsl */ `
uniform sampler2D uHeightMap;
uniform float uElevationScale;
uniform float uBaseDepth;
uniform vec3 uLightDir;
attribute float aBottom;
varying float vShade;

void main() {
  float top = texture2D(uHeightMap, uv).r * uElevationScale;
  float z = mix(top, -uBaseDepth, aBottom);
  vShade = 0.55 + 0.45 * max(dot(normalize(normal), normalize(uLightDir)), 0.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, z, 1.0);
}
`;

const WALL_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uBaseColor;
varying float vShade;

void main() {
  gl_FragColor = vec4(uBaseColor * vShade, 1.0);
}
`;

/**
 * Paredes laterais do bloco: do topo do terreno (heightmap) ate -baseDepth.
 * Compartilha os uniforms do relevo, entao o slider de exagero vertical tambem as move.
 */
function createBaseWalls({ aspectRatio, segments, reliefUniforms, baseDepth, baseColor }) {
  const w = 0.5;
  const h = aspectRatio / 2;
  const edges = [
    [[-w, -h], [w, -h], [0, -1]],
    [[w, -h], [w, h], [1, 0]],
    [[w, h], [-w, h], [0, 1]],
    [[-w, h], [-w, -h], [-1, 0]],
  ];
  const position = [];
  const uv = [];
  const normal = [];
  const bottom = [];
  const index = [];

  for (const [[x0, y0], [x1, y1], [nx, ny]] of edges) {
    const first = position.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      for (const b of [0, 1]) {
        position.push(x, y, 0);
        uv.push(x + w, (y + h) / aspectRatio);
        normal.push(nx, ny, 0);
        bottom.push(b);
      }
    }
    for (let i = 0; i < segments; i++) {
      const a = first + 2 * i;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('aBottom', new THREE.Float32BufferAttribute(bottom, 1));
  geometry.setIndex(index);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uHeightMap: reliefUniforms.uHeightMap,
      uElevationScale: reliefUniforms.uElevationScale,
      uLightDir: reliefUniforms.uLightDir,
      uBaseDepth: { value: baseDepth },
      uBaseColor: { value: new THREE.Color(...baseColor) },
    },
    vertexShader: WALL_VERTEX_SHADER,
    fragmentShader: WALL_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
  });

  const walls = new THREE.Mesh(geometry, material);
  walls.name = 'topographic-base';
  walls.frustumCulled = false;
  return walls;
}

/**
 * Cria a malha 3D alinhada as proporcoes fisicas da carta (largura = 1.0, altura = aspectRatio).
 * Com baseDepth > 0, fecha as laterais ate -baseDepth, formando um bloco de maquete.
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
  baseDepth = 0,
  baseColor = [0.72, 0.66, 0.55],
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
  if (baseDepth > 0) {
    mesh.add(
      createBaseWalls({
        aspectRatio,
        segments,
        reliefUniforms: material.uniforms,
        baseDepth,
        baseColor,
      })
    );
  }
  return mesh;
}
