# Auditoria completa — Ofertamática (28/11/2026)

Escopo: repositório `HelioConde/ofertamatica` (branch `main`, commit `dae04f0`) e site publicado `https://ofertamatica.com.br/`.
Método: leitura de `README.md`, `AGENTS.md`, `PRODUCT.md`, `DESIGN.md` e da skill local `ofertamatica-ui-verification`; `npm run verify`; suítes Playwright existentes (`qa-interactions`, `qa-release-print-import`, `qa-design-guidelines`); inspeção manual no navegador (1440 px) do editor, revisão de impressão e do site publicado; `npm audit`.

## Visão geral do projeto

- **Stack:** React 19.3, Vite 8.3, JavaScript/CSS puro; `@e965/xlsx` para planilhas (carregado sob demanda, chunk separado de 492 kB). Sub-app `apps/validade-zero` em Create React App, publicado em `/validade-zero/`.
- **Rotas:** `/` (seletor de formato → editor), `/modelos/`, editor livre, 29 páginas SEO canônicas geradas no build (`scripts/generate-seo-pages.mjs`), guias/calculadoras, `/validade-zero/`.
- **Editor:** `src/CreatorApp.jsx` (≈2,7 mil linhas) + motor `src/poster-engine/` (parser, `layoutPlan.js`, `textFit.js`) + componentes `src/components/posters/`.
- **Persistência:** somente `localStorage` (rascunho, estilo, cabeçalhos, listas salvas). Não há backend/autenticação no fluxo de cartazes.
- **Formatos:** A4X8, A4X4, A4X2 (cima/baixo e invertido), A4X2 App, A4, A5, A3 e SRA3 (pelo seletor A3).
- **Deploy:** workflows em `.github/workflows/` (`deploy-beta.yml`, QA de design, Lighthouse, snapshots). O bundle em produção (`index-DxOWEfRj.js`) é o mesmo gerado localmente a partir de `main` → produção corresponde ao `main` auditado.

## Estado de qualidade encontrado (linha de base)

| Verificação | Resultado |
| --- | --- |
| `npm run verify` (Windows) | **Falhava** no build do Validade Zero (ver C1) |
| `qa-interactions` | 33/33 cenários |
| `qa-release-print-import` (inclui PDFs reais A3/A5/SRA3) | 17/17 |
| `qa-design-guidelines` (29 rotas × 360–1440 px) | 90/90 combinações, **10 falhas críticas** (ver A2) |
| `npm audit` app principal | 0 vulnerabilidades |
| Console do site publicado | 1 aviso (B1), sem erros; nenhuma requisição com falha |

## Problemas por prioridade

### Crítico

- **C1 — Build quebrado no Windows.** `scripts/build-validade-zero.mjs` chamava `execFileSync('npm.cmd', …)` sem shell; desde o Node 20.12 (CVE-2024-27980) isso lança `spawnSync npm.cmd EINVAL`, então `npm run build`/`verify` não completavam em máquinas Windows. *Corrigido.*

### Alto

- **A1 — Opção "Imprimir fundo da página" inexistente/ineficaz.** O CSS de impressão força `print-color-adjust: exact`, então desmarcar "Gráficos de fundo" no navegador não remove a arte; o único caminho era trocar o modelo para "Papel pré-impresso". Requisito do produto: a opção deve estar sempre disponível para marcar/desmarcar. *Corrigido* (opção explícita na revisão de impressão).
- **A2 — Alvo de toque abaixo de 24 px** (WCAG 2.2 — 2.5.8): link "Política de Privacidade" do aviso de cookies com 16 px de altura em `/modelos/`, `/placas-sazonais/` e `/cartaz-black-friday/` (10 falhas no QA de design). *Corrigido.*
- **A3 — Gramatura em linha isolada.** A unidade/peso (300ML, 5KG, 400G) saía numa linha própria e pequena abaixo do complemento; o padrão pedido é a gramatura na mesma linha do último texto secundário ("LONG NECK - 300ML", "OFERTAMATICA - 2 L"). *Corrigido no motor de layout.*
- **A4 — Sub-app Validade Zero com 73 vulnerabilidades (5 críticas, 35 altas)**, todas transitivas de `react-scripts` (CRA, descontinuado). São ferramentas de build, não código enviado ao navegador, mas o CRA não recebe mais correções. *Pendente* — requer migração do sub-app para Vite (mudança ampla, fora de correção cirúrgica).

### Médio

- **M1 — Primeira troca de formato ≈ 1 s** com 5 produtos (cálculo inicial de medidas de texto); trocas seguintes ≈ 22 ms e sem *long tasks*. Não há congelamento, mas a primeira troca pode parecer lenta em máquinas fracas. *Monitorar.*
- **M2 — Open Graph usa o ícone 512×512** e `twitter:card=summary`. Uma imagem 1200×630 com um cartaz real aumentaria o CTR em compartilhamentos (WhatsApp/Facebook). *Pendente* (exige arte nova).
- **M3 — `CreatorApp.jsx` com ≈2,7 mil linhas** concentra estado, diálogos e impressão. Dificulta manutenção e revisão; extrair `ReviewDialog`/`PosterViewport` seria o primeiro passo. *Não refatorado* (sem benefício funcional imediato; risco de regressão).
- **M4 — Sem testes unitários formais** (Jest/Vitest); a cobertura vem de scripts `validate-*.mjs` e Playwright. Funciona, mas os scripts Playwright não rodam em `npm run verify` e precisam de Playwright instalado à parte (versão fixada 1.55.1 no workflow).

### Baixo

- **B1 — Aviso no console do site publicado:** `AdSense head tag doesn't support data-ofertamatica-adsense attribute`. Inofensivo; o atributo é usado pelos validadores. Não alterado (política do projeto: não mexer em AdSense/consentimento sem necessidade).
- **B2 — JSON-LD diz "8 formatos"** enquanto o seletor mostra 9 opções (SRA3 via A3). Consistente com os 8 formatos de `POSTER_FORMAT_OPTIONS`; apenas observação.
- **B3 — `sitemap.xml` sem `<lastmod>`.** Opcional; os 29 URLs respondem 200.

### Melhoria recomendada

- Migrar `apps/validade-zero` de CRA para Vite (resolve A4).
- Adicionar imagem OG 1200×630 (M2).
- Incluir os scripts Playwright num comando `npm run qa` documentado e atualizar a versão fixada do Playwright.
- Extrair componentes de `CreatorApp.jsx` gradualmente, com os testes Playwright como rede de segurança.

## Pontos fortes observados

- Fluxo principal cumpre o contrato do produto: Home abre no seletor; primeira placa em dois cliques; sem cadastro.
- Impressão: `@page` com o tamanho físico exato e margem zero; PDFs reais A3/A5/SRA3 validados com fontes Burbank/Futura carregadas.
- SEO: title/description/canonical/robots/OG corretos, `lang="pt-BR"`, um `h1`, JSON-LD `WebSite` + `WebApplication`, sitemap com 29 URLs 200 e grafo interno sem páginas órfãs.
- Performance da Home publicada: ≈98 kB transferidos, TTFB ≈150 ms, DCL ≈340 ms; `xlsx` só carrega quando necessário.
- Acessibilidade: 0 controles sem nome e 0 overflow horizontal nas 90 combinações rota×viewport.
