import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileImage,
  Image,
  LoaderCircle,
  Minus,
  Plus,
  RotateCcw,
  ScanSearch,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'
import {
  formatBoundingBox,
  formatFileSize,
  PREPROCESSING_DEFAULTS,
  validatePreprocessingImage,
} from '../utils/preprocessingViewer.js'

const emptyMessage = 'Upload a JPEG or PNG document image to begin visual inspection.'

function getCropId(crop) {
  return crop.lineId ?? crop.rowId ?? crop.candidateId ?? crop.ruleId
}

function getDetectionMethodLabel(method) {
  if (method === 'adaptive_column_projection') return 'Adaptive local-background column projection'
  if (method === 'adaptive_local_background_projection') return 'Adaptive local-background projection'
  if (method === 'near_horizontal_projection') return 'Near-horizontal structural projection'
  if (method === 'horizontal_table_rules') return 'Horizontal table-rule boundaries'
  if (method === 'table_boundary_and_row_projection') return 'Table-boundary row projection'
  if (method === 'rule-masked_horizontal_projection') return 'Rule-masked horizontal projection'
  if (method === 'long_horizontal_run') return 'Long horizontal foreground run'
  return 'Horizontal pixel projection'
}

function getCropTypeLabel(crop) {
  if (crop.quality?.classification === 'likely_artifact'
    || crop.quality?.candidateClassification === 'likely_artifact') return 'LIKELY ARTIFACT · RETAINED'
  if (crop.kind === 'possible_table_row') return 'POSSIBLE TABLE ROW'
  if (crop.kind === 'low_confidence_candidate') return 'LOW-CONFIDENCE CANDIDATE'
  if (crop.kind === 'structural_rule') return 'STRUCTURAL RULE'
  return 'TEXT-LINE CANDIDATE'
}

function getCropTypeName(crop) {
  if (crop.quality?.classification === 'likely_artifact'
    || crop.quality?.candidateClassification === 'likely_artifact') return 'likely artifact candidate'
  if (crop.kind === 'possible_table_row') return 'possible table row'
  if (crop.kind === 'low_confidence_candidate') return 'low-confidence candidate'
  if (crop.kind === 'structural_rule') return 'structural rule'
  return 'text-line candidate'
}

async function calculateOriginalHash(file) {
  if (!file || !globalThis.crypto?.subtle) throw new Error('Secure browser hashing is unavailable.')
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function ImageViewer({ title, imageUrl, imageAlt, dimensions, selectedRegion, processedDimensions, emptyText }) {
  const [zoom, setZoom] = useState(1)
  const isOriginal = title === 'Original image'

  function changeZoom(amount) {
    setZoom((current) => Math.min(3, Math.max(0.5, Math.round((current + amount) * 100) / 100)))
  }

  return (
    <section className="preprocess-card preprocess-viewer">
      <div className="preprocess-viewer__heading">
        <div>
          <span className="preprocess-viewer__icon"><Image size={16} /></span>
          <div>
            <h2>{title}</h2>
            <small>{dimensions ? `${dimensions.width} × ${dimensions.height} px` : 'Waiting for an image'}</small>
          </div>
        </div>
        <div className="preprocess-zoom-controls" aria-label={`${title} zoom controls`}>
          <button type="button" aria-label={`Zoom out ${title.toLowerCase()}`} onClick={() => changeZoom(-0.25)} disabled={!imageUrl || zoom <= 0.5}>
            <Minus size={14} />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label={`Zoom in ${title.toLowerCase()}`} onClick={() => changeZoom(0.25)} disabled={!imageUrl || zoom >= 3}>
            <Plus size={14} />
          </button>
          <button type="button" onClick={() => setZoom(1)} disabled={!imageUrl}>Fit</button>
        </div>
      </div>
      <div className="preprocess-viewer__canvas">
        {imageUrl ? (
          <div className="preprocess-image-scroll">
            <div
              className="preprocess-image-stage"
              style={{ width: `${Math.max(zoom, 1) * 100}%` }}
            >
              <div
                className="preprocess-image-wrap"
                style={{ width: `${Math.min(zoom, 1) * 100}%` }}
              >
                <img src={imageUrl} alt={imageAlt} />
                {isOriginal && selectedRegion && processedDimensions && (
                  <svg
                    className="preprocess-bbox-overlay"
                    viewBox={`0 0 ${processedDimensions.width} ${processedDimensions.height}`}
                    preserveAspectRatio="none"
                    aria-label={`Selected region bounding box in original-image coordinates: ${formatBoundingBox(selectedRegion.sourceBoundingBox)}`}
                  >
                    <rect
                      x={selectedRegion.processedBoundingBox.left}
                      y={selectedRegion.processedBoundingBox.top}
                      width={selectedRegion.processedBoundingBox.width}
                      height={selectedRegion.processedBoundingBox.height}
                    />
                  </svg>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="preprocess-image-empty">
            <FileImage size={25} />
            <span>{emptyText}</span>
          </div>
        )}
      </div>
      <div className="preprocess-viewer__foot">
        {isOriginal
          ? <><span className="preprocess-dot preprocess-dot--gold" /> Original source, unchanged</>
          : <><span className="preprocess-dot preprocess-dot--blue" /> Enhanced PNG from preprocessing</>}
      </div>
    </section>
  )
}

function RegionCropPreview({ imageUrl, region, processedDimensions }) {
  if (!imageUrl || !region || !processedDimensions) return null
  const box = region.processedBoundingBox
  const imageWidth = (processedDimensions.width / box.width) * 100
  const imageLeft = (box.left / box.width) * 100
  const imageTop = (box.top / box.height) * 100

  return (
    <div
      className="preprocess-region-crop"
      style={{ aspectRatio: `${box.width} / ${box.height}` }}
      aria-label="Selected foreground region crop"
    >
      <img
        src={imageUrl}
        alt="Selected foreground region crop"
        style={{ width: `${imageWidth}%`, left: `-${imageLeft}%`, top: `-${imageTop}%` }}
      />
    </div>
  )
}

function PreprocessingDiagnostics({ diagnostics }) {
  if (!diagnostics) return null
  const projection = diagnostics.rowProjection ?? []
  const columnRegions = diagnostics.columnRegions ?? []
  const columnSplits = diagnostics.columnSplits ?? []
  const peak = Math.max(1, ...projection.map((row) => row.ink))
  const projectionPoints = projection.map((row, index) => {
    const x = projection.length < 2 ? 0 : (index / (projection.length - 1)) * 500
    const y = 88 - (row.ink / peak) * 78
    return `${x},${y}`
  }).join(' ')

  return (
    <section className="preprocess-card preprocess-diagnostics">
      <div className="preprocess-section-heading">
        <span className="preprocess-section-icon preprocess-section-icon--blue"><ScanSearch size={16} /></span>
        <div><h2>Segmentation diagnostics</h2><p>Threshold and projection evidence from this run; visual diagnostics do not identify text or coordinate records.</p></div>
      </div>
      <div className="preprocess-diagnostic-summary">
        <div><span>Foreground threshold</span><strong>
          {diagnostics.thresholdMethod === 'local_background_contrast'
            ? `Local background − ${diagnostics.localBackgroundOffset}; absolute cap ${diagnostics.threshold}`
            : `≤ ${diagnostics.threshold}`}
        </strong></div>
        <div><span>Minimum row ink</span><strong>{diagnostics.minimumInkPerRow ?? '—'} px</strong></div>
        <div><span>Projection rows</span><strong>{projection.length}</strong></div>
        <div><span>Grouped candidates</span><strong>{diagnostics.candidateGroups.length}</strong></div>
        <div><span>Rejected candidates</span><strong>{diagnostics.rejectedCandidates.length}</strong></div>
        {diagnostics.contentRegion && (
          <div className="preprocess-diagnostic-summary__wide">
            <span>Content bounds · original-image pixels</span>
            <strong>{formatBoundingBox(diagnostics.contentRegion.sourceBoundingBox)}</strong>
          </div>
        )}
      </div>
      <div className="preprocess-diagnostic-visuals">
        <figure>
          <figcaption>Thresholded foreground mask <small>Black pixels counted as foreground</small></figcaption>
          <img
            src={`data:image/png;base64,${diagnostics.masks.foregroundMask}`}
            alt="Binary mask showing foreground pixels detected by the configured threshold"
          />
        </figure>
        <figure>
          <figcaption>Structural-rule mask <small>Black pixels removed from the row projection</small></figcaption>
          <img
            src={`data:image/png;base64,${diagnostics.masks.structuralRuleMask}`}
            alt="Binary mask showing detected horizontal structural rules"
          />
        </figure>
        <figure className="preprocess-projection">
          <figcaption>Row projection <small>Foreground pixels per row after rule masking</small></figcaption>
          {projection.length ? (
            <svg viewBox="0 0 500 100" role="img" aria-label="Foreground pixel count by processed image row">
              <polyline points={projectionPoints} />
            </svg>
          ) : <p className="preprocess-muted">No foreground rows to plot.</p>}
        </figure>
      </div>
      <div className="preprocess-diagnostic-columns">
        <h3>Detected content regions · {columnRegions.length || 'not reported by this run'}</h3>
        {columnRegions.map((column) => (
          <div className="preprocess-diagnostic-entry" key={column.columnId}>
            <strong>{column.columnId} · {column.lineBandCount} line bands</strong>
            <span>Original-image bounds: {formatBoundingBox(column.sourceBoundingBox)}</span>
          </div>
        ))}
        {columnSplits.length > 0 && (
          <p>Split only where a persistent low-ink gutter had repeated line activity on both sides.</p>
        )}
      </div>
      <div className="preprocess-diagnostic-lists">
        <div>
          <h3>Candidate groups</h3>
          {diagnostics.candidateGroups.length ? diagnostics.candidateGroups.map((candidate) => (
            <div className="preprocess-diagnostic-entry" key={candidate.candidateId}>
              <strong>{candidate.candidateId} · {candidate.disposition.replaceAll('_', ' ')}</strong>
              <span>Original-image bounds: {formatBoundingBox(candidate.sourceBoundingBox)} · {candidate.activeRows} active rows</span>
              {candidate.quality.reasons.length > 0 && <span>Assessment: {candidate.quality.reasons.join('; ')}</span>}
            </div>
          )) : <p className="preprocess-muted">No grouped row candidates.</p>}
        </div>
        <div>
          <h3>Rejected candidates</h3>
          {diagnostics.rejectedCandidates.length ? diagnostics.rejectedCandidates.map((candidate, index) => (
            <div className="preprocess-diagnostic-entry" key={`${candidate.group}-${index}`}>
              <strong>Group {candidate.group}</strong>
              <span>{candidate.reason}</span>
            </div>
          )) : <p className="preprocess-muted">No candidates were rejected after grouping.</p>}
        </div>
      </div>
    </section>
  )
}

function PreprocessingPage() {
  const fileInputRef = useRef(null)
  const originalUrlRef = useRef('')
  const [file, setFile] = useState(null)
  const [originalUrl, setOriginalUrl] = useState('')
  const [result, setResult] = useState(null)
  const [settings, setSettings] = useState(PREPROCESSING_DEFAULTS)
  const [error, setError] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [selectedRegionId, setSelectedRegionId] = useState('')
  const [selectedCropId, setSelectedCropId] = useState('')
  const [enlargedCrop, setEnlargedCrop] = useState(null)
  const [mobileViewer, setMobileViewer] = useState('original')
  const requestIdRef = useRef(0)
  const [hashUnavailable, setHashUnavailable] = useState(false)

  const selectedRegion = result?.regions.find((region) => region.regionId === selectedRegionId)
    ?? result?.regions[0]
  const crops = result
    ? [
      ...result.lines,
      ...result.lowConfidenceCandidates,
      ...result.rows,
      ...result.structuralRules,
    ]
    : []
  const likelyArtifactCount = result
    ? [...result.lowConfidenceCandidates, ...result.rows].filter((candidate) => (
      candidate.quality?.classification === 'likely_artifact'
      || candidate.quality?.candidateClassification === 'likely_artifact'
    )).length
    : 0
  const lowConfidenceCount = result?.lowConfidenceCandidates.filter(
    (candidate) => candidate.quality?.classification === 'low_confidence',
  ).length ?? 0
  const selectedCrop = crops.find((crop) => getCropId(crop) === selectedCropId) ?? crops[0]
  const enhancedUrl = useMemo(() => {
    if (!result?.enhancedImage) return ''
    return `data:${result.enhancedImage.mimeType};base64,${result.enhancedImage.data}`
  }, [result])

  useEffect(() => () => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current)
  }, [])

  async function processImage(imageFile, imageSettings) {
    const requestId = ++requestIdRef.current
    setIsProcessing(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', imageFile)
      Object.entries(imageSettings).forEach(([key, value]) => formData.append(key, String(value)))
      const response = await fetch('/api/developer/preprocessing', { method: 'POST', body: formData })
      const body = await response.json()
      if (!response.ok || !body.success) {
        throw new Error(body.error?.message ?? 'Image preprocessing failed. Try another image or adjust the settings.')
      }
      if (requestId !== requestIdRef.current) return
      setResult(body.data)
      setSelectedRegionId(body.data.regions[0]?.regionId ?? '')
      setSelectedCropId(getCropId(
        body.data.lines[0]
        ?? body.data.lowConfidenceCandidates[0]
        ?? body.data.rows[0]
        ?? body.data.structuralRules[0]
        ?? {},
      ) || '')
    } catch (processingError) {
      if (requestId === requestIdRef.current) {
        setResult(null)
        setError(processingError.message || 'The preprocessing service could not be reached.')
      }
    } finally {
      if (requestId === requestIdRef.current) setIsProcessing(false)
    }
  }

  function acceptImage(candidate) {
    if (!candidate) return
    const validationMessage = validatePreprocessingImage(candidate)
    if (validationMessage) {
      setError(validationMessage)
      return
    }

    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current)
    const previewUrl = URL.createObjectURL(candidate)
    originalUrlRef.current = previewUrl
    setFile(candidate)
    setClientHash('')
    setHashUnavailable(false)
    setOriginalUrl(previewUrl)
    setResult(null)
    setSelectedRegionId('')
    setSelectedCropId('')
    setEnlargedCrop(null)
    setError('')
    processImage(candidate, settings)
  }

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  async function reprocessImage() {
    if (file && !isProcessing) await processImage(file, settings)
  }

  async function resetSettings() {
    setSettings(PREPROCESSING_DEFAULTS)
    if (file && !isProcessing) await processImage(file, PREPROCESSING_DEFAULTS)
  }

  const [clientHash, setClientHash] = useState('')
  useEffect(() => {
    let active = true
    if (!file) return () => { active = false }
    calculateOriginalHash(file).then((hash) => {
      if (active) setClientHash(hash)
    }).catch(() => {
      if (active) setHashUnavailable(true)
    })
    return () => { active = false }
  }, [file])

  const hashMatches = Boolean(result?.source.sha256 && clientHash && result.source.sha256 === clientHash)

  return (
    <div className="content-page preprocessing-page">
      <PageHeading
        eyebrow="DEVELOPER QUALITY ASSURANCE"
        title="Preprocessing Laboratory"
        description="Inspect, compare and validate document image preparation before OCR integration."
        action={<span className="preprocess-lab-badge"><ScanSearch size={14} /> Visual testing only</span>}
      />

      <section
        className={`preprocess-upload-card${isDragging ? ' preprocess-upload-card--dragging' : ''}`}
        onDragEnter={(event) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setIsDragging(false)
          acceptImage(event.dataTransfer.files[0])
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          className="sr-only"
          aria-label="Upload a test image"
          onChange={(event) => {
            acceptImage(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <div className="preprocess-upload-card__icon"><Upload size={19} /></div>
        <div className="preprocess-upload-card__copy">
          <strong>{file ? file.name : 'Add a test image'}</strong>
          <span>{file
            ? `${formatFileSize(file.size)} · ${result?.source.format?.toUpperCase() ?? 'Reading image details'}${result ? ` · ${result.source.width} × ${result.source.height} px` : ''}`
            : 'Drop a JPEG or PNG here, or browse to choose a local image.'}</span>
          <small>Maximum 25 MB · Processed in memory; no benchmark or upload copy is stored.</small>
        </div>
        <button type="button" className="button button--primary" onClick={() => fileInputRef.current?.click()} disabled={isProcessing}>
          <Upload size={15} /> Browse image
        </button>
        {file && (
          <span className={`preprocess-status${isProcessing ? ' preprocess-status--working' : result ? ' preprocess-status--ready' : ''}`} role="status">
            {isProcessing ? <><LoaderCircle size={14} className="preprocess-spinner" /> Processing</>
              : result ? <><Check size={14} /> Ready to inspect</>
                : 'Waiting to process'}
          </span>
        )}
      </section>
      {error && <div className="preprocess-error" role="alert"><AlertTriangle size={17} /> <span>{error}</span></div>}

      <div className="preprocess-workbench">
        <section className="preprocess-card preprocess-controls">
          <div className="preprocess-section-heading">
            <span className="preprocess-section-icon"><SlidersHorizontal size={16} /></span>
            <div><h2>Processing controls</h2><p>Only options supported by the current preprocessor.</p></div>
          </div>
          <div className="preprocess-control-grid">
            <label>
              <span>Maximum width <small>px</small></span>
              <input aria-label="Maximum width" type="number" min="1" max="10000" step="100" value={settings.maxWidth} onChange={(event) => updateSetting('maxWidth', Number(event.target.value))} />
            </label>
            <label>
              <span>Maximum height <small>px</small></span>
              <input aria-label="Maximum height" type="number" min="1" max="10000" step="100" value={settings.maxHeight} onChange={(event) => updateSetting('maxHeight', Number(event.target.value))} />
            </label>
            <label>
              <span>Brightness <strong>{settings.brightness.toFixed(2)}</strong></span>
              <input aria-label="Brightness" type="range" min="0.5" max="1.5" step="0.05" value={settings.brightness} onChange={(event) => updateSetting('brightness', Number(event.target.value))} />
            </label>
            <label>
              <span>Contrast <strong>{settings.contrast.toFixed(2)}</strong></span>
              <input aria-label="Contrast" type="range" min="0.5" max="2" step="0.05" value={settings.contrast} onChange={(event) => updateSetting('contrast', Number(event.target.value))} />
            </label>
          </div>
          <div className="preprocess-toggle-row">
            <label><span><strong>Grayscale</strong><small>Convert pixels to monochrome.</small></span><input type="checkbox" checked={settings.grayscale} onChange={(event) => updateSetting('grayscale', event.target.checked)} /></label>
            <label className="preprocess-denoise-toggle"><span><strong>Median denoising</strong><small>3 × 3 median filter; off by default.</small></span><input type="checkbox" checked={settings.denoise} onChange={(event) => updateSetting('denoise', event.target.checked)} /></label>
          </div>
          {settings.denoise && (
            <div className="preprocess-warning" role="status">
              <AlertTriangle size={16} />
              <span>Denoising may erase small marks, decimal points and minus signs. Compare the enhanced image with the original before drawing conclusions.</span>
            </div>
          )}
          <div className="preprocess-control-actions">
            <button type="button" className="button button--primary" onClick={reprocessImage} disabled={!file || isProcessing}>
              {isProcessing ? <><LoaderCircle size={15} className="preprocess-spinner" /> Processing</> : <><RotateCcw size={15} /> Reprocess image</>}
            </button>
            <button type="button" className="button button--subtle" onClick={resetSettings} disabled={!file || isProcessing}>Reset defaults</button>
          </div>
        </section>

        <section className="preprocess-card preprocess-file-summary">
          <div className="preprocess-section-heading">
            <span className="preprocess-section-icon preprocess-section-icon--blue"><CircleHelp size={16} /></span>
            <div><h2>Source integrity</h2><p>Original image is kept in the browser as-is.</p></div>
          </div>
          <dl>
            <div><dt>File</dt><dd title={file?.name}>{file?.name ?? 'No file selected'}</dd></div>
            <div><dt>Image size</dt><dd>{result ? `${result.source.width} × ${result.source.height} px` : '—'}</dd></div>
            <div><dt>Format</dt><dd>{result?.source.format?.toUpperCase() ?? '—'}</dd></div>
            <div><dt>Original SHA-256</dt><dd className="preprocess-hash" title={result?.source.sha256 ?? '—'}>{result?.source.sha256 ?? '—'}</dd></div>
            <div><dt>Byte comparison</dt><dd className={hashMatches ? 'preprocess-match' : ''}>{!file ? 'No file selected' : hashMatches ? 'Browser and server hashes match' : result && clientHash ? 'Hash mismatch' : hashUnavailable ? 'Hash verification unavailable' : 'Checking file hash…'}</dd></div>
          </dl>
        </section>
      </div>

      <div className="preprocess-comparison-toolbar">
        <div><h2>Image comparison</h2><p>Zoom independently to inspect fine marks without modifying the source image.</p></div>
        <div className="preprocess-mobile-tabs" role="tablist" aria-label="Image comparison view">
          <button type="button" role="tab" aria-selected={mobileViewer === 'original'} onClick={() => setMobileViewer('original')}>Original</button>
          <button type="button" role="tab" aria-selected={mobileViewer === 'enhanced'} onClick={() => setMobileViewer('enhanced')}>Enhanced</button>
        </div>
      </div>
      <div className={`preprocess-viewer-grid preprocess-viewer-grid--${mobileViewer}`}>
        <ImageViewer
          title="Original image"
          imageUrl={originalUrl}
          imageAlt={file ? `Unchanged original image ${file.name}` : 'Original image preview'}
          dimensions={result?.source}
          selectedRegion={selectedRegion}
          processedDimensions={result?.processed}
          emptyText={emptyMessage}
        />
        <ImageViewer
          title="Enhanced image"
          imageUrl={enhancedUrl}
          imageAlt="Enhanced image returned by preprocessing"
          dimensions={result?.processed}
          selectedRegion={null}
          processedDimensions={result?.processed}
          emptyText="The enhanced image will appear here after processing."
        />
      </div>

      <section className="preprocess-card preprocess-regions">
        <div className="preprocess-section-heading">
          <span className="preprocess-section-icon"><ScanSearch size={16} /></span>
          <div><h2>Detected regions & candidates</h2><p>Separate heuristic detections for visual QA; none are confirmed coordinate records.</p></div>
          {result && <div className="preprocess-counts">
            <span>{result.regions.length} foreground regions</span>
            <span>{result.lines.length} text-line candidates</span>
            <span>{result.rows.length} possible table rows</span>
            <span>{result.structuralRules.length} structural rules</span>
            <span>{lowConfidenceCount} low-confidence candidates</span>
            <span>{likelyArtifactCount} likely artifacts (retained for review)</span>
          </div>}
        </div>
        {!result ? (
          <div className="preprocess-empty-state"><ScanSearch size={20} /><span>{emptyMessage}</span></div>
        ) : result.regions.length === 0 && crops.length === 0 ? (
          <div className="preprocess-empty-state"><ScanSearch size={20} /><span>No foreground regions, text-line candidates, possible table rows or structural rules were detected at the current settings.</span></div>
        ) : (
          <div className="preprocess-region-layout">
            <div className="preprocess-region-list">
              <h3>Foreground regions</h3>
              {result.regions.length === 0 && <p className="preprocess-muted">No foreground region detected.</p>}
              {result.regions.map((region, index) => (
                <button
                  type="button"
                  key={region.regionId}
                  className={`preprocess-region-item${region.regionId === selectedRegion?.regionId ? ' preprocess-region-item--selected' : ''}`}
                  onClick={() => setSelectedRegionId(region.regionId)}
                  aria-pressed={region.regionId === selectedRegion?.regionId}
                >
                  <span className="preprocess-region-item__index">{String(index + 1).padStart(2, '0')}</span>
                  <span><strong>{region.kind.replaceAll('_', ' ')}</strong><small>Page {region.sourcePage} · {region.sourceBoundingBox.width} × {region.sourceBoundingBox.height} px</small></span>
                  <ChevronRight size={15} />
                </button>
              ))}
              {result.possibleTables.map((group) => (
                <div className="preprocess-heuristic-note" key={group.tableId}>
                  <AlertTriangle size={15} />
                  <span>{group.lineIds.length} text-line candidates may form a repeated-row group. Heuristic only (left-edge spread {Math.round(group.alignmentSpread * 100)}%).</span>
                </div>
              ))}
            </div>
            <div className="preprocess-region-detail">
              {selectedRegion ? (
                <>
                  <div className="preprocess-region-detail__crop">
                    <RegionCropPreview imageUrl={enhancedUrl} region={selectedRegion} processedDimensions={result.processed} />
                  </div>
                  <div className="preprocess-bbox-details">
                    <div><span>Original-image bounding box</span><strong>{formatBoundingBox(selectedRegion.sourceBoundingBox)}</strong></div>
                    <div><span>Crop size</span><strong>{selectedRegion.sourceBoundingBox.width} × {selectedRegion.sourceBoundingBox.height} px</strong></div>
                    <div><span>Coordinate space</span><strong>Original image pixels · page {selectedRegion.sourcePage}</strong></div>
                  </div>
                </>
              ) : (
                <div className="preprocess-empty-state"><span>Select a detected region to inspect its bounds.</span></div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="preprocess-card preprocess-crops">
        <div className="preprocess-section-heading">
          <span className="preprocess-section-icon preprocess-section-icon--green"><FileImage size={16} /></span>
          <div><h2>Text, row & structural candidates</h2><p>Each crop shows its heuristic class, quality indicators, detection method and original-image bounds.</p></div>
          {result && <span className="preprocess-count-pill">{crops.length} total crops</span>}
        </div>
        {crops.length ? (
          <div className="preprocess-crop-grid">
            {crops.map((crop, index) => (
              <button
                type="button"
                className={`preprocess-crop-card${getCropId(crop) === getCropId(selectedCrop ?? {}) ? ' preprocess-crop-card--selected' : ''}`}
                key={getCropId(crop)}
                onClick={() => {
                  setSelectedCropId(getCropId(crop))
                  setEnlargedCrop(crop)
                }}
              >
                <span className="preprocess-crop-card__image"><img src={`data:${crop.mimeType};base64,${crop.data}`} alt={`${getCropTypeName(crop)} ${index + 1}`} /></span>
                <span className={`preprocess-crop-card__kind preprocess-crop-card__kind--${crop.kind}${crop.quality?.classification === 'likely_artifact' || crop.quality?.candidateClassification === 'likely_artifact' ? ' preprocess-crop-card__kind--artifact' : ''}`}>{getCropTypeLabel(crop)}</span>
                <span className="preprocess-crop-card__title"><strong>Crop {String(index + 1).padStart(2, '0')}</strong><small>Page {crop.sourcePage} · {crop.width} × {crop.height} px</small></span>
                <span className="preprocess-crop-card__method">{getDetectionMethodLabel(crop.detectionMethod)}</span>
                {crop.quality && (
                  <span className="preprocess-crop-card__quality">
                    {crop.quality.inkPixels !== undefined
                      ? `${crop.quality.inkPixels} ink px · ${crop.quality.connectedComponents} components · ${(crop.quality.inkDensity * 100).toFixed(1)}% density · ${(crop.quality.strongLocalContrastRatio * 100).toFixed(1)}% strong local contrast · ${(crop.quality.rowCoverage * 100).toFixed(0)}% row span · ${(crop.quality.columnCoverage * 100).toFixed(0)}% column span · ${(crop.quality.largestComponentRatio * 100).toFixed(0)}% largest component`
                      : `${crop.quality.thickness}px thick · ${(crop.quality.horizontalCoverage * 100).toFixed(1)}% horizontal span`}
                    {crop.quality.reasons?.length > 0 && ` · ${crop.quality.reasons.join('; ')}`}
                  </span>
                )}
                <span className="preprocess-crop-card__bounds">{formatBoundingBox(crop.sourceBoundingBox)}</span>
                <span className="preprocess-crop-card__inspect">Enlarge crop <Plus size={13} /></span>
              </button>
            ))}
          </div>
        ) : (
          <div className="preprocess-empty-state"><Image size={20} /><span>{result ? 'No text-line, row, structural-rule or low-confidence crops are available. Adjust preprocessing and run again.' : emptyMessage}</span></div>
        )}
        {selectedCrop && (
          <div className="preprocess-selected-line" aria-live="polite">
            <Check size={14} /><span>Selected {getCropTypeName(selectedCrop)} source location: page {selectedCrop.sourcePage}, original pixels — {formatBoundingBox(selectedCrop.sourceBoundingBox)}</span>
          </div>
        )}
      </section>

      {result && <PreprocessingDiagnostics diagnostics={result.diagnostics} />}

      <section className="preprocess-card preprocess-metadata">
        <div className="preprocess-section-heading">
          <span className="preprocess-section-icon preprocess-section-icon--blue"><ChevronDown size={16} /></span>
          <div><h2>Processing metadata</h2><p>Values reported by the preprocessing response.</p></div>
        </div>
        {!result ? (
          <div className="preprocess-empty-state"><span>{emptyMessage}</span></div>
        ) : (
          <div className="preprocess-metadata-grid">
            <div><span>Original dimensions</span><strong>{result.source.width} × {result.source.height} px</strong></div>
            <div><span>Processed dimensions</span><strong>{result.processed.width} × {result.processed.height} px</strong></div>
            <div><span>Image orientation</span><strong>{result.processed.orientationCorrected ? `Corrected (EXIF ${result.source.orientation})` : 'No correction required'}</strong></div>
            <div><span>Detected regions</span><strong>{result.regions.length}</strong></div>
            <div><span>Text-line candidates</span><strong>{result.lines.length}</strong></div>
            <div><span>Possible table rows</span><strong>{result.rows.length}</strong></div>
            <div><span>Structural rules</span><strong>{result.structuralRules.length}</strong></div>
            <div><span>Low-confidence candidates</span><strong>{lowConfidenceCount}</strong></div>
            <div><span>Likely artifacts (retained)</span><strong>{likelyArtifactCount}</strong></div>
            <div className="preprocess-metadata-wide"><span>Applied transformations</span><strong>{result.transformations.length ? result.transformations.join(' · ') : 'None beyond image decoding and PNG output'}</strong></div>
            <div className="preprocess-metadata-wide"><span>Original SHA-256</span><strong className="preprocess-hash">{result.source.sha256}</strong></div>
            <div className="preprocess-metadata-wide"><span>Warnings</span>
              {result.warnings.length
                ? <ul>{result.warnings.map((warning, index) => <li key={`${index}-${warning}`}>{warning}</li>)}</ul>
                : <strong>No processing warnings reported.</strong>}
            </div>
          </div>
        )}
        <p className="preprocess-metadata-footnote">Processing duration is not reported by the current preprocessing module.</p>
      </section>

      {enlargedCrop && (
        <div className="preprocess-modal-backdrop" role="presentation" onClick={() => setEnlargedCrop(null)}>
          <section className="preprocess-modal" role="dialog" aria-modal="true" aria-labelledby="preprocess-modal-title" onClick={(event) => event.stopPropagation()}>
            <div className="preprocess-modal__heading">
              <div><h2 id="preprocess-modal-title">{getCropTypeName(enlargedCrop)}</h2><p>Page {enlargedCrop.sourcePage} · {enlargedCrop.width} × {enlargedCrop.height} px · {getDetectionMethodLabel(enlargedCrop.detectionMethod)}</p></div>
              <button type="button" className="icon-button" aria-label="Close crop inspection" onClick={() => setEnlargedCrop(null)}><X size={18} /></button>
            </div>
            <div className="preprocess-modal__image"><img src={`data:${enlargedCrop.mimeType};base64,${enlargedCrop.data}`} alt={`Enlarged crop from page ${enlargedCrop.sourcePage}`} /></div>
            <p className="preprocess-modal__bounds">Original-image bounding box: {formatBoundingBox(enlargedCrop.sourceBoundingBox)}</p>
            <div className="preprocess-modal__actions">
              <button type="button" className="button button--subtle" onClick={() => {
                const currentIndex = crops.findIndex((crop) => getCropId(crop) === getCropId(enlargedCrop))
                const previous = crops[Math.max(0, currentIndex - 1)]
                setEnlargedCrop(previous)
                setSelectedCropId(getCropId(previous))
              }} disabled={getCropId(crops[0] ?? {}) === getCropId(enlargedCrop)}><ChevronLeft size={15} /> Previous crop</button>
              <button type="button" className="button button--primary" onClick={() => {
                const currentIndex = crops.findIndex((crop) => getCropId(crop) === getCropId(enlargedCrop))
                const next = crops[Math.min(crops.length - 1, currentIndex + 1)]
                setEnlargedCrop(next)
                setSelectedCropId(getCropId(next))
              }} disabled={getCropId(crops[crops.length - 1] ?? {}) === getCropId(enlargedCrop)}>Next crop <ChevronRight size={15} /></button>
            </div>
          </section>
        </div>
      )}
      <p className="preprocess-page-note"><AlertTriangle size={14} /> Text, row and rule classes are transparent image heuristics, not verified table rows or coordinate records. Quality indicators are not OCR confidence. No OCR or handwriting recognition is performed.</p>
    </div>
  )
}

export default PreprocessingPage
