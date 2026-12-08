# OCR provider comparison and feasibility

Status: research and interface preparation only. No provider has been selected, configured for inference, or tested on benchmark images.

## Candidate comparison

| Candidate | Recognition surface | JavaScript path | Processing and privacy considerations |
|---|---|---|---|
| Google Cloud Vision | `DOCUMENT_TEXT_DETECTION` returns document-oriented page, block, paragraph, and word structure and can detect handwriting. | A future Node.js adapter can call the Vision API or its JavaScript client library. No SDK or network integration is installed in this milestone. | Requires a Google Cloud project, credentials, billing review, and explicit consent per document. Google states online image operations are processed in memory rather than persisted to disk; asynchronous batch requests temporarily store images and request metadata may be logged. |
| Azure Document Intelligence Read | The Read model extracts printed and handwritten text, lines, words, locations, and languages from supported documents. | The REST API or JavaScript SDK can be called from Node.js. No SDK or network integration is installed in this milestone. | Requires an Azure resource and explicit consent per document. Microsoft states analysis input and results are temporarily encrypted and stored in Azure Storage in the resource's region, then automatically deleted 24 hours after completion unless deleted earlier. Review the current regional, contractual, and service terms before sending private survey documents. |
| Local TrOCR | TrOCR handwritten model cards describe line-image recognition, not full-page text detection. | ONNX exports exist, and Transformers.js uses ONNX Runtime. A future local Node.js adapter is technically plausible. No model or runtime is installed in this milestone. | Images can remain on the host if the implementation is fully local. Model download, image preprocessing, line detection/cropping, memory, and inference speed still need evaluation on the target hardware. |

These are capabilities from vendor/model documentation, not measured GeoExtract AI accuracy. Provider outputs must be evaluated on the same permissioned documents and verified transcriptions before making a selection.

## TrOCR feasibility in JavaScript

**Feasibility: plausible, not production-verified.** Microsoft publishes the `trocr-small-handwritten` checkpoint, while the `Xenova/trocr-small-handwritten` repository provides ONNX model files and Transformers.js metadata. Transformers.js documents inference through ONNX Runtime and a high-level JavaScript pipeline API.

The published handwritten checkpoint is intended for OCR on **single text-line images**. It is not a document/page text detector. A full surveying notebook or coordinate table therefore needs a separate line/table detection and cropping step before recognition. Errors in cropping or row order could undermine any line-level OCR result.

The ONNX repository lists quantized encoder and merged decoder files at approximately 23.1 MB and 40.5 MB respectively. Those are download file sizes only; they do not establish peak runtime memory, latency, throughput, or minimum hardware. No speed or accuracy measurement has been run locally. Direct ONNX Runtime use would require image preprocessing, tokenizer handling, encoder/decoder execution, and autoregressive generation; Transformers.js may reduce this integration effort, but compatibility with the chosen export and server runtime must still be proven with an actual inference test.

The model files are hosted as community ONNX exports rather than a Microsoft-published ONNX build. Review the specific model revision, license, provenance, dependencies, and supply-chain risks before adoption. Keep model assets local and pin a revision after evaluation.

No Python conversion process or Python runtime is proposed. If an ONNX artifact cannot be consumed by the JavaScript runtime as published, treat conversion as a separate feasibility issue; do not make Python part of the production application implicitly.

## Environment configuration

`server/.env.example` contains placeholders only:

```env
OCR_PROVIDER=
OCR_EXTERNAL_PROCESSING_CONSENT=false
GOOGLE_APPLICATION_CREDENTIALS=
GOOGLE_CLOUD_PROJECT_ID=
AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT=
AZURE_DOCUMENT_INTELLIGENCE_KEY=
LOCAL_OCR_MODEL_PATH=
LOCAL_OCR_LINE_DETECTOR_PATH=
```

- Google credentials should reference a protected local credentials file; never commit that file.
- Azure endpoint and key must be held only by the backend.
- `OCR_EXTERNAL_PROCESSING_CONSENT=true` is an additional server-side opt-in; each external request must also receive explicit per-document consent.
- `OCR_PROVIDER` is reserved for later selection and does not activate inference.
- Local model and line-detector paths are configuration placeholders. There is no detector or model runtime implemented.
- The adapters currently fail closed and make no network calls, even if credentials are configured.

External-provider testing must use private, permissioned samples only after the user has reviewed the provider's data-processing terms and consented to transfer those samples.

## Benchmark dataset and comparison protocol

The local benchmark workspace is:

- `printed/`: permissioned printed coordinate-table images.
- `handwritten/`: permissioned notebook images.
- `ground-truth/`: manually verified transcription JSON files.

The ground-truth structure is defined in `ground-truth/ground-truth.schema.json` and explained in `README.md`. Store each visible line as a record with its manually verified `originalText`, optional `sequenceNumber`, optional `pointName`, and `coordinateValues` in observed order. Keep values as strings, including decimal punctuation and trailing zeros. Sequence labels such as `1)` are not point names. Coordinate values do not imply X/Y order. Do not invent text for unclear marks; set `uncertain` and add a note.

Benchmark directories intentionally exclude sample images and ground-truth JSON files from Git; only this documentation, schema, and empty directory markers are intended to be tracked. Do not add private documents to commits or publish them.

Run all candidates on the **same images** and report:

- Character accuracy.
- Digit accuracy (especially coordinate digits).
- Point-name accuracy.
- Sequence-number accuracy.
- Exact decimal-string preservation.
- Exact coordinate-record accuracy.
- Processing time.

An exact coordinate-record match requires the correct point/sequence labels and exact coordinate strings, including decimal precision. A strong general text metric is not sufficient if a coordinate digit is wrong. Keep OCR transcription separate from deterministic coordinate parsing and any later user-confirmed X/Y mapping.

The JavaScript benchmark evaluator is `src/extraction/ocr/benchmarkMetrics.js`. It currently expects stable `recordId` values shared between ground truth and recognized records. Ensure the provider-output-to-record alignment process assigns these IDs consistently before using the metric results.

## What remains before OCR testing

1. Obtain a small, permissioned, representative sample set and manually verify its transcriptions.
2. Confirm cloud-region, retention, cost, and data-processing requirements with the project owner before any external submission.
3. Implement an adapter for only the provider being explicitly tested; keep it behind the existing consent gate.
4. For TrOCR, confirm the selected model revision/license, validate these heuristic line crops on varied handwriting, and verify Node.js/ONNX execution.
5. Add record alignment from OCR lines to stable benchmark `recordId` values.
6. Measure accuracy, latency, and resource use on the same dataset and target hardware.
7. Preserve results and unresolved coordinate readings for human review; do not infer axes or silently correct OCR output.

## References

- [Google Cloud Vision handwriting and document text detection](https://cloud.google.com/vision/docs/handwriting)
- [Google Cloud Vision data usage](https://cloud.google.com/vision/docs/data-usage)
- [Azure Document Intelligence Read model](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/prebuilt/read?view=doc-intel-4.0.0)
- [Azure Document Intelligence data, privacy, and security](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/document-intelligence/data-privacy-security)
- [Microsoft TrOCR small handwritten model card](https://huggingface.co/microsoft/trocr-small-handwritten)
- [Xenova TrOCR small handwritten ONNX model](https://huggingface.co/Xenova/trocr-small-handwritten)
- [Xenova TrOCR ONNX model files](https://huggingface.co/Xenova/trocr-small-handwritten/tree/main/onnx)
- [Transformers.js documentation](https://huggingface.co/docs/transformers.js/en/index)
- [ONNX Runtime for JavaScript](https://onnxruntime.ai/docs/get-started/with-javascript/node.html)
