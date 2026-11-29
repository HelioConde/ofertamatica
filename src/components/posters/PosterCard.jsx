import { safeProductImageSrc } from '../../poster-engine/productPhotoLayout.js'
import { POSTER_DESCRIPTION_FONT } from '../../config/posterTypography.js'
import PriceValue from './PriceValue'
import { inspectDePor } from '../../poster-engine/priceComparison.js'

const BF_ECONOMIC_SUBHEADINGS = Object.freeze({
  'bf-eco-antecipada': 'ANTECIPADA',
  'bf-eco-depor': 'DE / POR',
  'bf-eco-semana': 'ESPECIAL DA SEMANA',
  'bf-eco-especial': 'OFERTA ESPECIAL',
})

const ACCENT_PATTERN = /[À-ÖØ-öø-ÿ\u0300-\u036f]/

function hasAccent(text) {
  const value = String(text || '')
  return ACCENT_PATTERN.test(value) || ACCENT_PATTERN.test(value.normalize('NFD'))
}


function boxStyle(box) {
  return { left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%` }
}

function plannedFieldStyle(line, box) {
  return {
    left: `${line.x}%`,
    top: `${line.y}%`,
    width: `${line.width}%`,
    height: `${line.height}%`,
    fontSize: `${line.fontSizeMm}mm`,
    fontWeight: line.style.fontWeight,
    fontFamily: line.style.fontFamily || POSTER_DESCRIPTION_FONT,
    lineHeight: line.style.lineHeight,
    letterSpacing: `${line.style.letterSpacing}mm`,
    textAlign: box.alignX || 'center',
    overflow: 'visible',
    boxSizing: 'border-box',
    transform: hasAccent(line.text) ? 'translateY(0.07em)' : undefined,
  }
}

function ContentBox({ plan, box, showDebug, editable, onBoxPointerDown }) {
  return (
    <div className={`poster-layout-box poster-content-box ${showDebug ? 'poster-layout-box-debug' : ''}`} style={boxStyle(box)} data-layout-box="contentBox" onPointerDown={editable ? (event) => onBoxPointerDown?.('contentBox', 'move', event) : undefined}>
      <div className="poster-content-stack">
        {plan.content.lines.map((line) => (
          <div className={`poster-field poster-planned-field poster-field-${line.field}`} key={line.field} style={plannedFieldStyle(line, box)}>{line.text}</div>
        ))}
      </div>
      {showDebug ? <span className="poster-box-label">Descrição</span> : null}
      {editable ? <button type="button" className="poster-resize-handle" aria-label="Redimensionar contentBox" onPointerDown={(event) => onBoxPointerDown?.('contentBox', 'resize', event)} /> : null}
    </div>
  )
}

function OfferMeta({ product, template, plan }) {
  const mode = template.offerMode || 'standard'
  if (mode === 'standard') return null
  // Faixa e fonte reservadas pelo motor (offerMeta.js); sem plano, mantém a posição antiga.
  const planned = plan?.offer
  const metaProps = planned ? { className: `poster-offer-meta-planned ${planned.rows === 2 ? 'poster-offer-meta-two-rows' : ''}`, style: { ...boxStyle(planned.box), fontSize: `${planned.fontMm}mm` } } : { className: '', style: undefined }

  if (mode === 'de-por' && product.regularPrice) {
    const { valid, discountPercent: discount } = inspectDePor(product.regularPrice, product.price)
    // Não exibir preço riscado e alegação de desconto sem comparação válida.
    if (!valid) return null

    return (
      <div className={`poster-offer-meta poster-offer-meta-depor ${metaProps.className}`} style={metaProps.style}>
        <span>DE <s>R$ {product.regularPrice}</s></span>
        <b>POR</b>
        {discount > 0 && discount < 100 ? <small className="poster-discount-badge">{discount}% OFF</small> : null}
      </div>
    )
  }

  if (mode === 'leve-por' && product.offerQuantity) {
    return (
      <div className={`poster-offer-meta poster-offer-meta-bundle ${metaProps.className}`} style={metaProps.style}>
        <b>LEVE {product.offerQuantity} POR</b>
        {product.eachPrice ? <small>OU R$ {product.eachPrice} CADA</small> : null}
      </div>
    )
  }

  if (mode === 'atacado-varejo' && product.wholesalePrice) {
    return (
      <div className={`poster-offer-meta poster-offer-meta-wholesale ${metaProps.className}`} style={metaProps.style}>
        <span>ATACADO{product.wholesaleQuantity ? ` · A PARTIR DE ${product.wholesaleQuantity} UN.` : ''}</span>
        <b>R$ {product.wholesalePrice}</b>
        <small>VAREJO</small>
      </div>
    )
  }

  if (mode === 'club-app' && product.regularPrice) {
    return (
      <div className={`poster-offer-meta poster-offer-meta-club ${metaProps.className}`} style={metaProps.style}>
        <span>CLUBE / APP</span>
        <b>PREÇO EXCLUSIVO</b>
        <small>Normal R$ {product.regularPrice}</small>
      </div>
    )
  }

  if (mode === 'second-unit' && product.secondUnitPrice) {
    return (
      <div className={`poster-offer-meta poster-offer-meta-second-unit ${metaProps.className}`} style={metaProps.style}>
        <span>2ª UNIDADE</span>
        <b>R$ {product.secondUnitPrice}</b>
        <small>1ª UNIDADE ABAIXO</small>
      </div>
    )
  }

  if (mode === 'near-expiry') {
    const validity = String(template.validityText || '').trim()
    return (
      <div className={`poster-offer-meta poster-offer-meta-near-expiry ${metaProps.className}`} style={metaProps.style}>
        <b>PRÓXIMO À VALIDADE</b>
        {validity ? <small>{validity}</small> : <small>APROVEITE E EVITE DESPERDÍCIO</small>}
      </div>
    )
  }

  if (mode === 'last-units') {
    return (
      <div className={`poster-offer-meta poster-offer-meta-last-units ${metaProps.className}`} style={metaProps.style}>
        <b>ÚLTIMAS UNIDADES</b>
        <small>ENQUANTO DURAR O ESTOQUE</small>
      </div>
    )
  }

  return null
}

function OfferFooter({ template }) {
  const validity = String(template.validityText || '').trim()
  const limit = String(template.limitText || '').trim()
  if (!validity && !limit) return null

  return (
    <div className="poster-offer-footer">
      {validity ? <span>{validity}</span> : null}
      {limit ? <span>{limit}</span> : null}
    </div>
  )
}

function PriceBox({ plan, box, showDebug, editable, onBoxPointerDown, showCurrency = true }) {
  const priceText = plan.price.text ? `${showCurrency ? 'R$ ' : ''}${plan.price.text}` : ''
  return (
    <div className={`poster-layout-box poster-price-box ${showDebug ? 'poster-layout-box-debug' : ''}`} style={boxStyle(box)} data-layout-box="priceBox" onPointerDown={editable ? (event) => onBoxPointerDown?.('priceBox', 'move', event) : undefined}>
      <div className="poster-price-content">
        <div className="poster-field poster-planned-field poster-field-price" style={plannedFieldStyle(plan.price, box)}><PriceValue value={priceText} /></div>
      </div>
      {showDebug ? <span className="poster-box-label">Preço</span> : null}
      {editable ? <button type="button" className="poster-resize-handle" aria-label="Redimensionar priceBox" onPointerDown={(event) => onBoxPointerDown?.('priceBox', 'resize', event)} /> : null}
    </div>
  )
}

export function PosterBackground({ template, widthMm, heightMm, className = 'poster-background-layer' }) {
  if (!template.backgroundImage || !template.backgroundVisible) return null
  const aspect = widthMm / heightMm
  const quarterTurn = template.backgroundRotation === 90 || template.backgroundRotation === 270
  const dimensions = quarterTurn ? { width: `${100 / aspect}%`, height: `${100 * aspect}%` } : { width: '100%', height: '100%' }
  return (
    <div className={className} aria-hidden="true">
      <img src={template.backgroundImage} alt="" style={{ ...dimensions, opacity: template.backgroundOpacity, objectFit: template.backgroundFit, objectPosition: `${template.backgroundPositionX} ${template.backgroundPositionY}`, transform: `translate(-50%, -50%) rotate(${template.backgroundRotation}deg)` }} />
    </div>
  )
}

// Teto de largura do cabeçalho: ~0,42em por caractere (medido em Burbank condensada) cabe em ~80% da placa.
// Só reduz textos longos ("SÓ ESTE FIM DE SEMANA"); "OFERTA" mantém o tamanho do modelo.
export function headerFitStyle(text) {
  const chars = Math.max(String(text || '').length, 1)
  return { fontSize: `min(1em, ${(190 / chars).toFixed(2)}cqi)` }
}

export default function PosterCard({ product, format, template, layoutPlan, inverted = false, showBackground = false, showLayoutDebug = false, editable = false, onBoxPointerDown, badgeLabel, selected = false, onSelect, backgroundOnly = false, extraBoxes = [], selectedExtraId = '', onExtraPointerDown }) {
  const plan = layoutPlan
  const paperStockMode = template.headerFooterStyle === 'preimpresso'
  const noFooterMode = paperStockMode || template.headerFooterStyle === 'header-transparente'
  const headerText = template.headerText || 'OFERTA'
  const headerLengthClass = headerText.length > 15 ? 'header-text-xlong' : headerText.length > 10 ? 'header-text-long' : 'header-text-short'
  const economicSubheading = BF_ECONOMIC_SUBHEADINGS[template.headerFooterStyle] || ''
  return (
    <article className={`poster-card poster-card-format-${String(format.id || '').toLocaleLowerCase('pt-BR').replace(/_/g, '-')} ${inverted ? 'poster-card-inverted' : ''} ${paperStockMode ? 'poster-card-paper-stock' : ''} ${selected ? 'poster-card-selected' : ''}`} data-product-id={product.id} data-poster-theme={template.headerFooterStyle || ''} onClick={onSelect}>
      <div className="poster-card-layers">
        {badgeLabel ? <span className="poster-preview-badge">{badgeLabel}</span> : null}
        {!paperStockMode ? <div className={`ofertamatica-poster-background poster-frame-${template.headerFooterStyle || 'curva-simples'}`} aria-hidden="true">
          {template.headerImage ? (
            <div className="ofertamatica-custom-header">
              <img src={template.headerImage} alt="" />
            </div>
          ) : (
            <div className={`ofertamatica-offer-ribbon header-${template.headerStyle || 'retail'} ${headerLengthClass}`}><span className="ofertamatica-header-mark" aria-hidden="true"><i /><i /></span><b style={headerFitStyle(headerText)}>{headerText}</b>{economicSubheading ? <span className="bf-eco-subheading">{economicSubheading}</span> : null}</div>
          )}
          <div className="ofertamatica-inner-frame" />
          <div className="ofertamatica-footer-decoration" />
          <div className="ofertamatica-poster-signature">OFERTAMÁTICA</div>
        </div> : null}
        {showBackground && !paperStockMode ? <PosterBackground template={template} widthMm={format.widthMm / format.columns} heightMm={format.heightMm / format.rows} /> : null}
        {showLayoutDebug ? <div className="poster-safe-area" style={{ inset: `${template.safeArea}%` }} aria-hidden="true" /> : null}
        {!backgroundOnly && plan?.photo && safeProductImageSrc(product.imageDataUrl) ? (
          <div className="poster-product-photo" style={boxStyle(plan.photo.box)} data-photo-layout={template.photoLayout} aria-hidden="true">
            <img src={safeProductImageSrc(product.imageDataUrl)} alt="" decoding="async" />
          </div>
        ) : null}
        {!backgroundOnly ? <ContentBox plan={plan} box={plan?.content?.box || template.contentBox} showDebug={showLayoutDebug} editable={editable} onBoxPointerDown={onBoxPointerDown} /> : null}
        {!backgroundOnly ? <OfferMeta product={product} template={template} plan={plan} /> : null}
        {!backgroundOnly ? <PriceBox plan={plan} box={template.priceBox} showDebug={showLayoutDebug} editable={editable} onBoxPointerDown={onBoxPointerDown} showCurrency={template.showCurrency} /> : null}
        {!backgroundOnly ? extraBoxes.map((box) => (
          <div key={box.id}
            className={`free-extra-box ${selectedExtraId === box.id ? 'is-selected' : ''}`}
            style={{
              left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%`,
              color: box.color || '#111111', fontSize: `${box.fontSizeMm || 8}mm`,
              fontFamily: box.fontFamily || POSTER_DESCRIPTION_FONT,
            }}
            onPointerDown={editable ? (event) => onExtraPointerDown?.(box.id, 'move', event) : undefined}>
            <span>{box.text || ''}</span>
            {editable ? <button type="button" className="free-extra-handle" aria-label="Redimensionar texto" onPointerDown={(event) => onExtraPointerDown?.(box.id, 'resize', event)} /> : null}
          </div>
        )) : null}
        {template.storeLogo && !noFooterMode ? <div className="poster-store-logo"><img src={template.storeLogo} alt="" /></div> : null}
        {!noFooterMode && !backgroundOnly ? <OfferFooter template={template} /> : null}
      </div>
    </article>
  )
}
