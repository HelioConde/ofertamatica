# Melhorias implementadas — 28/11/2026

Branch: `audit/evolucao-2026-11-28` (não publicada em produção).

## 1. Build funcionando no Windows (C1)

`scripts/build-validade-zero.mjs`: `execFileSync('npm.cmd', [...])` → `execSync('npm ci …')` / `execSync('npm run build')` com comandos fixos. Funciona em Windows (Node ≥ 20.12 exige shell para `.cmd`) e Linux/CI, sem o aviso DEP0190.

## 2. Opção "Imprimir fundo da página" (A1)

Na revisão de impressão/PDF (`ReviewDialog` em `src/CreatorApp.jsx`):

- Caixa **"Imprimir fundo da página"**, sempre habilitada, marcada por padrão.
- Desmarcada: a impressão usa o modo já existente "Papel pré-impresso" (somente textos e preço, layout recalculado para ele) e a revisão mostra uma prévia da folha 1 sem fundo, com aviso para conferir textos claros.
- A escolha fica salva no navegador (`ofertamatica:print-background:v1`) e pode ser alterada a qualquer momento.
- A opção "Imprimir somente o fundo" continua igual.

Limite conhecido: o formato "2 ofertas de App" usa outro componente; nele a opção também aplica o modo pré-impresso, que esse componente já suporta.

## 3. Gramatura na mesma linha (A3)

`src/poster-engine/layoutPlan.js`: quando há complemento (ou, na falta dele, marca/subdescrição), a gramatura é unida a essa linha com " - ":

| Entrada | Linhas do cartaz |
| --- | --- |
| Cerveja Heineken Long Neck 300ml | CERVEJA / HEINEKEN / LONG NECK - 300ML |
| Óleo de Soja Ofertamatica 2 L | ÓLEO DE / SOJA / OFERTAMATICA - 2 L |
| Arroz Ofertamatica Tradicional 5kg | ARROZ / OFERTAMATICA / TRADICIONAL - 5KG |
| Chocolate Lacta ao leite 400g | CHOCOLATE / LACTA / AO LEITE - 400G |
| Pão Francês kg (só descrição) | PÃO FRANCÊS / KG (mantém linha própria para não encolher o nome) |

A linha unida usa a escala normal de complemento e continua sujeita ao ajuste automático de largura/altura (sem overflow nos 8 formatos validados).

## 4. Alvo de toque do aviso de cookies (A2)

`src/styles/consent.css`: link "Política de Privacidade" do aviso passou a ter altura mínima de 24 px (WCAG 2.2 — 2.5.8). Visual inalterado.

## 5. Testes de regressão

- `scripts/validate-posters.mjs` (roda em `npm run verify`): três asserções para a gramatura na mesma linha.
- `scripts/qa-release-print-import.mjs` (Playwright): novo cenário que gera cartazes, confere "400G" no cartaz impresso, desmarca/marca o fundo, verifica a impressão sem arte, a prévia e a persistência após recarregar.

## Arquivos modificados

- `scripts/build-validade-zero.mjs`
- `src/CreatorApp.jsx`
- `src/poster-engine/layoutPlan.js`
- `src/styles.css`
- `src/styles/consent.css`
- `scripts/validate-posters.mjs`
- `scripts/qa-release-print-import.mjs`
- `docs/auditoria-completa.md`, `docs/melhorias-implementadas.md`, `docs/testes-e-validacao.md` (novos)

---

# Rodada 2 — Legibilidade das placas (28/11/2026)

Base: pesquisa de mercado e legislação registrada na skill [`.agents/skills/ofertamatica-placas-legiveis`](../.agents/skills/ofertamatica-placas-legiveis/SKILL.md) e uma auditoria por pixels de **todos os modelos do editor × 7 formatos** (`npm run qa:placas`).

## Como foi medido

`scripts/qa-poster-legibility.mjs` aplica cada modelo no editor real, renderiza a folha em mídia de impressão e compara, para preço, linhas do produto e cabeçalho, três renders (normal / texto transparente / texto marcador). Assim mede o contraste do texto com o que está **realmente atrás** (estrela, selo, anel), não só a cor do preset; também reprova texto cortado na horizontal.

## Correções

| Problema | Onde | Correção |
| --- | --- | --- |
| **Preço com milhar cortado em todos os modelos** ("1.234,99": motor media "1" + "234", desenho fazia "R$ 1." pequeno + "234" + "99"; "R$" e último "9" saíam do cartaz) | `poster-engine/priceParts.js` (novo), `layoutPlan.js`, `PriceValue.jsx`, `AppPosterCard.jsx` | Uma única função divide o preço para medida e desenho; inteiro "1.234" fica junto e o cálculo de tamanho bate com a impressão |
| Black Friday · Preço explosivo: "R$" preto caindo fora da estrela (fundo preto) e selo "IMPERDÍVEL!" atrás do produto (imagem enviada) | `black-friday-models.css` (`bf-estouro`) | Contorno amarelo no preço, estrela maior, selo pendurado no cabeçalho |
| Black Friday branco impacto: preço branco vazando da explosão para o papel branco | `bf-eco-impacto` | Contorno preto no preço e explosão maior |
| Fim de semana / Queima: cabeçalho com reticências ("SÓ ESTE FIM DE SEM…") e acento cortado | `PosterCard.jsx`, `styles.css` | Fonte do cabeçalho limitada pela quantidade de letras (só encolhe textos longos) e folga para acentos |
| Economia (moldura oval) em A4×8/A4×2: anel amarelo cruzando o texto | `styles.css` (`.poster-frame-oval`) | Anel com espessura proporcional e maior; contorno do texto na cor do cabeçalho |
| Link "Pular para o conteúdo" podia sair sobre a folha impressa quando focado | `styles/home.css` | Oculto em `@media print` |

Regressão: `validate-posters.mjs` passou a verificar o milhar ("1.234" | "99"); `npm run qa:placas` mede todos os modelos.

---

# Rodada 3 — Cartão App, moldura oval e ícone do cabeçalho (28/11/2026)

| Problema | Onde | Correção |
| --- | --- | --- |
| **Formato "2 ofertas de App": produto sempre em `#111827`** (preto sobre preto no Black Friday). A regra de cor usava `.poster-app-title`, mas o componente gera `.poster-app-appTitle` | `styles.css` | Seletor corrigido; o título segue a cor de texto do modelo |
| Gramatura do App em linha solta ("330ML") | `AppPosterCard.jsx` | Mesma regra do motor: "LONG NECK - 330ML" |
| Validade azul fixa invisível em fundos azuis (Clube, App, Relâmpago) | `styles.css` | Etiqueta clara com tinta azul |
| "Preço fora do aplicativo" verde sobre fundo verde e escondido pela onda do rodapé (Hortifruti) | `AppPosterCard.jsx`, `posterTemplates.js`, `styles.css` | Etiqueta branca única, como as placas de App do varejo: rótulo em 2 linhas à esquerda, preço vermelho à direita; a etiqueta acompanha as caixas movidas no editor |
| Cabeçalho do App com reticências ("SÓ ESTE FIM DE SE…") | `AppPosterCard.jsx` | Mesmo ajuste por quantidade de letras do cartaz comum (`headerFitStyle`) |
| Economia (moldura oval): anel amarelo saía da faixa verde e não centralizava a palavra | `styles.css` | Anel desenhado na própria palavra; fonte limitada em A4×2 |
| Ícone de sacolas no cabeçalho | `styles.css` | Removido de todas as placas (pedido do usuário) |

Medição: `qa-poster-legibility.mjs` passou a medir também os campos do cartão App (preço, produto, validade, preço fora do App, cabeçalho). Antes eles ficavam fora da medição.

## Rodada 3b — Impressão sem fundo legível

Com "Imprimir fundo da página" desmarcado, as cores de texto e de preço continuavam calculadas para o fundo do modelo. Nos modelos escuros (Black Friday, Premium, Halloween, App, Clube), isso deixava texto branco ou amarelo sobre o papel branco. Agora as cores são recalculadas contra o branco, na impressão e na prévia da revisão (`CreatorApp.jsx`, `paperStyleVars`), e o aviso da revisão explica isso. `qa-poster-legibility.mjs` ganhou o modo `NO_BACKGROUND=1`.

# Rodada 4 — Revisão do site e chamadas promocionais (28/11/2026)

Revisão das 29 rotas em 390 px e 1440 px (capturas e texto): nenhuma página com erro de JavaScript, rolagem horizontal ou imagem quebrada.

| Problema | Onde | Correção |
| --- | --- | --- |
| **Chamadas promocionais com 1,4–3,8 mm fixos** em qualquer formato (A4: nome 56 mm, preço 105 mm, "DE R$ 24,90" 2,7 mm). Ficavam sobrepostas em `top: 61,5%`, sem espaço reservado | `poster-engine/offerMeta.js` (novo), `layoutPlan.js`, `PosterCard.jsx`, `styles.css` | O motor reserva uma faixa entre a descrição e o preço e calcula a fonte pela faixa (A4: 7–14 mm; A4×8: ~3 mm, antes 1,35 mm); quebra em 2 linhas quando o texto é longo |
| "PREÇO EXCLUSIVO" azul sobre o Clube azul, "Normal R$" branco | `styles.css` | Etiquetas claras com tinta escura (temas Black Friday mantêm as próprias) |
| De/Por sem o "DE R$" ao imprimir sem fundo | `PosterCard.jsx` | A chamada também sai no modo sem fundo |
| Subtítulo do topo da página inicial em `#5a6c87` sobre azul-marinho (~2:1), com 12 px | `home.css` | Texto claro, 14 px |
| A página inicial dizia "A4, A5 ou A3", mas o seletor tem 8 tamanhos | `App.jsx`, `generate-seo-pages.mjs` | "8 tamanhos (de etiqueta A7 a cartaz A3)" |
| Editor livre mostrava "contentBox"/"priceBox" | `PosterCard.jsx`, `AppPosterCard.jsx` | "Descrição", "Preço" etc. |

Regressão: `validate-posters.mjs` verifica a faixa da chamada (tamanho mínimo de 2,7% da largura e sem invadir descrição/preço) em A4, A4×4, A4×8 e A3.
