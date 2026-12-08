import { ArrowRight, Check, FileText, Info } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import PageHeading from '../components/PageHeading.jsx'
import FileUploadPanel from '../components/FileUploadPanel.jsx'

function NewExtractionPage() {
  const workflow = useLocation().state?.workflow

  return (
    <div className="content-page">
      <PageHeading
        eyebrow="START A WORKFLOW"
        title="New Extraction"
        description="Upload a coordinate source document to begin."
        action={<span className="workflow-step"><span>01</span> Source document <i /> <span>02</span> Review <i /> <span>03</span> Export</span>}
      />

      <div className="workflow-disclaimer">
        <Info size={17} />
        <p>
          <strong>
            {workflow === 'capture'
              ? 'Camera capture.'
              : workflow === 'geobase'
                ? 'GeoBase preparation.'
                : 'Document upload.'}
          </strong>{' '}
          Documents are uploaded to the server's non-public storage directory. OCR, coordinate extraction, validation and GeoBase generation are not part of this milestone.
        </p>
      </div>

      <div className="extraction-layout">
        <FileUploadPanel />

        <aside className="surface-card workflow-aside">
          <div className="workflow-aside__icon"><FileText size={19} /></div>
          <p className="eyebrow">SUPPORTED SOURCES</p>
          <h2>Bring your coordinate list.</h2>
          <p>Upload a digital document or a clear photo of a printed survey sheet.</p>
          <div className="format-list">
            <span><Check size={14} />PDF document (.pdf)</span>
            <span><Check size={14} />Excel workbook (.xlsx, .xls)</span>
            <span><Check size={14} />Image (.jpg, .jpeg, .png)</span>
          </div>
          <div className="workflow-aside__help">
            <Info size={15} />
            <span><strong>For best results</strong> use a clear, upright image with the entire table visible.</span>
          </div>
        </aside>
      </div>

      <div className="extraction-next-step">
        <div>
          <span className="extraction-next-step__icon"><ArrowRight size={17} /></span>
          <span>
            <strong>After upload: document processing</strong>
            <small>Uploaded files are received and awaiting processing.</small>
          </span>
        </div>
        <span className="upload-awaiting-badge"><FileText size={14} /> Awaiting processing</span>
      </div>

      <p className="extraction-back-link"><Link to="/">Back to dashboard</Link></p>
    </div>
  )
}

export default NewExtractionPage
