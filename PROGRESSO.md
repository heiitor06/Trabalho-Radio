# PROGRESSO: Redesign imersivo do Rádio Fourier na Fiat Toro 2026

Iniciado em: 2026-11-28   Stack: Vite + React 19 + TypeScript estrito + Tailwind v4 + three.js/R3F/drei + zustand (migração aprovada pelo Carlos)
Skill de estilo (Bloco B): nenhuma (só Impeccable)   Direção visual aprovada: 1 · "O dial é o espectro"

Projeto acadêmico (disciplina de Transformada de Fourier), não é site de cliente. O prompt "Redesign imersivo do Rádio Fourier" é o briefing (F1–F2).

## Fases
| Fase | Status | Artefato | Aprovado em | Observações |
|---|---|---|---|---|
| F0 Preparação | [x] | este arquivo | 2026-11-28 | Fork heiitor06/Trabalho-Radio, ramo `redesign-imersivo`. Node 24.18, npm 11.16. |
| F1 Briefing | [x] | prompt do redesign | 2026-11-28 | Decisões da seção 13 respondidas (abaixo). |
| F2 Estratégia e conteúdo | [x] | fluxo e textos do original | 2026-11-28 | Textos do laboratório copiados do `graficos.js`; textos novos só nos rótulos da cabine e do dial. |
| F3 Direção visual | [x] | brief na conversa + `CLAUDE.md` | 2026-11-28 | Direção 1. Fotos da Toro enviadas pelo Carlos: só referência. Executável do Impeccable (context, concept-seed) não rodado (regra 8); craft-floor lido e aplicado à mão. |
| F4 Arquitetura e plano | [x] | docs/plano-redesign.md | 2026-11-28 | Aprovado com "faça o que resta até ficar pronto". |
| F5 Setup | [x] | commit `36abbd3` | 2026-11-28 | tsc, oxlint, vitest e build passando. |
| F6 Construção | [x] | commits `36abbd3`, `3b36224` | 2026-11-28 | Cabine 2.5D, central, dial-espectro, VOL/SINT 3D, laboratório, versão sem WebGL. |
| F7 Qualidade | [x] | relatório abaixo, commit `5e00fe5` | 2026-11-28 | |
| F8 Verificação final | [x] | saídas abaixo | 2026-11-28 | |
| F9 Entrega | [~] | README, CLAUDE.md, workflow Pages, site no ar | 2026-11-29 | Ramo enviado ao fork; main do fork avançado (sem force) e publicado em https://heiitor06.github.io/Trabalho-Radio/ (pedido do Carlos). Falta só o PR para o Satoow. |

## Mudanças de escopo
- 2026-11-29 | Laboratório em "3D seletivo" (pedido do Carlos, com 3 imagens de referência de clima): faixas de frequência como blocos translúcidos, FFT em barras 3D com envelope luminoso, modo Comparar como pilha espacial com o cursor atravessando os três painéis, áudio como fita luminosa com rastro e espectro com farol do pico, ondas chegando ao carro na cabine. Reabre F3 (direção do laboratório, definida pelo próprio pedido), F6, F7 e F8. Textos, leituras, fórmulas e botões continuam em HTML. As imagens de referência serviram só de clima: nada foi copiado delas.

- 2026-11-29 | Laboratório "cinematográfico" (pedido do Carlos com 3 GIFs de referência: túnel hexagonal, KIRA, smartwatch; quadros extraídos e analisados). Fase 1 feita: túnel de entrada, transformações por partículas entre etapas com dados reais, vista explodida no Comparar, faixas que nascem em f_c, fórmulas KaTeX reveladas em sequência, modos Cinema/Apresentação/Técnico, pular/repetir. Fase 2 pendente (abaixo).

## Decisões (2026-11-28)
- Migrar para Vite + TypeScript + React + R3F. A matemática foi portada sem mudanças e é comparada número a número com o `sinal.js` original (7 testes, diferença zero).
- Conta heiitor06 sem acesso de escrita ao Satoow/Trabalho-Radio: trabalho no fork, ramo `redesign-imersivo`, e pull request para o Satoow no fim.
- A foto `toro-laboratorio.png` é usada em camadas. O material extra prometido não chegou; as 4 fotos da Toro ficaram só como referência.
- Publicar no GitHub Pages ao final, depois de mostrar a versão local.
- Cores das estações ajustadas para a faixa de luminosidade do tema escuro: AM `#46c8e8` → `#1eaece`, FM `#f2a23a` → `#d78912`.

## Problemas da versão original
1. Preparo de ~36 s sem progresso → resolvido: worker com barra de progresso; ~5 s medidos (o 36 s era limitação da aba de teste).
2. Via `file://` as gravações não carregavam → agora o app roda por servidor (`npm run dev`/`preview` ou Pages). Se o fetch falhar, as partituras entram e a tela avisa.
3. Etapa 4 (Áudio), FM com onda quase reta → resolvido: escala automática (ex.: ±0,2).
4. `docs/Projeto_Radio_Virtual_Fourier.md` desatualizado → nota no topo com a versão implementada.
5. Sem site publicado → workflow pronto; publicação aguardando ok.

## Relatório de qualidade (F7)
Conferido no build de produção (`vite preview`) com o Chrome DevTools:
- Larguras: 390×844 (celular, toque), 1366×768 e 1920×1080. Sem rolagem horizontal (`scrollWidth` = largura da janela). Laboratório responsivo no celular.
- Fluxo completo: cabine → central → Rádio → FM/AM → tocar → arrastar o dial (trava na estação mais próxima e continua tocando) → VOL (65 → 100%) e SINT (AM ↔ FM) pela rodinha → laboratório nas 4 etapas → comparar/revelar (16 kHz: entrada −9,4 dBFS, saída AM < −72, saída FM −9,4) → Esc volta.
- Console sem erros nem avisos.
- Desempenho: cabine 58 fps, central tocando 55 fps, laboratório 60 fps (era 38 antes de pausar a cena por trás).
- Movimento reduzido: câmera sem animação, transições CSS desligadas.
- Paleta: validador da skill dataviz no fundo `#090c0e`: faixa de luminosidade, croma, CVD (ΔE 21,2), visão normal (ΔE 25,8) e contraste ≥ 3:1, tudo PASS. Estações sempre com rótulo de texto, nunca só cor.
- Correções feitas: folga da foto para o parallax; volante fantasma (camada removida); enquadramento da central com VOL/SINT; textos da central e do dial maiores; `role="img"` movido para o `<canvas>` (a central estava invisível para leitores de tela); foco volta ao botão que abriu o laboratório; cabeçalho compacto e dica sem "mouse" em telas de toque; dial cabia fora da tela; rótulo "kHz" sobreposto; rótulos AM/FM curtos em gráfico estreito; eixos dos gráficos maiores; dimensões nas imagens; `env(safe-area-inset-*)`; `overscroll-behavior: contain` no laboratório.
- Aceito e registrado: os canvas (dial e gráficos) repetem os hex dos tokens (canvas não lê variável CSS sem custo). O chunk da cena 3D tem ~909 kB (245 kB gzip), carregado à parte depois da interface.

## Verificação final (F8), 2026-11-28
- `npx vitest run`: 2 arquivos, 11 testes passando.
- `npx tsc -b`: sem erros.
- `npx oxlint`: sem avisos (saída 0).
- `npm run build`: build concluído; só o aviso de tamanho do chunk da cena 3D.

## Laboratório 3D (2026-11-29)
- Arquitetura: `computeLabFrame` (mesma escolha de sinais do protótipo) alimenta as leituras do HUD, o gráfico plano e o palco 3D. Contas do cursor extraídas de `plotSignal` sem mudança (`probeReading`).
- Verificado no navegador (GPU Intel UHD integrada, 1366×768): Mistura 60 fps, FFT 59, Filtro 52, Áudio 53, Comparar 50. Console limpo. Antes da otimização: 43–55 (removidos o desfoque do fundo do modal e a checagem síncrona de shaders; DPR até 1,5).
- Comparar: entrada −9,2 dBFS, saída AM < −72, saída FM −9,2 em 16.008 Hz (varia levemente com o instante pausado).
- Celular: o laboratório abre na vista plana (decks 3D ficam pequenos em retrato); o botão Vista 3D continua disponível. Sem rolagem horizontal.
- Testes: 15 passando (7 equivalência do DSP, 4 sintonia, 4 leitura do cursor). tsc e oxlint sem erros.
- Capturas: C:\Users\Carlo\Downloads\Radio-Fourier-3D\

## Laboratório cinematográfico (2026-11-29)
- Verificado no navegador (Intel UHD, 1366×768), modo Cinema: túnel 51 fps (Apresentação 47; antes da otimização 28), Mistura→FFT 49, FFT 60, FFT→Filtro 47, Filtro 57, Filtro→Áudio 55, Áudio 52, previsão 54, revelação 52. Console limpo.
- Comparar: antes de Revelar a fórmula mostra só os limites das faixas; depois, H_AM[683] = 0 e H_FM[683] = 1, coerente com as leituras (entrada −9,4 dBFS, AM < −72, FM −9,4).
- Dependência nova: KaTeX 0.19.1 (MIT), para as fórmulas. `npm audit`: 0 vulnerabilidades.
- Sem pós-processamento (bloom): o brilho vem de linhas e materiais aditivos, para não pesar em GPU integrada.
- Capturas: C:\Users\Carlo\Downloads\Radio-Fourier-3D\v2-*.png
- Fase 2 (2026-11-29, feita, sem publicar por pedido do Carlos): vista explodida do sistema (seis módulos, clique abre a etapa), régua Δf (lupa abaixo do deck, ampliação de 43× escrita; em 16 kHz destaca k = 683 e 684), vista frontal (lente de 8°), cena das ondas até uma picape 3D estilizada, brilho opcional no Cinema com desligamento automático abaixo de 42 fps.
- Medições da fase 2 (Intel UHD, 1366×768): sistema 61 fps, cena das ondas 60, Cinema sem brilho 61, com brilho 61 parado; numa transição com partículas o brilho levou a 41 fps e se desligou sozinho, com aviso. Console limpo. 15 testes, tsc, oxlint e `npm audit` (0) ok.
- Extras (2026-11-29): Comparar lado a lado (≥ 1100 px), gota e ondulação na sintonia (referência KIRA), ajustes de celular (fórmula fora do palco, ferramentas abaixo do 3D, cabeçalho que quebra, sistema em duas fileiras, cena das ondas com campo de visão horizontal constante), fundo do túnel imediato no clique, 8 testes Playwright (notebook e celular) passando, 5 animações WebP (C:\Users\Carlo\Downloads\Radio-Fourier-3D\videos\) e documento C:\Users\Carlo\Downloads\Radio-Fourier-antes-e-depois.pdf. Vídeo em MP4/WebM não foi gravado: exigiria baixar o ffmpeg do Playwright (aguardando ok do Carlos).
- Capturas da fase 2: C:\Users\Carlo\Downloads\Radio-Fourier-3D\v3-*

## Pendências do Carlos
- [x] 2026-11-29: ramo `redesign-imersivo` enviado ao fork e GitHub Pages publicado (https://heiitor06.github.io/Trabalho-Radio/). Verificado no ar: estações carregam (~13 s com download), música toca, Comparar com as mesmas leituras, console limpo.
- [ ] PR para Satoow/Trabalho-Radio (aguardando ok).
- [ ] (Opcional) Material extra da cabine, com origem e licença.

## Créditos e licenças
- Foto da cabine, capas, gravações e mapa: material do grupo (protótipo original).
- React, three.js, @react-three/fiber, @react-three/drei, zustand, Vite, Tailwind CSS: MIT. lucide-react: ISC.
- Barlow, Barlow Condensed, Azeret Mono: SIL Open Font License (Fontsource).
- Fotos da Toro enviadas pelo Carlos: não embutidas.
