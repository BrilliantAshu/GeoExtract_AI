# Document uploads

`POST /api/uploads` accepts multipart form data with one or more files under the `files` field.

- Formats: PDF, XLSX, XLS, JPG/JPEG and PNG.
- Limit: 25 MB per file, up to 5 files per request.
- Success: `201` with received file metadata and `awaiting_processing` status.
- Errors: structured JSON with an error code and message.
- Storage: `server/uploads/`, outside Express static serving; files are assigned UUID-based names.

`POST /api/uploads/:id/read` reads a previously uploaded document. Excel responses include sheets, raw/display cell values, candidate columns and normalized records. PDF responses include page text and candidate rows; PDFs with no embedded text are flagged for OCR. Image responses prepare the image bytes and indicate that an OCR provider is required. Candidate X/Y/Z fields remain unset until a mapping is explicitly confirmed.

The readers use `@e965/xlsx` for XLSX/XLS and `pdf-parse` for PDF text. The image/OCR service is provider-independent, but no OCR engine or malware scanner is configured. Uploads are checked by extension, MIME type and signature; authentication and retention cleanup are not implemented, so add those controls before exposing this endpoint publicly.

## OCR provider evaluation preparation

The OCR service contract is `recognizeDocument(input)`. Placeholder adapters exist for Google Cloud Vision, Azure Document Intelligence Read, and local TrOCR, but all remain unavailable and perform no network or model inference. External adapters require both `OCR_EXTERNAL_PROCESSING_CONSENT=true` and per-document consent once an implementation exists.

Provider environment variables are listed in `.env.example`. Never put credentials in the frontend or commit credential files. Review [the provider comparison and TrOCR feasibility notes](benchmarks/OCR_PROVIDER_COMPARISON.md) before enabling any external document processing. The private benchmark workspace is documented in `benchmarks/README.md`; its sample images and ground-truth JSON files are ignored by Git.

Image preparation uses Sharp in `src/extraction/imagePreprocessor.js`. It supports JPEG/PNG decoding, EXIF orientation correction, proportional downscaling, grayscale, configurable brightness/contrast, and opt-in median denoising. `prepareDocumentImage()` returns an enhanced PNG, heuristic foreground bounds, text-line candidates, possible table rows, structural-rule crops, low-confidence candidates, and original-image bounding boxes. Structural rules are identified by thinness and long horizontal runs, then only their detected run pixels are masked during projection; intersecting handwriting outside those runs remains available to line grouping. Text is grouped across the page rather than split into rule-bounded zones. Possible rows are produced only when horizontal and vertical table boundaries are detected and foreground content occurs between adjacent horizontal boundaries; notebook rules alone do not create rows. Candidate quality metadata reports foreground ink, density, connected components, and review reasons. These measures are transparent image heuristics, not OCR confidence. Uncertain candidates are retained and displayed rather than silently discarded. Source image bytes are not modified; results include their SHA-256 for traceability, and all crop bounds use the existing EXIF/resize source mapper. Boundary, line, row, and rule detection remain heuristic, not OCR, handwriting recognition, or confirmed coordinate records. Denoising is off by default because it may remove decimal points or minus signs.

The developer preprocessing viewer uses `POST /api/developer/preprocessing` with a multipart `file` plus the supported `maxWidth`, `maxHeight`, `brightness`, `contrast`, `grayscale`, and `denoise` options. It applies the existing image upload size and signature checks, processes images in memory without persisting copies, and returns the preprocessor's source-coordinate boxes and PNG previews. This endpoint is mounted outside production by default; set `enableDeveloperTools: true` explicitly in `createApp()` only for a trusted development environment. The page is available at `/developer/preprocessing` and is not included in customer navigation.

Run the API with `npm run dev` from this directory. Run all backend tests with `npm test`.
