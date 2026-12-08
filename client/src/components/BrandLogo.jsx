import { assets } from '../config/assets.js'

function BrandLogo({ compact = false }) {
  return (
    <div className={`brand-lockup${compact ? ' brand-lockup--compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <img src={assets.logo} alt="" width="24" height="24" />
        <span className="brand-mark__dot" />
      </span>
      {!compact && (
        <span className="brand-wordmark">
          <span className="brand-name">
            GeoExtract<span> AI</span>
          </span>
          <span className="brand-tagline">From Document to Coordinates</span>
        </span>
      )}
    </div>
  )
}

export default BrandLogo
