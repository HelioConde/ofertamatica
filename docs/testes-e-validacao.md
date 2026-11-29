# Testes e validação — 28/11/2026

Ambiente: Windows 11, Node 26.12, preview local `npm run preview -- --host 127.0.0.1 --port 5183`, Chromium do Playwright 1.64 (o 1.55.1 fixado no workflow não tinha navegador baixado localmente; o download travou).

## Resultados

| Verificação | Antes | Depois |
| --- | --- | --- |
| `npm run verify` (build + 16 validadores) | Falha (build Windows) | **Passa** |
| `node scripts/qa-interactions.mjs` | 33/33 | **33/33** |
| `node scripts/qa-release-print-import.mjs` (importação TXT/CSV/XLS/XLSX, PDFs reais de todos os formatos) | 17/17 | **18/18** (novo cenário de fundo + gramatura) |
| `node scripts/qa-design-guidelines.mjs` (29 rotas × 360/390/412/768/1000/1440) | 10 falhas críticas | **0 falhas** |
| `node scripts/validate-posters.mjs` | 8 formatos × 4 amostras | idem + 3 asserções de gramatura |
| `npm audit --omit=dev` (app principal) | 0 | 0 |

## Testes manuais no navegador (1440 px)

| Ação | Esperado | Observado |
| --- | --- | --- |
| Home → formato → colar 5 produtos → Gerar | Cartazes gerados, peso visível | OK — "400G" presente |
| Próxima folha | Sem travar | 12 ms |
| Troca de formato (A4X2, A6×4, A3) | Sem congelar | 1ª troca ≈1 s; seguintes 22 ms, 0 *long tasks* |
| Revisão de impressão → desmarcar "Imprimir fundo da página" | Impressão só com textos/preço, prévia sem fundo | OK |
| Recarregar e reabrir revisão | Escolha lembrada e remarcável | OK |
| Modelo Hortifruti, A4, "Arroz Ofertamatica Tradicional 5kg" | ARROZ / OFERTAMATICA / TRADICIONAL - 5KG | OK, igual à referência enviada |

## Site publicado (ofertamatica.com.br)

- Title, description, canonical, robots, OG, `lang`, `h1` único, JSON-LD válido.
- `robots.txt` e `sitemap.xml` 200; 29/29 URLs do sitemap respondem 200.
- Console: somente o aviso do AdSense (B1). Rede: nenhuma falha.
- Bundle publicado igual ao do `main` auditado.

## Não verificado

- Impressão física em impressora (só PDFs do Chromium e prévia).
- Safari/Firefox e dispositivos reais; tablet/celular cobertos apenas pela auditoria automática de layout.
- Lighthouse/Core Web Vitals de campo (há workflow próprio no GitHub Actions).

---

## Rodada 2 — Legibilidade das placas (28/11/2026)

| Verificação | Antes | Depois |
| --- | --- | --- |
| `npm run qa:placas` (todos os modelos × A4, A4×4, A4×8, A4×2, App, A5, A3; preço, produto e cabeçalho) | 19 reprovações em 1.486 medições + preço com milhar cortado em todos os modelos | **0 em 1.476** |
| `npm run verify` (inclui asserção do milhar) | — | Passa |
| `qa-interactions` | 33/33 | **33/33** |
| `qa-release-print-import` (PDFs reais) | 18/18 | **18/18** |
| `qa-design-guidelines` | 0 falhas | **0 falhas** |

Capturas conferidas: Preço explosivo (5,99 e 1.234,99), Branco impacto, Fim de semana (A4 e A4×4), Economia A4×8, Clássico 1.234,99.

Não verificado: impressão física; o anel decorativo do Economia em A4×8 ainda encosta no texto (passa na medição graças ao contorno, mas pode ser refinado).

---

## Rodada 3 — Cartão App e moldura oval (28/11/2026)

- O medidor agora cobre o cartão App, que antes não era medido. Na primeira medição, 12 casos reprovaram no formato App: validade sumindo em fundo azul (Relâmpago, Clube, App), "preço fora do App" no Açougue e cabeçalho cortado no Fim de semana e no Queima. Depois das correções, 0.
- O produto preto sobre preto no Black Friday não aparecia na medição por um nome de classe errado no próprio medidor. Foi encontrado ao abrir as capturas e confirmado com a cor calculada pelo navegador.
- Conferi visualmente: Economia em A4, A4×4, A4×8, A4×2 e App; App nos modelos Hortifruti, Clube, App, Fim de semana e Black Friday · Preço explosivo.

| Verificação (final da Rodada 3) | Resultado |
| --- | --- |
| `npm run verify` (validador de caixas do App: interseção real, não só empilhamento) | Passa |
| `qa:placas` — todos os modelos × 7 formatos, incluindo campos do App | **0 em 1.806 medições** |
| `qa-release-print-import` (PDFs reais) | 18/18 |
| `qa-interactions` | 33/33 |

| Impressão sem fundo (`NO_BACKGROUND=1 npm run qa:placas`, 7 formatos) | Antes: 116 reprovações em 352 medições (A4 e App) | **Depois: 0 em 1.232** |
| --- | --- | --- |
| Com fundo (A4 e App), `verify`, PDFs reais 18/18, interações 33/33 | — | Passam |
