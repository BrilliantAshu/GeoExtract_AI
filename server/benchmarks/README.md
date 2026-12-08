# Private OCR benchmark workspace

This directory is a local-only workspace for a future, permissioned handwriting/print OCR comparison. Do not place customer or personally identifying documents here without consent. The repository ignore rules exclude benchmark images, derived crops, processing metadata, and ground-truth JSON under the private-data folders; only documentation, schemas, and empty directory markers are intended to be tracked. Check `git status --ignored` before staging any benchmark data.

## Directory layout

- `source-images/`: private, unmodified source images.
- `enhanced-images/`: optional preprocessed page images; never replace the source.
- `document-regions/`: optional detected page/content-region crops.
- `line-crops/`: optional line or row crops, with source-page bounding boxes.
- `metadata/`: private preprocessing settings, source hashes, output paths and warnings.
- `printed/`: permissioned printed coordinate-table images (legacy category).
- `handwritten/`: permissioned handwritten notebook images (legacy category).
- `ground-truth/`: manually verified transcription JSON files matching `ground-truth.schema.json`.

The `.gitkeep` files only preserve the empty directory structure; no benchmark images, processing outputs, metadata, or ground-truth samples are committed.

Preprocessing metadata should connect every derived asset to the original using a non-identifying `documentId`, the original SHA-256, source page, and the original-source pixel bounding box. Keep preprocessing options, asset hashes, and warnings beside the asset. Do not copy point identifiers, coordinate text, addresses, project names, or coordinates into metadata.

Example metadata record:

```json
{
  "schemaVersion": "1.0",
  "documentId": "random-private-id",
  "source": {
    "relativePath": "source-images/random-private-id.png",
    "sha256": "source-file-sha256",
    "width": 1800,
    "height": 2400
  },
  "preprocessing": {
    "orientationCorrected": true,
    "grayscale": true,
    "brightness": 1,
    "contrast": 1.08,
    "denoise": false
  },
  "derivedAssets": [
    {
      "kind": "line_crop",
      "relativePath": "line-crops/random-private-id-page-1-line-1.png",
      "sha256": "derived-file-sha256",
      "sourcePage": 1,
      "sourceBoundingBox": {
        "left": 120,
        "top": 460,
        "width": 980,
        "height": 72
      },
      "coordinateSpace": "original-source-pixels",
      "warnings": []
    }
  ]
}
```

This is an example format, not a generated sample or an OCR result. The pipeline returns PNG buffers and traceability metadata; it does not persist benchmark assets automatically.

## Ground-truth JSON format

Create one JSON file per benchmark image. Use a random, non-identifying `documentId`; `imagePath` must be relative to this benchmark directory. Never include a person's name, project/site name, address, precise location, or other identifying metadata unless it is strictly necessary and explicitly approved. Store transcription values as strings so decimal punctuation and trailing zeros are retained.

Each `records` entry is one visually verified text line, identified by a stable `recordId`. Keep sequence labels (`1)`, `2.`) separate from point names. `coordinateValues` stores values in the order seen in that line; it does not assert X/Y order. Use `null` for a missing sequence number or point name and an empty coordinate array only if no coordinate value is visible. Do not silently fill unreadable values; mark `uncertain` and add a note.

The schema requires a manual verification flag and a verification timestamp. OCR output must be stored separately from this ground truth.

## Comparison policy

Evaluate Google Cloud Vision, Azure Document Intelligence Read, and local OCR on the exact same consented images. Keep provider outputs separate from ground truth and record processing time for each run. Report character and digit accuracy, exact point-name and sequence-number accuracy, exact decimal preservation, and exact coordinate-record accuracy. A high general text score does not compensate for an incorrect coordinate digit.

OCR only transcribes what the provider detects. The coordinate interpretation/mapping layer remains separate and must not infer that the first coordinate is X.
