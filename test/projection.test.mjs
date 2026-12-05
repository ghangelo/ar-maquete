import assert from 'node:assert/strict';
import {
  VERTEX_SHADER,
  FRAGMENT_SHADER,
  computeVideoUvTransform,
  computeHeightmapNormal,
} from '../src/projection.js';

function assertClose(actual, expected, eps = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label}: esperado ${expected}, obtido ${actual}`
  );
}

// 1. Aspectos identicos -> escala (1, 1) e offset (0, 0)
{
  const container = { left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 };
  const video = { left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 };
  const { scale, offset } = computeVideoUvTransform(container, video);
  assert.deepEqual(scale, [1, 1]);
  assert.deepEqual(offset, [0, 0]);
}

// 2. Celular em retrato (400x800) com video paisagem (1200x800) centralizado (crop horizontal)
{
  const container = { left: 0, top: 0, right: 400, bottom: 800, width: 400, height: 800 };
  const video = { left: -400, top: 0, right: 800, bottom: 800, width: 1200, height: 800 };
  const { scale, offset } = computeVideoUvTransform(container, video);
  assertClose(scale[0], 1 / 3, 1e-6, 'portrait sx');
  assertClose(scale[1], 1, 1e-6, 'portrait sy');
  assertClose(offset[0], 1 / 3, 1e-6, 'portrait ox');
  assertClose(offset[1], 0, 1e-6, 'portrait oy');
}

// 3. Tela em paisagem (1000x500) com video retrato (1000x1000) centralizado (crop vertical)
{
  const container = { left: 0, top: 0, right: 1000, bottom: 500, width: 1000, height: 500 };
  const video = { left: 0, top: -250, right: 1000, bottom: 750, width: 1000, height: 1000 };
  const { scale, offset } = computeVideoUvTransform(container, video);
  assertClose(scale[0], 1, 1e-6, 'landscape sx');
  assertClose(scale[1], 0.5, 1e-6, 'landscape sy');
  assertClose(offset[0], 0, 1e-6, 'landscape ox');
  assertClose(offset[1], 0.25, 1e-6, 'landscape oy');
}

// 4. Fallback seguro para retangulos nulos ou largura/altura zero
{
  assert.deepEqual(computeVideoUvTransform(null, { width: 100, height: 100 }), {
    scale: [1, 1],
    offset: [0, 0],
  });
  assert.deepEqual(
    computeVideoUvTransform(
      { left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 },
      { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }
    ),
    { scale: [1, 1], offset: [0, 0] }
  );
}

// 5. Normal em terreno plano -> (0, 0, 1)
{
  const n = computeHeightmapNormal({
    hL: 0.5,
    hR: 0.5,
    hD: 0.5,
    hU: 0.5,
    texelX: 1 / 512,
    texelY: 1 / 512,
    elevationScale: 0.18,
    aspectRatio: 1.4,
  });
  assert.deepEqual(n, [0, 0, 1]);
}

// 6. Normal com inclinacao em X -> componente X negativa e vetor unitario
{
  const n = computeHeightmapNormal({
    hL: 0.2,
    hR: 0.4,
    hD: 0.5,
    hU: 0.5,
    texelX: 0.1,
    texelY: 0.1,
    elevationScale: 1.0,
    aspectRatio: 1.0,
  });
  // dX = (0.4 - 0.2) * 1.0 / (2 * 0.1) = 1.0 -> normal = normalize(-1, 0, 1)
  assertClose(n[0], -Math.SQRT1_2, 1e-6, 'x-slope nx');
  assertClose(n[1], 0, 1e-6, 'x-slope ny');
  assertClose(n[2], Math.SQRT1_2, 1e-6, 'x-slope nz');
}

// 7. Normal com inclinacao em Y respeitando aspectRatio != 1.0
{
  const n = computeHeightmapNormal({
    hL: 0.5,
    hR: 0.5,
    hD: 0.2,
    hU: 0.4,
    texelX: 0.05,
    texelY: 0.05,
    elevationScale: 1.0,
    aspectRatio: 2.0,
  });
  // dY = (0.4 - 0.2) * 1.0 / (2 * 0.05 * 2.0) = 1.0 -> normal = normalize(0, -1, 1)
  assertClose(n[0], 0, 1e-6, 'y-slope nx');
  assertClose(n[1], -Math.SQRT1_2, 1e-6, 'y-slope ny');
  assertClose(n[2], Math.SQRT1_2, 1e-6, 'y-slope nz');
}

// 8. Verificacao dos uniforms declarados nos shaders GLSL
{
  const parseUniforms = (glsl) =>
    [...glsl.matchAll(/uniform\s+\w+\s+(\w+)\s*;/g)].map((m) => m[1]);

  const vertUniforms = parseUniforms(VERTEX_SHADER);
  const fragUniforms = parseUniforms(FRAGMENT_SHADER);

  assert.deepEqual(vertUniforms, ['uHeightMap', 'uElevationScale']);
  assert.deepEqual(fragUniforms, [
    'uCameraTex',
    'uHeightMap',
    'uHeightMapSize',
    'uElevationScale',
    'uAspectRatio',
    'uVideoUvScale',
    'uVideoUvOffset',
    'uLightDir',
    'uShadeStrength',
  ]);
  assert.ok(
    VERTEX_SHADER.includes('vBaseClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);'),
    'Vertex shader deve projetar vBaseClipPos antes do deslocamento Z'
  );
}

console.log('Todos os testes de projecao e normais passaram!');
