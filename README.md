# MaqueteVR — Carta Topográfica em Relevo 3D via WebAR

Aplicação WebAR (sem necessidade de instalar aplicativo) que transforma uma carta topográfica física impressa (padrão IBGE / Exército Brasileiro) em um modelo de relevo 3D interativo diretamente no navegador do celular usando **MindAR** e **Three.js**.

## Arquitetura Técnica

1. **Rastreamento de Imagem (`MindARThree`)**: Reconhece a carta física a partir de um arquivo pré-compilado (`assets/carta.mind`) e ancora a malha 3D alinhada às proporções físicas do papel.
2. **Deslocamento de Vértices (DEM)**: A malha (`PlaneGeometry` 160×160) lê um heightmap em tons de cinza (`assets/heightmap.png`) no vertex shader e desloca os vértices ao longo do eixo `+Z` da carta.
3. **Projeção Dinâmica da Câmera (Screen-Space UV Projection)**: O vertex shader calcula `vBaseClipPos` com a posição **plana** da folha *antes* do deslocamento de altura. No fragment shader, essa coordenada é convertida em UVs de tela (compensando o recorte *cover* do vídeo no celular) para amostrar `THREE.VideoTexture` ao vivo. Qualquer anotação de caneta, marcação ou objeto sobre o mapa físico aparece projetado em tempo real sobre o relevo 3D.
4. **Iluminação Cartográfica (Hillshade)**: O fragment shader calcula a normal de superfície por diferenças finitas no heightmap (respeitando a razão de aspecto do papel) e aplica um sombreamento direcional normalizado que preserva os detalhes impressos sem escurecer áreas planas.
5. **Modo Preview 3D (`?preview=1`)**: Permite testar imediatamente os shaders, o relevo e o desenho com caneta diretamente no navegador sem precisar de câmera ou arquivo `.mind`.

## Estrutura do Projeto

- `index.html` / `styles.css` — Interface móvel em tela cheia (`100dvh`), importmap (`three@0.160.0` + `mind-ar@1.2.5`), tela de carregamento e HUD com controles de **Relevo** e **Sombra**.
- `src/config.js` — Parâmetros da carta (`mindTargetSrc`, `heightmapSrc`, `paperAspectRatio`, `meshSegments`, `elevationScale`, `shadeStrength`, `lightDir`).
- `src/projection.js` — Shaders GLSL (`VERTEX_SHADER`, `FRAGMENT_SHADER`) e helpers matemáticos puros (`computeVideoUvTransform`, `computeHeightmapNormal`).
- `src/relief.js` — Criação do `ShaderMaterial` e da malha 3D alinhada ao papel.
- `src/preview.js` — Modo Preview 3D interativo com carta sintética e caneta virtual.
- `src/main.js` — Inicialização WebAR/Preview e sincronização de UVs da câmera.
- `assets/heightmap.png` — DEM de demonstração 512×512 em tons de cinza (8-bit).
- `test/projection.test.mjs` — Testes unitários da projeção de vídeo e do cálculo de normais.

## Preparando seus Dados Reais (IBGE / TOPODATA / SRTM)

### 1. Gerar o Heightmap (`assets/heightmap.png`)

Recorte o MDE (GeoTIFF do TOPODATA/SRTM) exatamente nos limites geográficos da sua carta e converta para PNG em tons de cinza normalizado (0–255) com **GDAL**:

```bash
gdalwarp -te <xmin> <ymin> <xmax> <ymax> -t_srs EPSG:4674 -ts 1024 0 -r bilinear dem_original.tif dem_recortado.tif
gdal_translate -of PNG -ot Byte -scale dem_recortado.tif assets/heightmap.png
```

> **Dica**: Se a razão `altura / largura` do papel impresso for diferente da imagem do heightmap, defina `paperAspectRatio` em `src/config.js` (ex.: `1.414` para folha A4/A3 em retrato).

### 2. Compilar a Carta Física (`assets/carta.mind`)

1. Exporte a imagem da carta impressa (JPG/PNG com boa nitidez, sem excesso de bordas brancas).
2. Acesse o **MindAR Image Target Compiler** (`https://hiukim.github.io/mind-ar-js-doc/tools/compile/`).
3. Faça o upload da imagem da carta, clique em **Start** e baixe o arquivo gerado.
4. Salve o arquivo como `assets/carta.mind`.

## Executando Localmente (HTTPS para Celular)

Navegadores móveis (Chrome Android / Safari iOS) exigem **HTTPS** para liberar acesso à câmera (`getUserMedia`).

```bash
# Opcao 1: Preview rapido em localhost (HTTP funciona no desktop)
npx serve .
# Abra http://localhost:3000/?preview=1

# Opcao 2: Servidor HTTPS na rede local para testar no celular (ex.: Caddy ou Vite/mkcert)
npx local-web-server --https --directory .
```

## Executando os Testes

```bash
npm test
```
