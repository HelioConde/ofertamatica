---
name: ofertamatica-placas-legiveis
description: Revisar, medir e corrigir a legibilidade das placas/cartazes do Ofertamática (todos os modelos e formatos) com base em pesquisa de mercado e na lei de preços. Usar ao criar ou alterar modelos, molduras, cores, selos, cálculo de preço/texto ou impressão de cartazes, e quando alguém disser que uma placa está "ruim de ver".
---

# Placas legíveis — Ofertamática

Ler antes: `PRODUCT.md`, `DESIGN.md`, `AGENTS.md`. Esta skill vale para prévia, PDF e impressão (precisam ser iguais).

## Por que (pesquisa, 28/11/2026)

- **Lei:** Decreto 5.903/2006 e Lei 10.962/2004 exigem preço *ostensivo* (percebido sem esforço) e *legível* (visível). Roteiros de fiscalização do MPMG/Procon tratam como irregular letra pequena e **cor do preço igual ou parecida com o fundo**, considerando a distância normal de leitura. Fontes: [Decreto 5.903 (Planalto)](https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/decreto/d5903.htm), [Roteiro de fiscalização MPMG](https://www.mpmg.mp.br/data/files/24/27/88/39/C76FD810DB3558D8760849A8/Formulario-6704539-ROTEIRO%20DE%20FISCALIZACAO%20N%206%20PRECIFICACAO%20DE%20PRODUTOS%20E%20SERVICOS-%2029fev2024.pdf), [Vitrine Legal MPMG](https://www.mpmg.mp.br/data/files/02/E5/45/B1/4D361A10901B851A6AA8F9C2/Versao%20Final%20-%20VITRINE%20LEGAL%20Guia%20pratico%20para%20a%20correta%20informacao%20de%20precos%20no%20comercio%20varejista%20-%20formato%20digital.pdf).
- **Distância de leitura:** regra de Bond — altura da letra ≈ 0,007 × distância (2 m → 14 mm; 5 m → 35 mm). Caixa alta pede ~15% a mais; traço ≈ 1/7 da altura. Fontes: [UMich](https://deepblue.lib.umich.edu/bitstream/handle/2027.42/790/78865.0001.001.pdf), [Design for Dignity / AS 1428.2](https://australiandisabilitynetwork.org.au/DFD/dfd-06-06-directional-and-category-signage.html), [Signs of the Times](https://signsofthetimes.com/sign-readability/).
- **Mercado (cartazistas, Canva, atacarejos, papel pré-impresso):** faixa de cabeçalho 15–22% da altura; preço é o maior elemento (35–45% da altura), centavos ~70% sobrescritos, "R$" pequeno à esquerda; produto em caixa alta condensada; **gramatura junto da última linha** ("LONG NECK - 300ML"); preço em selo (estrela/etiqueta) que o envolve inteiro; Black Friday com fundo preto e preço em selo claro. Profissionais de supermercado: "simples e objetivo", letra que se lê de longe.

## Hierarquia

1. Preço (maior; nunca cortado; milhar inteiro: "R$ 1.234,99").
2. Produto (descrição).
3. Marca / complemento, com a gramatura na mesma linha.
4. Chamada promocional numa faixa própria.
5. Cabeçalho forte, sem competir com o preço. Selos decorativos nunca atrás do texto.

## Medir (obrigatório antes e depois)

```bash
npm run build && npm run preview -- --host 127.0.0.1 --port 5183
CAPTURE_BASE_URL=http://127.0.0.1:5183 node scripts/qa-poster-legibility.mjs            # A4 e A4X4, todos os modelos
NO_BACKGROUND=1 CAPTURE_BASE_URL=http://127.0.0.1:5183 node scripts/qa-poster-legibility.mjs  # impressão sem fundo (papel branco)
FORMATS=A4,A4X4,A4X8,A4X2_CIMA_BAIXO,A4X2_APP,A5,A3 MODELS=black-friday-estouro node scripts/qa-poster-legibility.mjs
```

O script aplica cada modelo do editor real, renderiza a folha em mídia de impressão e, para preço, linhas do produto e cabeçalho, compara três renders (normal, texto transparente, texto marcador) — mede a fração do glifo **sem contraste com o que está atrás de verdade** (estrela, selo, foto), não só a cor do preset. Também reprova texto **cortado** na horizontal. Saída: `artifacts/poster-legibility/report.json` + PNG por modelo/formato/cartaz. Limite: 8% (texto contornado conta o miolo; vazamento real mediu 10–14%). `--strict` falha o processo.

Sempre **abra as PNGs** dos reprovados e dos vizinhos da mesma moldura: número sozinho não prova legibilidade. Amostras usadas: cerveja (3 linhas + gramatura), TV `1.234,99` (milhar), arroz, pão kg.

## Corrigir sem quebrar a impressão

- Cálculo de texto/preço: `src/poster-engine/` (`layoutPlan.js`, `priceParts.js`) + asserção em `scripts/validate-posters.mjs`. Desenho e medida usam a **mesma** divisão de preço (`splitPriceText`).
- Visual por modelo: `src/styles/black-friday-models.css` (`data-poster-theme`), `styles.css`/`posters.css` (`.poster-frame-*`). Unidades relativas (`%`, `em`, `cqi`); nada de px fixo.
- Preço que pode sair do selo: contorno na cor do selo via `text-shadow` em `em` (ver `bf-estouro`), ou selo maior — nunca preço da cor do fundo.
- Não trocar fontes (Burbank / Futura Price) nem dimensões físicas; não remover modelos.
- Depois: `npm run verify`, `qa-release-print-import.mjs` (PDFs reais) e o script de legibilidade.

## Antipadrões já encontrados aqui

- Motor dividia "1.234,99" em "1" + "234" → preço medido estreito e desenhado largo: "R$" e último "9" cortados em todos os modelos (corrigido com `priceParts.js`).
- Preço preto em estrela com recortes: "R$" caía no fundo preto (`bf-estouro`, corrigido com contorno amarelo).
- Selo "IMPERDÍVEL!" atrás da descrição (corrigido: pendurado no cabeçalho).
- Gramatura em linha solta e minúscula (corrigido: unida à última linha secundária).
- Medidor enganado por `color: … !important` dos temas: estilos de teste precisam de especificidade maior.
