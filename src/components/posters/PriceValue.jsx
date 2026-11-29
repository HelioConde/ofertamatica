import { splitPriceText } from '../../poster-engine/priceParts'

export default function PriceValue({ value, className = '' }) {
  const price = splitPriceText(value)
  if (!price.major) return <span className={`poster-price-value ${className}`.trim()}>{price.raw || ' '}</span>

  return (
    <span className={`poster-price-value ${className}`.trim()}>
      {price.prefix ? <span className="poster-price-currency">{price.prefix}</span> : null}
      <span className="poster-price-major">{price.major}</span>
      <span className="poster-price-separator">{price.separator}</span>
      <span className="poster-price-decimal">{price.cents}</span>
    </span>
  )
}
