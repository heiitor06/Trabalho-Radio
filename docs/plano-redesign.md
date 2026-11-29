# Plano do redesign imersivo (F4)

Direção aprovada: **"O dial é o espectro"**: a escala de sintonia do rádio é o eixo de frequência da FFT; trocar de estação é mover a janela do filtro sobre o espectro real da mistura.

## Stack

Vite 8 + React 19 + TypeScript estrito + Tailwind v4 + three 0.182 (fixado) + @react-three/fiber 9 + drei 10 + zustand 5. Testes com Vitest, lint com oxlint. Mesmas versões já validadas no Smart Lighting Lab 3D. Fontes servidas localmente pelo Fontsource: Barlow, Barlow Condensed e Azeret Mono. Sem backend, sem rastreamento.

## Estrutura

```
index.html                 app novo (Vite) na raiz
public/assets/             fotos, capas, WAV e mapa (copiados de prototipo/assets)
src/
  dsp/        fft.ts, radio.ts (transmit, selectBand, demodulate, lowpass),
              analysis.ts (analyze, peakHz), music.ts (partituras), prepare.ts
              → porte linha a linha do protótipo, sem React
  worker/     prepare.worker.ts (preparação fora da tela, com progresso por bloco)
  audio/      player.ts (AudioContext, buffers recuperados, posição, volume)
  store/      estado da experiência: modo da câmera (cockpit, central, laboratório),
              app da central, estação, reprodução, preparo, etapa do laboratório,
              comparação, cursor
  components/
    three/    CockpitScene (foto em camadas + parallax), CentralDisplay (tela 3D com a
              interface HTML acoplada), ConsoleKnobs (botões giratórios), CameraRig
    hmi/      Dock, Home, RadioPlayer, TuningDial, Gps, Music, Mail
    lab/      LabShell, StageNav, LiveReadings, SignalPlot (Canvas 2D), Calculation, Compare
  lib/        formatação pt-BR, tokens de cor
tests/        equivalência do DSP, separação das estações, preparo, estado
prototipo/    mantido intacto até o fim: referência dos testes de equivalência
```

## Como cada parte vai funcionar

- **Matemática:** porte para TypeScript sem mudar nenhuma conta. Os testes carregam `prototipo/sinal.js` e `prototipo/musicas.js` (ambos exportam no Node) e comparam com o porte nas mesmas entradas: `transmit`, `selectBand`, `demodulate` (AM e FM), `lowpass`, `analyze`, `peakHz` e a preparação completa. Tolerância: diferença máxima de 1e-9 relativa (mesmas operações em ponto flutuante de 64 bits; os Float32 de saída devem bater bit a bit).
- **Preparo:** o Worker começa ao abrir a página, enquanto o cockpit aparece, e manda o progresso a cada bloco (1 de 8 … 8 de 8). Medido no Node, o cálculo leva 5,2 s; no navegador a versão atual leva ~36 s. A diferença (decodificação dos WAV, Worker ou ambiente de teste) será investigada com `systematic-debugging` antes de qualquer otimização.
- **Cockpit:** a foto da equipe (1536×1024) em 3 planos com máscaras desenhadas em SVG (oficina pelo para-brisa, painel, volante), em profundidades diferentes, com parallax limitado. O fundo de cada plano é preenchido para não abrir buracos no movimento.
- **Central:** moldura 3D (cantos arredondados, vidro com reflexo discreto, luz emitida) posicionada sobre a tela da foto. A interface React fica presa à tela pelo `Html transform` do drei: acompanha a câmera, mantém o texto nítido e os cliques alinhados.
- **Câmera:** modos cockpit → central → laboratório e volta, com interpolação suave e interrompível. Com movimento reduzido, a troca é imediata e o parallax desliga.
- **Dial:** Canvas 2D com o espectro real da mistura no instante tocado (FFT de 2.048 amostras, Hann, −72 a 0 dBFS), escala de 4 a 20 kHz e ponteiro arrastável. Também há o botão giratório do console e as setas do teclado. Entre as estações, o contorno da janela segue o ponteiro tracejado, o áudio silencia e aparece "entre estações"; ao soltar, encaixa na estação mais próxima e aplica a máscara real. Nada de som ou espectro inventado.
- **Botões físicos:** dois giratórios no console, sintonia e volume, ambos ligados a funções reais. O resto da cabine é foto e não parece clicável.
- **Laboratório:** o dial se abre em tela cheia e vira o eixo do analisador. As 4 etapas, a comparação AM × FM, o cursor, as leituras e o "Cálculo desta etapa" são portados de `graficos.js`, com o mesmo texto e as mesmas contas, e desenho refinado. Na etapa Áudio, a escala vertical se ajusta à amplitude, com o valor máximo no rótulo.
- **Apps secundários:** GPS (mapa do Brasil), Música e E-mail, no mesmo visual.
- **Sem WebGL:** a central e o laboratório funcionam em 2D, com aviso.

## Ordem de construção (um commit por marco)

1. Base: Vite + TS + Tailwind + tokens + fontes; build e lint passando.
2. Matemática portada + testes de equivalência (escritos antes do porte).
3. Worker com progresso + player de áudio + estado; investigação da demora do preparo.
4. Laboratório portado, com paridade de valores com o original.
5. Central: dock, apps, player e dial com sintonia por arraste e encaixe.
6. Cockpit 3D: foto em camadas, central 3D, câmera, botões giratórios.
7. Movimento e retorno físico: compressão dos botões, transições, movimento reduzido.
8. Qualidade: critique, audit e polish do Impeccable, web-design-guidelines, capturas em 1366, 1920 e 768 px, desempenho.
9. Entrega: README, roteiro do grupo, correção da proposta, PROGRESSO, pull request para o Satoow e GitHub Pages no fork.

## Metas

- ≥ 45 quadros por segundo em notebook com GPU integrada (build de produção, aba em primeiro plano).
- Preparo com progresso visível do primeiro ao último bloco.
- Console sem erros; sem rolagem horizontal em 768, 1366 e 1920 px.

## Riscos

- O recorte da foto em camadas pode mostrar emendas no parallax: amplitude do movimento limitada e bordas com transição suave.
- `Html transform` com muita animação pode pesar: medir e, se preciso, trocar por textura dinâmica.
- Dial horizontal numa tela vertical: ocupa a largura toda da central, só com os números principais.
