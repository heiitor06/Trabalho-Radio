# Rádio Fourier na Fiat Toro (projeto)

Projeto acadêmico (Transformada de Fourier), não é site de cliente. Vite + React 19 + TypeScript estrito + Tailwind v4 + three.js 0.182 / R3F 9 / drei 10 + zustand. Sem backend.

- A matemática fica em `src/dsp/` e é uma porta exata de `prototipo/sinal.js` e `prototipo/programacao.js`. Não mudar parâmetros nem a ordem das operações: `tests/dsp-equivalencia.test.ts` compara com o original (diferença zero). Rodar `npm test` depois de mexer.
- `prototipo/` fica intacto: é a referência dos testes.
- O preparo das estações roda em `src/worker/prepare.worker.ts` (~5 s), com progresso no store.
- Cabine: a foto da equipe em camadas de profundidade (`src/components/three/layout.ts`, `masks.ts`). Coordenadas medidas em pixels da foto (1536 × 1024). Não reintroduzir a camada do volante: ela cria um volante fantasma quando a câmera se aproxima.
- A central é HTML preso à tela 3D com `Html transform` do drei (680 × 930 px de CSS). Sem `StrictMode` (quebra o `Html` no React 19). O `role="img"` vai no `<canvas>`, nunca no contêiner, para a central continuar acessível.
- A cena para de renderizar com o laboratório aberto (`frameloop="never"`).
- Cores das estações: AM `#1eaece`, FM `#d78912` (validadas com o validador de paleta da skill dataviz no fundo escuro). Tokens em `src/index.css`; os canvas (dial e gráficos) repetem os mesmos hex.
- Fotos reais da Toro enviadas pelo Carlos: só referência visual, sem licença para embutir.
- Pendências e histórico: `PROGRESSO.md`.
