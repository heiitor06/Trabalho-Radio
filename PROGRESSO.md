# PROGRESSO: Redesign imersivo do Rádio Fourier na Fiat Toro 2026

Iniciado em: 2026-11-28   Stack: Vite + React 19 + TypeScript estrito + Tailwind v4 + three.js/R3F/drei + zustand (migração aprovada pelo Carlos)
Skill de estilo (Bloco B): `high-end-visual-design` (a confirmar na F3)   Direção visual aprovada: pendente

Projeto acadêmico (disciplina de Transformada de Fourier), não é site de cliente. O prompt "Redesign imersivo do Rádio Fourier" é o briefing (F1–F2).

## Fases
| Fase | Status | Artefato | Aprovado em | Observações |
|---|---|---|---|---|
| F0 Preparação | [x] | este arquivo | 2026-11-28 | Fork heiitor06/Trabalho-Radio, ramo `redesign-imersivo`. Node 24.18, npm 11.16. Sem commits após `2ec42a7`. |
| F1 Briefing | [x] | prompt do redesign | 2026-11-28 | Decisões da seção 13 respondidas (abaixo). |
| F2 Estratégia e conteúdo | [ ] | | | Fluxo e textos atuais preservados. |
| F3 Direção visual | [x] | brief na conversa; DESIGN.md no fim | 2026-11-28 | Direção 1 "O dial é o espectro", brief confirmado. Fotos da Toro enviadas pelo Carlos: só referência (sem licença para embutir). Etapas com executável do Impeccable (context, concept-seed) não rodadas (regra 8). |
| F4 Arquitetura e plano | [~] | docs/plano-redesign.md | | Aguardando aprovação. Medição: preparo leva 5,2 s no Node e ~36 s no navegador. |
| F5 Setup | [ ] | | | |
| F6 Construção | [ ] | | | |
| F7 Qualidade | [ ] | | | |
| F8 Verificação final | [ ] | | | |
| F9 Entrega | [ ] | PR para Satoow/Trabalho-Radio + GitHub Pages | | Deploy aprovado para o final. |

## Decisões (2026-11-28)
- Migrar para Vite + TypeScript + React + R3F. A matemática é portada sem mudanças e comparada número a número com o `sinal.js` original em testes.
- Conta heiitor06 sem acesso de escrita ao Satoow/Trabalho-Radio: trabalho no fork heiitor06/Trabalho-Radio, ramo `redesign-imersivo`, e pull request para o Satoow no fim.
- A foto `prototipo/assets/toro-laboratorio.png` pode ser usada e recortada em camadas. O Carlos vai enviar material extra (com origem/licença) antes da cabine.
- Publicar no GitHub Pages ao final, depois de mostrar a versão local.

## Ambiente (F0)
- Skills disponíveis e relevantes: impeccable, high-end-visual-design, dataviz, web-design-guidelines, superpowers (brainstorming, writing-plans, test-driven-development, systematic-debugging, verification-before-completion), code-review.
- MCP chrome-devtools: ok. MCP shadcn-ui e claude-flow: falharam ao conectar (não necessários). MCP magic (21st.dev): não configurado, não usar.
- imagegen-frontend-web: depende de ferramenta externa, não verificada; não prometer.

## Problemas da versão atual (a resolver)
1. Preparação das estações: ~36 s sem progresso visível.
2. Via `file://` as gravações WAV não carregam e entram as partituras sintetizadas.
3. Etapa 4 (Áudio), FM: forma de onda quase reta na escala fixa de −1 a 1.
4. `docs/Projeto_Radio_Virtual_Fourier.md` desatualizado (DSB-SC nas duas estações, 13–19 kHz).
5. Sem site publicado.

## Pendências do Carlos
- [ ] Enviar o material extra (modelo 3D, fotos da cabine, referências), com origem e licença.

## Créditos e licenças
- (a preencher)
