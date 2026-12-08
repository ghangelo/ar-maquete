/**
 * Shaders GLSL e funcoes matematicas puras para projecao em espaco de tela
 * e calculo de normais a partir do heightmap (sem dependencias externas).
 */

export const VERTEX_SHADER = /* glsl */ `
uniform sampler2D uHeightMap;
uniform float uElevationScale;

varying vec2 vUv;
varying vec4 vBaseClipPos;

void main() {
  vUv = uv;

  // Projeta a posicao plana da folha ANTES do deslocamento de altura.
  // Assim, pixels da camera (desenhos, anotacoes, objetos) permanecem ancorados
  // ao terreno 3D correspondente em tempo real.
  vBaseClipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);

  float h = texture2D(uHeightMap, uv).r;
  vec3 displaced = position + vec3(0.0, 0.0, h * uElevationScale);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

export const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uCameraTex;
uniform sampler2D uHeightMap;
uniform vec2 uHeightMapSize;
uniform float uElevationScale;
uniform float uAspectRatio;
uniform vec2 uVideoUvScale;
uniform vec2 uVideoUvOffset;
uniform vec3 uLightDir;
uniform float uShadeStrength;

varying vec2 vUv;
varying vec4 vBaseClipPos;

void main() {
  vec2 ndc = vBaseClipPos.xy / vBaseClipPos.w;
  vec2 screenUv = ndc * 0.5 + 0.5;
  vec2 videoUv = clamp(screenUv * uVideoUvScale + uVideoUvOffset, 0.001, 0.999);

  vec4 camColor = texture2D(uCameraTex, videoUv);

  // Passo de 2 texels: o heightmap e 8-bit, e com 1 texel a diferenca vira degraus no hillshade.
  vec2 texel = 2.0 / max(uHeightMapSize, vec2(1.0));
  float hL = texture2D(uHeightMap, vUv - vec2(texel.x, 0.0)).r;
  float hR = texture2D(uHeightMap, vUv + vec2(texel.x, 0.0)).r;
  float hD = texture2D(uHeightMap, vUv - vec2(0.0, texel.y)).r;
  float hU = texture2D(uHeightMap, vUv + vec2(0.0, texel.y)).r;

  float dX = (hR - hL) * uElevationScale / (2.0 * texel.x);
  float dY = (hU - hD) * uElevationScale / (2.0 * texel.y * max(uAspectRatio, 0.001));
  vec3 normal = normalize(vec3(-dX, -dY, 1.0));

  vec3 light = normalize(uLightDir);
  float ndl = max(dot(normal, light), 0.0);
  float flatNdl = max(light.z, 0.001);
  float shade = clamp(1.0 + (ndl - flatNdl) * uShadeStrength, 0.38, 1.30);

  gl_FragColor = vec4(camColor.rgb * shade, 1.0);
}
`;

/**
 * Converte UVs de tela do container WebGL (origem inferior esquerda, 0..1)
 * para UVs da VideoTexture nao recortada, compensando o crop CSS cover do MindAR.
 *
 * @param {{ left: number, top: number, right: number, bottom: number, width: number, height: number } | null} containerRect
 * @param {{ left: number, top: number, right: number, bottom: number, width: number, height: number } | null} videoRect
 * @returns {{ scale: [number, number], offset: [number, number] }}
 */
export function computeVideoUvTransform(containerRect, videoRect) {
  if (
    !containerRect ||
    !videoRect ||
    videoRect.width <= 0 ||
    videoRect.height <= 0 ||
    containerRect.width <= 0 ||
    containerRect.height <= 0
  ) {
    return { scale: [1, 1], offset: [0, 0] };
  }

  const sx = containerRect.width / videoRect.width;
  const sy = containerRect.height / videoRect.height;
  const ox = (containerRect.left - videoRect.left) / videoRect.width;
  const oy = (videoRect.bottom - containerRect.bottom) / videoRect.height;

  return {
    scale: [sx, sy],
    offset: [ox, oy],
  };
}

/**
 * Calcula o vetor normal unitario a partir de diferencas finitas centrais no heightmap,
 * reproduzindo exatamente o calculo do fragment shader.
 *
 * @param {{ hL: number, hR: number, hD: number, hU: number, texelX: number, texelY: number, elevationScale: number, aspectRatio: number }} params
 * @returns {[number, number, number]}
 */
export function computeHeightmapNormal({
  hL,
  hR,
  hD,
  hU,
  texelX,
  texelY,
  elevationScale,
  aspectRatio,
}) {
  const safeAspect = Math.max(aspectRatio, 0.001);
  const dX = ((hR - hL) * elevationScale) / (2 * texelX);
  const dY = ((hU - hD) * elevationScale) / (2 * texelY * safeAspect);

  const nx = -dX;
  const ny = -dY;
  const nz = 1.0;
  const len = Math.hypot(nx, ny, nz);

  return [nx / len || 0, ny / len || 0, nz / len || 0];
}
