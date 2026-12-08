import { FileText, Map, MoveUpRight } from 'lucide-react'
import { assetAltText, assets } from '../config/assets.js'

function AssetFrame({ kind = 'hero', projectId, className = '' }) {
  const image = kind === 'hero' ? assets.hero : assets.projects[projectId]
  const alt = kind === 'hero' ? assetAltText.hero : assetAltText.project

  return (
    <div className={`asset-frame asset-frame--${kind} ${className}`}>
      {image ? (
        <img src={image} alt={alt} loading="lazy" />
      ) : (
        <div className={`asset-placeholder asset-placeholder--${kind}`} aria-label={alt} role="img">
          <div className="asset-grid" aria-hidden="true" />
          {kind === 'hero' ? (
            <div className="survey-art" aria-hidden="true">
              <span className="survey-art__axis survey-art__axis--x">E</span>
              <span className="survey-art__axis survey-art__axis--y">N</span>
              <span className="survey-art__point survey-art__point--one">P01</span>
              <span className="survey-art__point survey-art__point--two">P08</span>
              <span className="survey-art__point survey-art__point--three">P12</span>
              <svg className="survey-art__route" viewBox="0 0 360 190" fill="none">
                <path d="M56 133 119 95l65 22 51-65 77 25" />
              </svg>
              <div className="survey-art__sheet">
                <div className="survey-art__sheet-heading"><FileText size={14} /> FIELD NOTES</div>
                <span>POINT&nbsp;&nbsp;&nbsp; X&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Y</span>
                <span>P01&nbsp;&nbsp;&nbsp; 532.08&nbsp;&nbsp; 418.71</span>
                <span>P08&nbsp;&nbsp;&nbsp; 544.36&nbsp;&nbsp; 426.52</span>
                <span>P12&nbsp;&nbsp;&nbsp; 551.90&nbsp;&nbsp; 412.28</span>
              </div>
              <div className="survey-art__label"><Map size={14} /> COORDINATE PLAN <MoveUpRight size={13} /></div>
            </div>
          ) : (
            <div className="project-art" aria-hidden="true">
              <span className="project-art__contour project-art__contour--one" />
              <span className="project-art__contour project-art__contour--two" />
              <span className="project-art__contour project-art__contour--three" />
              <span className="project-art__marker project-art__marker--one" />
              <span className="project-art__marker project-art__marker--two" />
              <span className="project-art__marker project-art__marker--three" />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default AssetFrame
