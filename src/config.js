/**
 * Configuracao da carta topografica e parametros do relevo 3D.
 */
export const MAP_CONFIG = {
  /** Versao exibida na tela para conferir se o GitHub Pages ja publicou. Atualize a cada push. */
  appVersion: '2026-12-08 20:43',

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
   * Layout_A4_Maringa_AR: mapa em x=82.383mm, w=200.6931mm (centro 182.7296mm vs 148.5mm).
   */
  mapWidthFraction: 200.6931 / 297,
  mapOffset: [(82.383 + 200.6931 / 2 - 148.5) / 297, 0],

  /** Subdivisao da malha (150x150 = 45k triangulos); o heightmap tem ~800 px, 100 perdia detalhe. */
  meshSegments: 150,

  /** Exagero vertical inicial em unidades relativas a largura da carta (1.0 = largura). */
  elevationScale: 0.28,

  /** Intensidade inicial do sombreamento direcional (hillshade). */
  shadeStrength: 1.0,

  /**
   * Base solida: paredes laterais do terreno ate -baseDepth (unidades da largura da carta;
   * 0 desliga). baseColor em RGB 0..1. Como o terreno minimo fica em z=0, a base afunda
   * baseDepth abaixo da folha.
   */
  baseDepth: 0.04,
  baseColor: [0.72, 0.66, 0.55],

  /** Direcao solar cartografica (noroeste) no espaco local da carta. */
  lightDir: [-0.55, 0.55, 0.63],

  /**
   * Resolucao da camera. 640x480 e o que o MindAR espera: em simulacao, resolucao maior nao
   * melhorou o rastreio e custa mais por quadro. O que importa e o foco (25-40 cm da folha).
   */
  cameraIdealResolution: {
    width: 640,
    height: 480,
  },

  /**
   * Filtro e tolerancias do MindAR. filterMinCF/filterBeta sao os padroes da biblioteca.
   * missTolerance: quadros que o modelo fica parado depois de perder a carta (padrao 5);
   * 50 dava a impressao de modelo travado.
   */
  mindarFilter: {
    filterMinCF: 0.001,
    filterBeta: 1000,
    warmupTolerance: 3,
    missTolerance: 12,
  },
};
