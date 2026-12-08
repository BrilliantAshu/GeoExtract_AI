import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Check,
  FileImage,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  ACCEPTED_UPLOAD_TYPES,
  getUploadFileType,
  MAX_UPLOAD_FILE_SIZE,
  MAX_UPLOAD_FILES,
  validateUploadFile,
} from '../utils/uploadFileValidation.js'

function formatFileSize(size) {
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

function getFileIcon(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (extension === 'xls' || extension === 'xlsx') return FileSpreadsheet
  if (['jpg', 'jpeg', 'png'].includes(extension)) return FileImage
  return FileText
}

function FileUploadPanel() {
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const nextIdRef = useRef(0)
  const currentFilesRef = useRef([])
  const [files, setFiles] = useState([])
  const [receivedFiles, setReceivedFiles] = useState([])
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  useEffect(() => {
    currentFilesRef.current = files
  }, [files])

  useEffect(() => () => {
    currentFilesRef.current.forEach((file) => {
      if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
    })
  }, [])

  function addFiles(fileList) {
    const incomingFiles = Array.from(fileList ?? [])
    if (!incomingFiles.length) return

    const acceptedFiles = []
    const errors = []
    const availableSlots = MAX_UPLOAD_FILES - files.length
    let fileLimitReached = false

    incomingFiles.forEach((file) => {
      const validationMessage = validateUploadFile(file)
      if (validationMessage) {
        errors.push(validationMessage)
        return
      }

      if (acceptedFiles.length >= availableSlots) {
        if (!fileLimitReached) {
          errors.push(`You can upload up to ${MAX_UPLOAD_FILES} files at a time.`)
          fileLimitReached = true
        }
        return
      }

      const extension = file.name.split('.').pop()?.toLowerCase()
      acceptedFiles.push({
        id: nextIdRef.current++,
        file,
        fileType: getUploadFileType(file),
        previewUrl: ['pdf', 'jpg', 'jpeg', 'png'].includes(extension)
          ? URL.createObjectURL(file)
          : '',
      })
    })

    if (acceptedFiles.length) {
      setFiles((currentFiles) => [...currentFiles, ...acceptedFiles])
      setError('')
      setProgress(0)
    }

    if (errors.length) setError(errors.join(' '))
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  function removeFile(fileToRemove) {
    if (fileToRemove.previewUrl) URL.revokeObjectURL(fileToRemove.previewUrl)
    setFiles((currentFiles) => currentFiles.filter((file) => file.id !== fileToRemove.id))
    setError('')
  }

  function uploadFiles() {
    const filesToUpload = files
    if (!filesToUpload.length || isUploading) return

    setIsUploading(true)
    setError('')
    setProgress(0)

    const request = new XMLHttpRequest()
    request.open('POST', '/api/uploads')
    request.responseType = 'json'

    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        setProgress(Math.round((event.loaded / event.total) * 100))
      }
    })

    request.addEventListener('load', () => {
      const response = request.response
      if (request.status < 200 || request.status >= 300 || !response?.success) {
        setError(response?.error?.message ?? 'The upload could not be completed. Please try again.')
        setIsUploading(false)
        return
      }

      const uploaded = response.data?.files
      if (!Array.isArray(uploaded) || uploaded.length !== filesToUpload.length) {
        setError('The server returned an unexpected upload response. Please contact support.')
        setIsUploading(false)
        return
      }

      setReceivedFiles((currentFiles) => [...currentFiles, ...uploaded])
      filesToUpload.forEach((entry) => {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl)
      })
      setFiles([])
      setProgress(100)
      setIsUploading(false)
    })

    request.addEventListener('error', () => {
      setError('Could not reach the upload service. Check your connection and try again.')
      setIsUploading(false)
    })

    request.addEventListener('abort', () => {
      setError('The upload was cancelled.')
      setIsUploading(false)
    })

    const formData = new FormData()
    filesToUpload.forEach(({ file }) => formData.append('files', file))
    request.send(formData)
  }

  const previewFile = files.find((entry) =>
    ['pdf', 'jpg', 'jpeg', 'png'].includes(entry.file.name.split('.').pop()?.toLowerCase()),
  )

  return (
    <section className="surface-card upload-card">
      <div className="upload-card__heading">
        <span className="upload-card__step">01</span>
        <span><strong>Select your documents</strong><small>PDF, Excel workbook or image file.</small></span>
      </div>

      <button
        type="button"
        className={`dropzone${isDragging ? ' dropzone--dragging' : ''}`}
        onClick={() => fileInputRef.current?.click()}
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
          addFiles(event.dataTransfer.files)
        }}
      >
        <span className="dropzone__icon"><Upload size={23} /></span>
        <strong>Drop your files here, or <span>browse files</span></strong>
        <small>PDF, XLSX, XLS, JPG, JPEG or PNG <i /> Up to 25 MB per file</small>
      </button>
      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        accept={ACCEPTED_UPLOAD_TYPES}
        multiple
        onChange={(event) => addFiles(event.target.files)}
      />
      <input
        ref={cameraInputRef}
        className="sr-only"
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        capture="environment"
        onChange={(event) => addFiles(event.target.files)}
      />

      <div className="upload-actions">
        <button
          type="button"
          className="button button--primary upload-browse-button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading || files.length >= MAX_UPLOAD_FILES}
        >
          <Upload size={15} /> Browse Files
        </button>
        <button
          type="button"
          className="button button--subtle upload-camera-button"
          onClick={() => cameraInputRef.current?.click()}
          disabled={isUploading || files.length >= MAX_UPLOAD_FILES}
        >
          <Camera size={15} /> Take a photo
        </button>
        <span>Up to {MAX_UPLOAD_FILES} files per upload</span>
      </div>

      {error && <p className="form-message form-message--error" role="alert">{error}</p>}

      {files.length > 0 && (
        <div className="upload-file-list" aria-label="Selected files">
          {files.map((entry) => {
            const Icon = getFileIcon(entry.file)
            return (
              <div className="selected-file" key={entry.id}>
                <span className="selected-file__icon"><Icon size={18} /></span>
                <span className="selected-file__details">
                  <strong title={entry.file.name}>{entry.file.name}</strong>
                  <small>{formatFileSize(entry.file.size)} · {entry.fileType.label}</small>
                </span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove ${entry.file.name}`}
                  onClick={() => removeFile(entry)}
                  disabled={isUploading}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {previewFile && (
        <div className="upload-preview">
          <p>Local preview <span>{previewFile.file.name}</span></p>
          {previewFile.file.type === 'application/pdf'
            ? <iframe src={previewFile.previewUrl} title={`Preview of ${previewFile.file.name}`} />
            : <img src={previewFile.previewUrl} alt={`Preview of ${previewFile.file.name}`} />}
        </div>
      )}

      {isUploading && (
        <div className="upload-progress" role="status" aria-live="polite">
          <div className="upload-progress__label"><span>Uploading documents</span><strong>{progress}%</strong></div>
          <progress value={progress} max="100" aria-label="Upload progress" />
        </div>
      )}

      {files.length > 0 && (
        <button
          type="button"
          className="button button--primary upload-submit-button"
          onClick={uploadFiles}
          disabled={isUploading}
        >
          {isUploading
            ? <><LoaderCircle size={16} className="upload-spinner" /> Uploading...</>
            : <>Upload {files.length} {files.length === 1 ? 'document' : 'documents'} <Upload size={16} /></>}
        </button>
      )}

      {receivedFiles.length > 0 && (
        <div className="upload-received" role="status" aria-live="polite">
          <div className="upload-received__heading"><Check size={17} /><strong>Document received — awaiting processing</strong></div>
          <p>Your upload reached the server. No coordinates have been extracted or processed.</p>
          <ul>
            {receivedFiles.map((file) => (
              <li key={file.id}>{file.originalName} <span>{formatFileSize(file.size)}</span></li>
            ))}
          </ul>
        </div>
      )}

      <div className="upload-card__footer">
        <span><Check size={14} /> Files stored outside the public web directory</span>
        <span>Maximum {formatFileSize(MAX_UPLOAD_FILE_SIZE)} per file</span>
      </div>
    </section>
  )
}

export default FileUploadPanel
