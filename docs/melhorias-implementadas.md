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
