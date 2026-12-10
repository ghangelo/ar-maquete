/**
 * Configuracao da carta topografica e parametros do relevo 3D.
 */
export const MAP_CONFIG = {
  /** Versao exibida na tela para conferir se o GitHub Pages ja publicou. Atualize a cada push. */
  appVersion: '2026-12-10 09:49',

  /** Arquivo .mind pre-compilado com a imagem da carta impressa. */
  mindTargetSrc: './assets/carta.mind',

  /** Heightmap em tons de cinza (8-bit/16-bit PNG) recortado nas coordenadas da carta. */
  heightmapSrc: './assets/heightmap.png',

  /**
   * Proporcao fisica (altura / largura) do papel impresso.
   * Aqui: altura / largura da moldura do mapa no layout (194,63 / 200,69 mm); o heightmap
   * (800x760, 0,95) cobre a mesma area e e esticado ate essa proporcao. null = usar a do heightmap.
   */
  paperAspectRatio: 194.63 / 200.6931,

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
  elevationScale: 0.2,

  /** Intensidade inicial do sombreamento direcional (hillshade). */
  shadeStrength: 1.0,

  /**
   * Base solida: paredes laterais do terreno ate -baseDepth (unidades da largura da carta;
   * 0 desliga). baseColor em RGB 0..1. Como o terreno minimo fica em z=0, a base afunda
   * baseDepth abaixo da folha.
   */
  baseDepth: 0.025,
  baseColor: [0.8, 0.74, 0.62],

  /** Direcao solar cartografica (noroeste) no espaco local da carta. */
  lightDir: [-0.55, 0.55, 0.63],

  /**
   * Resolucao da camera. 1280x720 deixa o relevo (que usa o video como textura) mais nitido.
   * Em simulacao nao melhorou o rastreio e custa mais por quadro: se travar, volte a 640x480.
   */
  cameraIdealResolution: {
    width: 1280,
    height: 720,
  },

  /**
   * Filtro e tolerancias do MindAR. filterMinCF/filterBeta acima dos padroes (0.001/1000) para reduzir o atraso do modelo em movimento;
   * se o modelo tremer parado, baixe filterMinCF.
   * missTolerance: quadros que o modelo fica parado depois de perder a carta (padrao 5);
   * 50 dava a impressao de modelo travado.
   */
  mindarFilter: {
    filterMinCF: 0.005,
    filterBeta: 3000,
    warmupTolerance: 3,
    missTolerance: 12,
  },
};
