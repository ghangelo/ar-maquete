/**
 * Configuracao da carta topografica e parametros do relevo 3D.
 */
export const MAP_CONFIG = {
  /** Arquivo .mind pre-compilado com a imagem da carta impressa. */
  mindTargetSrc: './assets/carta.mind',

  /** Heightmap em tons de cinza (8-bit/16-bit PNG) recortado nas coordenadas da carta. */
  heightmapSrc: './assets/heightmap.png',

  /**
   * Proporcao fisica (altura / largura) do papel impresso.
   * null = detectar automaticamente a partir das dimensoes do heightmap.
   */
  paperAspectRatio: null,

  /**
   * Fracao da largura do target ocupada pela area interna do mapa e deslocamento
   * (x, y) do centro do mapa em relacao ao centro da folha A4 (unidades da largura do target).
   * Layout_A4_Maringa_AR: mapa em x=78.2569mm, w=210.743mm (centro 183.6284mm vs 148.5mm).
   */
  mapWidthFraction: 210.743 / 297,
  mapOffset: [(78.2569 + 210.743 / 2 - 148.5) / 297, 0],

  /** Subdivisao da malha (100x100 = 20k triangulos, mantem FPS alto para o tracking optico). */
  meshSegments: 100,

  /** Exagero vertical inicial em unidades relativas a largura da carta (1.0 = largura). */
  elevationScale: 0.28,

  /** Intensidade inicial do sombreamento direcional (hillshade). */
  shadeStrength: 1.0,

  /** Direcao solar cartografica (noroeste) no espaco local da carta. */
  lightDir: [-0.55, 0.55, 0.63],

  /** Resolucao equilibrada para manter nitidez acima de 480p sem derrubar o FPS do tracking. */
  cameraIdealResolution: {
    width: 960,
    height: 540,
  },

  /** Filtro e tolerancias do MindAR para trava rapida e menos perda ao movimentar o celular. */
  mindarFilter: {
    filterMinCF: 0.001,
    filterBeta: 1000,
    warmupTolerance: 1,
    missTolerance: 25,
  },
};
