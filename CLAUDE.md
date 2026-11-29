# Rádio Fourier na Fiat Toro (projeto)

Projeto acadêmico (Transformada de Fourier), não é site de cliente. Vite + React 19 + TypeScript estrito + Tailwind v4 + three.js 0.182 / R3F 9 / drei 10 + zustand. Sem backend.

- A matemática fica em `src/dsp/` e é uma porta exata de `prototipo/sinal.js` e `prototipo/programacao.js`. Não mudar parâmetros nem a ordem das operações: `tests/dsp-equivalencia.test.ts` compara com o original (diferença zero). Rodar `npm test` depois de mexer.
- `prototipo/` fica intacto: é a referência dos testes.
- O preparo das estações roda em `src/worker/prepare.worker.ts` (~5 s), com progresso no store.
- Cabine: a foto da equipe em camadas de profundidade (`src/components/three/layout.ts`, `masks.ts`). Coordenadas medidas em pixels da foto (1536 × 1024). Não reintroduzir a camada do volante: ela cria um volante fantasma quando a câmera se aproxima.
- A central é HTML preso à tela 3D com `Html transform` do drei (680 × 930 px de CSS). Sem `StrictMode` (quebra o `Html` no React 19). O `role="img"` vai no `<canvas>`, nunca no contêiner, para a central continuar acessível.
- A cena para de renderizar com o laboratório aberto (`frameloop="never"`).
- Laboratório: `src/lab/frame.ts` (`computeLabFrame`) escolhe os sinais de cada painel; o 2D (`plotSignal`) e o 3D (`src/lab3d/`) só desenham. As contas do cursor ficam em `probeReading` (testadas em `tests/leitura-cursor.test.ts`). O 3D lê o quadro publicado (`latestFrame`) a cada quadro de animação; nada de dado inventado nos decks.
- Texto 3D com `Text` do drei usando os WOFF locais do Fontsource (sem CDN). Evitar caracteres fora do subconjunto latino nos textos 3D (o troika buscaria fonte na rede).
- Transições do laboratório: `src/lab3d/morphs.ts` monta origem e destino das partículas com `computeLabFrame` das duas etapas no mesmo instante (dados reais); só o trajeto é ilustrativo. A troca de etapa é detectada na renderização do `LabStage` (estado derivado) para os decks novos nascerem esperando. Modos: `labMode` (cinema, apresentacao, tecnico); com movimento reduzido não há túnel nem partículas.
- Túnel de entrada: `TunnelTransition.tsx`, geometria instanciada; a cabine para de renderizar enquanto ele está na tela (`tunnel` no store). Os chunks do túnel, do palco e das fórmulas são pré-carregados quando a central abre.
- Fórmulas: KaTeX com `\htmlClass` (só esse comando liberado em `trust`) para revelar termos em sequência. No Comparar, H_AM/H_FM só aparecem depois de Revelar.
- Ferramentas do palco (store: `frontal`, `ruler`, `systemView`, `bloom`): vista frontal muda a lente da câmera para 8°; a régua Δf (`DeltaRuler.tsx`) é uma lupa abaixo do deck com ampliação escrita; `SystemView.tsx` é conceitual; `Bloom.tsx` mede o fps e se desliga abaixo de 42. Texto 3D sem caracteres fora do latim (nada de Δ ou →).
- `WavesScene.tsx`: cena das ondas até a picape estilizada (sem marca); a cabine pausa enquanto ela está aberta.
- Testes de interface: `e2e/` (Playwright, `channel: 'chrome'`, sem baixar navegadores). Há dois botões "Rádio" na central (barra e tela inicial): nos testes use `.first()`.
- `Ripple.tsx` (gota e ondulação) começa só quando o deck está visível. Comparar lado a lado: `compareLayout` no store, só a partir de 1100 px.
- Gravações: o Playwright só grava vídeo com o ffmpeg dele (download); por isso `scripts/gravar-videos.mjs` captura quadros e monta WebP. O túnel só aparece nas capturas com o Chrome em janela (HEADED=1).
- Renderizadores criados por `quietRenderer` (sem checagem síncrona de shaders).
- Sem desfoque no `::backdrop` do laboratório: com o palco 3D animando, custava ~10 fps em GPU integrada.
- Cores das estações: AM `#1eaece`, FM `#d78912` (validadas com o validador de paleta da skill dataviz no fundo escuro). Tokens em `src/index.css`; os canvas (dial e gráficos) repetem os mesmos hex.
- Fotos reais da Toro enviadas pelo Carlos: só referência visual, sem licença para embutir.
- Pendências e histórico: `PROGRESSO.md`.
