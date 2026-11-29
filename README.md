# Rádio Fourier na Fiat Toro

Simulador de duas estações de rádio para demonstrar modulação, seleção por frequência e recuperação de áudio. A Rádio UEMA (AM) transmite *Ode à Alegria* em 8 kHz e a Rádio Horizonte (FM) transmite *Frei Jacques* em 16 kHz. Tudo acontece na cabine de uma Fiat Toro: o rádio é a central multimídia, e o dial de sintonia é o próprio espectro da FFT.

## Executar

Precisa do Node.js 20 ou mais novo.

```sh
npm install
npm run dev
```

Abra o endereço que o terminal mostrar (normalmente `http://localhost:5173/`).

Para testar a versão final, como ela vai ao ar:

```sh
npm run build
npm run preview
```

Outros comandos: `npm test` (testes da matemática), `npm run typecheck` e `npm run lint`.

## Demonstrar

1. Na cabine, mova o mouse para olhar em volta e clique em **Abrir central multimídia** (ou na própria tela do carro).
2. Abra **Rádio** e escolha **FM · 16 kHz** ou **AM · 8 kHz**. Aperte o botão redondo para ouvir.
3. O dial abaixo da música é o espectro real da mistura, de 4 a 20 kHz. A janela colorida é a faixa que o receptor deixa passar. Arraste o ponteiro: entre as estações o som some, e ao soltar ele trava na estação mais próxima. O botão físico **SINT**, no console, faz o mesmo; **VOL** controla o volume.
4. Abra **Visualizar Fourier ↗**. O laboratório tem quatro etapas (**Mistura**, **FFT**, **Filtro**, **Áudio**), o cursor de leitura e o **Cálculo desta etapa**. Os gráficos aparecem como painéis 3D: barras do espectro, blocos translúcidos das faixas AM (5–11 kHz) e FM (12–20 kHz), com a faixa preservada acesa, e um feixe de luz no cursor. Toque ou arraste sobre um painel para ler valores. **Vista plana** volta aos gráficos 2D, para leitura fina (no celular o laboratório já abre assim).
5. **Comparar AM e FM neste instante** pausa o áudio e empilha Entrada, Saída AM e Saída FM, com o mesmo cursor atravessando os três painéis.
6. Na cabine, o botão **Ondas** mostra as duas transmissões descendo até a central: a estação sintonizada chega acesa e a outra é barrada no filtro (ilustração didática, fora de escala).

O [roteiro do grupo](docs/Roteiro_para_o_grupo.md) sugere falas e uma demonstração de quatro minutos. A [proposta inicial](docs/Projeto_Radio_Virtual_Fourier.md) descreve o modelo matemático.

## Organização

- `src/dsp/`: processamento de sinais (FFT, modulação, máscaras, demodulação). É uma porta exata de `prototipo/sinal.js` e `prototipo/programacao.js`.
- `src/worker/`: preparo das estações fora da tela principal, com progresso.
- `src/audio/`: reprodução (Web Audio) e sintonia.
- `src/components/three/`: a cabine em 3D (foto em camadas, tela, botões físicos, câmera).
- `src/components/hmi/`: o sistema da central multimídia e o dial-espectro.
- `src/components/lab/` e `src/lab/`: o laboratório de Fourier, os gráficos planos e `frame.ts`, que escolhe os sinais de cada painel (a mesma fonte para 2D e 3D).
- `src/lab3d/`: o palco 3D do laboratório (decks de espectro e de forma de onda, faixas translúcidas, cursor, câmera).
- `tests/`: `dsp-equivalencia.test.ts` compara cada função com o código original, amostra por amostra (diferença zero); `leitura-cursor.test.ts` fixa as contas do cursor.
- `prototipo/`: a versão original em HTML/JS, mantida como referência dos testes.
- `public/assets/`: músicas, capas, foto da cabine e mapa.

## Publicar (GitHub Pages)

O workflow `.github/workflows/pages.yml` gera o build e publica a cada push no `main`. No repositório, em **Settings → Pages**, escolha **GitHub Actions** como origem.

## Créditos

- Foto da cabine (`toro-laboratorio.png`), capas, gravações e mapa: material do grupo, vindo do protótipo original (o mapa traz a indicação "IBGE" do protótipo).
- Bibliotecas (licença MIT): React, three.js, @react-three/fiber, @react-three/drei, zustand, Vite, Tailwind CSS. Ícones: lucide-react (ISC).
- Fontes (SIL Open Font License, via Fontsource): Barlow, Barlow Condensed, Azeret Mono.
