# GeoExtract AI — Project Master Specification

> **Working project name:** GeoExtract AI  
> **Tagline:** From document to coordinates. From coordinates to drawing.  
> **Project type:** AI-assisted surveying coordinate extraction and COVADIS GeoBase file generation  
> **Initial market:** Cameroon  
> **Primary target workflow:** Coordinate documents → verified point records → COVADIS-compatible `.geo` file → COVADIS Calculs Topométriques / AutoCAD workflow  
> **Document purpose:** Master context and implementation guide for developers and AI coding agents.

---

## 1. Project overview

GeoExtract AI is a software application intended to reduce the time surveyors, topographers, geomatics professionals, civil engineers, technicians and students spend manually entering coordinate points into COVADIS.

A user currently receives coordinates in documents or on paper, reads each point and manually enters its identifier and coordinate values into COVADIS. This is repetitive, time-consuming and creates opportunities for transcription errors.

The proposed application lets a user provide a coordinate source—such as a PDF, spreadsheet, Word document, scanned page, image or camera capture. The system detects the coordinate table, reads point identifiers and coordinate values, organizes the results, lets the user review and correct them, and generates a COVADIS-compatible GeoBase `.geo` file.

The user then opens the generated file in COVADIS and continues with the surveying/drafting workflow without manually entering every point.

### Core value proposition

**Convert coordinate information from documents and images into verified, editable point records and a COVADIS-compatible GeoBase file.**

The product is not merely an OCR reader or a spreadsheet converter. Its intended specialization is the complete workflow from coordinate-document recognition to GeoBase generation.

### Important product principle

AI may help recognize and interpret the document, but it must not be trusted as the final authority for numeric coordinate values. Deterministic parsing, validation, a clear review interface and user confirmation must protect the final export.

---

## 2. Problem statement

### 2.1 Current workflow

Based on the user's described workflow:

1. The user has a document, image or other source containing survey coordinates.
2. The user reads the point name and its X, Y and possibly Z values.
3. The user opens COVADIS Calculs Topométriques.
4. The user creates or modifies point records one at a time.
5. The user enters the point identifier and coordinate values.
6. The user repeats this process for all points.
7. The user proceeds to use the points to draw or process the plan.

In the COVADIS interface shown by the user, a point can be selected to open a modification dialog and edit that individual line/record.

### 2.2 Main problems

- Manual entry takes time, especially for long coordinate lists.
- Repetitive typing can cause mistakes in digits, decimal places or point names.
- Reading coordinates from a photograph or scanned document can be inconvenient.
- Different documents may present coordinates in different table layouts.
- Re-entering the same information into CAD software duplicates work already represented in the source document.
- A user needs a reliable way to check extracted values before using them in technical drawings.

### 2.3 Proposed solution

Automate the document-reading and file-preparation stages while retaining human verification before export.

### 2.4 Project objectives

1. Accept common digital coordinate-document formats.
2. Support images and camera captures of coordinate sheets.
3. Detect tables and identify point names and coordinate columns.
4. Extract X, Y and Z values where available.
5. Preserve point identifiers when they exist in the source.
6. Allow the user to map columns when automatic detection is uncertain.
7. Display extracted points in an editable table.
8. Validate data and highlight uncertain or suspicious values.
9. Generate a `.geo` file based on a verified COVADIS GeoBase template.
10. Allow the user to download and open the generated file in COVADIS.
11. Keep the original source and extraction result traceable during a project session.

---

## 3. Target users and market

### 3.1 Initial users

- Land surveyors.
- Topographers.
- Geomatics engineers and technicians.
- Civil engineers.
- Surveying and engineering companies.
- Architecture and construction firms that work with site coordinates.
- Geomatics, surveying and civil-engineering students.
- Technical staff who prepare coordinate lists for COVADIS.

### 3.2 Initial geographic focus

Start with Cameroon, with particular attention to professionals and students who already use AutoCAD and COVADIS. The product should be designed so it can later serve users in other Francophone and African markets.

Cameroon is a sensible starting point because the project originated from a real workflow the developer personally uses, and the earlier market review identified local engineering and geospatial activity. However, the size of the addressable market, number of COVADIS licences/users, willingness to pay and competitor usage still need primary research.

### 3.3 Language and accessibility

Recommended product requirements:

- French and English user interface.
- Clear, straightforward terminology.
- Support decimal values and common coordinate notation.
- Low-bandwidth-friendly upload and processing experience where practical.
- Avoid assuming every user has a high-end computer or reliable internet.
- Consider an offline or local-processing mode after the first working version.

### 3.4 User research to conduct

Interview approximately 10–20 potential users, including COVADIS users, surveyors, geomatics students and surveying firms.

Ask:
- How often do they enter coordinate points manually?
- How many points are typical in one job?
- What formats do coordinate sources arrive in?
- How long does manual entry take?
- What kinds of errors happen?
- Which COVADIS version and GeoBase format do they use?
- Would they use a web app, desktop app or both?
- Would they pay, and what pricing would be reasonable?
- Do they require offline operation?
- What other file formats do they need (CSV, Excel, TXT, DXF, etc.)?

Do not treat a few interviews as proof of the entire Cameroon market. Record responses and look for repeated needs.

---

## 4. Product workflow

### 4.1 Main user journey

1. User opens GeoExtract AI.
2. User creates a project or starts a new extraction.
3. User uploads a PDF, DOCX, XLSX, CSV, JPG, JPEG or PNG file, or captures a page with a camera.
4. System reads the file and identifies possible coordinate tables.
5. OCR/computer vision detects text, table rows, headers and coordinate values.
6. Extraction engine converts recognized text into structured point records.
7. System identifies or asks the user to map the point-name, X, Y and Z columns.
8. System validates the records.
9. User reviews and edits the extracted points.
10. User selects or confirms the GeoBase template and projection/configuration.
11. System generates the `.geo` file.
12. User downloads the file.
13. User opens it in COVADIS Calculs Topométriques and checks the imported points.

### 4.2 High-level architecture

```text
                 USER
                  |
                  v
       React.js Frontend
  Upload / Camera / Review / Export
                  |
                  v
        Node.js Backend API
  Projects / Uploads / Job control /
  validation orchestration / API
          |                 |
          |                 v
          |        OCR / Vision pipeline
          |        PaddleOCR / Tesseract
          |        Vision model (optional)
          |                 |
          v                 v
     Structured data <--- Extracted text
          |
          v
  Validation and normalization
          |
          v
   Python GeoBase generator
          |
          v
    Generated .geo file
          |
          v
     User downloads file
          |
          v
 COVADIS Calculs Topométriques
```

### 4.3 Processing stages

**Stage A — Input handling**
- Validate file type and size.
- Store original file temporarily or in project storage.
- Convert PDF pages to images when OCR requires it.
- Correct image orientation.
- Prepare images for OCR (deskew, crop, contrast, denoise as appropriate).

**Stage B — Recognition**
- Detect coordinate table boundaries.
- Detect headers and columns.
- Read point identifiers.
- Read X, Y and Z values.
- Capture row order.
- Preserve OCR confidence and bounding-box/source location when available.

**Stage C — Interpretation**
- Determine which column is point identifier.
- Determine which columns correspond to X, Y and Z.
- Recognize decimal separators and thousands separators carefully.
- Do not silently swap X and Y.
- Do not invent missing point names or altitudes without a visible indication or user instruction.

**Stage D — Validation**
- Parse numeric values using deterministic code.
- Check missing fields, duplicates and suspicious values.
- Highlight low-confidence OCR results.
- Show the source crop or page reference for each uncertain value when possible.
- Require user confirmation before export.

**Stage E — Export**
- Load a known-good `.geo` template/configuration.
- Serialize point records using the verified file layout.
- Preserve required header/configuration records.
- Generate sequential line numbers.
- Preserve point names and coordinate precision.
- Validate output structure before offering download.

---

## 5. Technology stack

The stack below follows the developer's selected preferences. Where the original stack table left a technology unspecified, this document proposes a practical default that can be changed.

| Component | Technology | Purpose |
|---|---|---|
| AI Vision | Computer Vision / Vision LLM | Understand coordinate tables in images and difficult layouts; assist with table/header interpretation |
| OCR | PaddleOCR / Tesseract | Read printed or scanned numbers, labels and text |
| Backend | Node.js | API, upload handling, project/job management, orchestration and validation workflow |
| Data structure | JavaScript objects / JSON; PostgreSQL when persistence is needed | Represent and exchange normalized coordinate records |
| File generation | Python | Generate and validate the required GeoBase `.geo` format |
| Frontend | React.js | Upload documents, camera capture, show extracted points, review/edit and export |
| Database | PostgreSQL (optional initially) | Store users, projects, extraction metadata and coordinate records |

### 5.1 Stack integration

Recommended separation of responsibilities:

- React communicates with Node.js through an HTTP API.
- Node.js manages requests, upload validation, processing jobs and application logic.
- Node.js passes normalized records and export configuration to the Python generator.
- Python generates the `.geo` file and returns its result/path/status to Node.js.
- Node.js makes the generated file available to React for download.

Possible Node/Python integration choices:
- Spawn a Python process with controlled arguments and JSON input/output for an early prototype.
- Run Python as a separate internal service for a more scalable deployment.
- Do not expose an unrestricted command-execution endpoint to users.

### 5.2 OCR choice

Evaluate PaddleOCR and Tesseract against actual coordinate sheets before choosing a default.

PaddleOCR:
- Candidate for table/image OCR and more complex recognition workflows.
- Test installation size, language support, speed and accuracy on the target deployment environment.

Tesseract:
- Lightweight, established OCR option.
- May work well on clean, high-resolution printed tables.
- Needs preprocessing and layout logic for tables.

The system should use an OCR adapter/interface so the OCR engine can be replaced without rewriting the whole application.

### 5.3 Vision LLM role

Use a Vision LLM selectively for tasks such as:
- Interpreting unusual table layouts.
- Suggesting which headers correspond to X, Y and Z.
- Understanding a photographed or poorly structured page.
- Helping identify document regions.

Do not let an LLM invent or silently “correct” coordinate numbers. Numeric extraction should remain grounded in OCR text and source evidence, with user review for uncertain values.

### 5.4 Suggested normalized data structure

Example internal JSON representation:

```json
{
  "projectName": "Site Survey 001",
  "sourceFile": "coordinates.pdf",
  "projection": "Lambert Zone I",
  "points": [
    {
      "lineNumber": 1,
      "element": "Point",
      "pointId": "P1",
      "x": 536884.0902,
      "y": 459526.0555,
      "z": 0.0,
      "symbol": "",
      "confidence": {
        "pointId": 0.99,
        "x": 0.98,
        "y": 0.98,
        "z": 0.95
      },
      "source": {
        "page": 1,
        "row": 1
      },
      "needsReview": false
    }
  ]
}
```

This is an application data model example, not the literal `.geo` file format. Keep OCR confidence and source-location metadata internally; do not write those fields into the GeoBase file unless the actual format supports them.

### 5.5 Numeric precision

- Preserve the original text representation of numeric values during extraction where practical.
- Avoid unnecessary rounding.
- Use decimal-safe parsing/serialization where precision matters.
- The example GeoBase file uses six decimal places for X, Y and Z.
- The user's COVADIS point-edit dialog displays four decimal places in the screenshot. Confirm whether that is only a display setting or a storage precision rule.
- Never assume display precision and file-storage precision are identical.

---

## 6. Supported input formats

### 6.1 Initial formats

Recommended first-release support:
- PDF (text-based and scanned).
- JPG/JPEG.
- PNG.
- XLSX.
- CSV.

Possible later support:
- DOCX.
- TIFF.
- HEIC.
- Direct camera capture on mobile.
- Multi-page PDF batch extraction.

### 6.2 Input quality

The system should handle, as far as practical:
- Clean digital tables.
- Scanned printed tables.
- Camera photographs.
- Slightly rotated pages.
- Different column positions.
- Tables with or without headers.
- French and English labels.
- Decimal points and decimal commas, subject to explicit parsing rules.

Handwritten coordinate recognition should be treated as a later, more difficult feature. Do not promise reliable handwritten extraction until it has been tested against a representative dataset.

### 6.3 Column mapping

If the system cannot confidently identify the columns, present a mapping step:

- Point identifier → e.g. B1, P1, ST01.
- X / Abscisse.
- Y / Ordonnée.
- Z / Altitude (optional).
- Symbol (optional).

Allow users to preview the selected columns before extraction is finalized.

---

## 7. Coordinate extraction and validation rules

This is a critical part of the product because incorrect coordinates can cause incorrect technical drawings.

### 7.1 Required point fields

For a normal point record:
- Point identifier / Matricule.
- X / Abscisse.
- Y / Ordonnée.

Optional fields:
- Z / Altitude.
- Symbol associated with the point.

The user may need to confirm whether Z should default to `0.000000` when the source has no altitude. This must be an explicit project/export setting, not a hidden assumption.

### 7.2 Validation checks

Implement checks for:
- Empty point identifier.
- Missing X or Y.
- Non-numeric X, Y or Z.
- Duplicate point identifiers.
- Duplicate coordinate pairs (warn; do not automatically delete).
- Unexpected decimal separators.
- Suspiciously large or small values.
- Possible OCR substitutions (O/0, I/1, S/5, B/8, comma/period).
- Row shifts or missing cells.
- Repeated header rows accidentally interpreted as data.
- Unexpected point count changes.
- Coordinate columns possibly swapped.

### 7.3 Coordinate range warnings

Do not hardcode Cameroon-specific coordinate ranges as universal truth. Coordinate values depend on the coordinate reference system and survey area. Use projection-aware checks only when the user has selected a known coordinate reference system and the required rules are reliable.

### 7.4 Review interface

The user must be able to:
- Edit any point name.
- Edit X, Y and Z.
- Add or delete a point.
- Reorder rows if needed.
- Mark a point as reviewed.
- See warnings and confidence indicators.
- Compare uncertain values with the original document/crop.
- Undo accidental edits where practical.

### 7.5 Export gate

Do not enable final export when required fields are missing or invalid. Warnings that are not fatal may be accepted only after the user explicitly confirms them.

---

## 8. GeoBase `.geo` file format investigation

### 8.1 User-provided reference

The user supplied a working sample file named `BL3-PL5.geo` and screenshots from COVADIS.

The sample is an ASCII text file with CRLF line endings.

The inspected sample contains these configuration/header records:

```text
        Option_Correc                       0  0.0  0.0  0.000  0.000  0.000  6366.000
        Option_Projec                       Projection Lambert Zone I
        Option_Nivell                       0  0  0.010
        Option_Planim                       0  0.010  0.010  0.010  0.010  0.010 0.010 0
```

It then contains point records such as:

```text
000001  Point            P1               0  536884.090200  459526.055500     0.000000
000002  Point            P2               0  536904.382900  459518.975300     0.000000
000003  Point            P3               0  536890.364500  459502.684000     0.000000
000004  Point            P4               0  536879.000000  459508.000000     0.000000
000005  Point            P5               0  536875.369600  459515.920900     0.000000
```

These are the five point records found in the supplied sample. They are examples from the user's file, not sample data to reuse in unrelated projects.

### 8.2 Observed record fields

From the sample and the COVADIS screenshot, the visible point record appears to contain:

1. Sequential line number, e.g. `000001`.
2. Element type, e.g. `Point`.
3. Point identifier / matricule, e.g. `P1`.
4. A numeric field whose exact meaning is not yet confirmed.
5. X coordinate.
6. Y coordinate.
7. Z coordinate.

The screenshot shows the COVADIS point modification dialog with:
- `Numéro de ligne`
- `Matricule du point`
- `X = abscisse`
- `Y = ordonnée`
- `Z = altitude`
- `Symbole associé`
- Checkboxes labelled `Invariants` / `Invariant` next to coordinate fields.

The screenshot's example shows point identifier `B1`, X `535768.0000`, Y `460366.0000`, Z `0.000`. These values are screenshot examples and are not records from the five-point sample file.

### 8.3 COVADIS display

The user's COVADIS Calculs Topométriques screenshot displays columns:
- Ligne
- Élément
- Matricule
- Paramètres
- Symbole

Rows appear as Point records with point identifiers such as P1–P7 and their X, Y and Z parameters. The user says selecting a row opens the point modification dialog so that a coordinate can be edited.

### 8.4 Important unknowns — do not guess

The sample is sufficient to begin investigating the format, but not enough to claim the entire GeoBase specification is known.

Still to establish:
- Meaning of the numeric field between point identifier and X.
- Exact field widths and whitespace rules.
- Whether symbols are represented by an extra field or a different record layout.
- Whether invariant checkboxes affect stored flags.
- Whether all COVADIS versions accept the same format.
- Whether the projection string must match an exact known spelling.
- Whether the header values vary by project or installation.
- Whether point identifiers have length/character restrictions.
- Whether line numbering must be continuous.
- Whether blank lines, encoding and CRLF are mandatory.
- How the file represents non-point elements, if required.

### 8.5 Safe implementation strategy

**Do not invent the `.geo` format from the screenshot.**

Use a known-good GeoBase file as a template:
1. Read the original file as bytes/text without changing its line endings.
2. Parse and preserve the configuration/header records.
3. Replace or append point records using a serializer whose rules have been verified.
4. Preserve encoding and CRLF line endings if required.
5. Generate a new file without modifying the user's original template.
6. Open the output in the target COVADIS version.
7. Check point count, point names and X/Y/Z values in COVADIS.
8. Reopen and save a test file from COVADIS, then compare it with the generated file to learn its serialization rules.

Create a small set of test fixtures:
- One point.
- Two points.
- Many points.
- Point names of different lengths.
- Coordinates with positive and negative values.
- Different decimal precision.
- Optional altitude.
- Optional symbol, once its representation is understood.

The GeoBase generator should be isolated in its own Python module and covered by automated tests.

---

## 9. User interface and product features

### 9.1 Main pages

**A. Landing / Home**
- Product name and short explanation.
- Upload/start button.
- Supported formats.
- Short workflow explanation.
- Language selection.

**B. New extraction**
- Drag-and-drop upload.
- Browse files.
- Camera capture where supported.
- File preview and upload progress.
- File validation and error messages.

**C. Extraction results**
- Detected table preview.
- Column mapping controls.
- Extracted coordinate table.
- Confidence and warning indicators.
- Link to source page/image.
- Edit/add/delete row controls.

**D. Project/export settings**
- Project name.
- GeoBase template selection.
- Projection/configuration selection.
- Default altitude policy if Z is absent.
- Point numbering options.
- Export format selection (initially `.geo`).

**E. Export**
- Validation summary.
- Number of points to export.
- Download `.geo`.
- Clear instructions for opening the file in COVADIS.

**F. Project history (later)**
- Past uploads.
- Extracted tables.
- Generated exports.
- Reopen and edit prior projects.

### 9.2 Suggested MVP features

Must-have:
- Upload PDF and image.
- OCR extraction for clear printed coordinate tables.
- Manual column mapping.
- Editable extracted table.
- Basic validation.
- Generate `.geo` from verified template.
- Download generated file.
- Test generated file in COVADIS.

Should-have:
- XLSX and CSV import.
- Multi-page PDF support.
- Image preprocessing.
- Source crop for uncertain readings.
- French/English UI.
- Project save/history.

Later:
- Camera capture and mobile-first workflow.
- DOCX support.
- Handwriting recognition.
- Batch processing.
- Multiple GeoBase profiles/COVADIS versions.
- Other CAD/GIS exports such as CSV, DXF, GeoJSON or LandXML, based on validated requirements.
- Offline/local processing.
- Team accounts and company administration.

---

## 10. Competitive landscape and differentiation

The following competitor review was discussed during project analysis. Product capabilities and URLs should be rechecked before using this section in a formal business plan, investor pitch or academic report, because products change and feature claims need current verification.

### 10.1 Nuqta by GEOTA

Website: https://www.geota.dev/en/products/nuqta

Previously reviewed as a close competitor. Its described focus includes OCR-based extraction of coordinates from PDF survey sketches, title deeds and coordinate tables, point recognition, map review and exports to CAD/spreadsheet/Google Earth workflows.

**Potential differentiation:** Native COVADIS GeoBase `.geo` generation was not confirmed in the reviewed information. GeoExtract AI should prove this integration with actual COVADIS tests rather than assume competitors cannot do it.

### 10.2 OCR Coordinates to Geometry (QGIS plugin)

Repository: https://github.com/markseder/ocr-coordinates-to-geometry

Previously reviewed as an open-source tool that uses OCR on coordinate-table screenshots and creates QGIS geometries.

**Potential differentiation:** A focused user workflow that generates verified COVADIS GeoBase records rather than requiring a QGIS-centered workflow.

### 10.3 Mapdex

Website: https://mapdex.ai/

Previously reviewed as a broader AI map-digitization/geospatial extraction platform for scanned maps and spatial data.

**Potential differentiation:** Focus on coordinate tables and direct GeoBase export rather than broad map digitization.

### 10.4 GeoKantar

Website: https://geokantar.com/

Previously reviewed as a surveying/geospatial tool with coordinate transformation, mapping and CAD-related exports.

**Potential differentiation:** Recognition of coordinates from source documents/images and a verified COVADIS-specific output workflow.

### 10.5 SurveyTool.io

Website: https://www.surveytool.io/

Previously reviewed as a browser-based surveying/CAD utility platform with coordinate and file conversion tools.

**Potential differentiation:** A single guided workflow from photographed/scanned coordinate documents to editable, verified GeoBase output.

### 10.6 Competitive conclusion

OCR, computer vision, coordinate extraction and CAD export already exist in the market. The project should not claim to be the first system to extract coordinates from images.

The potential differentiator is the combination of:
- Input from varied coordinate documents and camera images.
- Surveying-aware point/column recognition.
- Review and validation before export.
- COVADIS GeoBase `.geo` generation.
- A user experience designed around the real workflow of COVADIS users.
- French and English accessibility.
- Local market focus and practical pricing.

This is a product hypothesis to validate, not a proven competitive moat. Competitor GeoBase support should be checked directly, including by contacting vendors or testing their products.

---

## 11. Cameroon market opportunity

The earlier review identified evidence of a local engineering/geospatial ecosystem:

- FATSONS Engineering (https://fatsons.com/) was cited as a Yaoundé-based engineering company whose published capabilities mention COVADIS and other geospatial/CAD tools.
- Cameroon National Geoportal (https://geoportail.cm/en) was cited as evidence of national geospatial information infrastructure.
- A surveying technician recruitment listing in Yaoundé was discussed as an example of local demand for AutoCAD/COVADIS skills.

These examples support the proposition that the relevant professional ecosystem exists. They do **not** establish:
- The total number of COVADIS users in Cameroon.
- The number of firms willing to pay for this product.
- The market share of competing tools.
- Whether all competing services accept Cameroon-based payments.
- Whether a particular vendor provides official Cameroon support.

### Market validation plan

1. Identify surveying firms and training institutions in Yaoundé, Douala, Buea and other relevant towns.
2. Interview COVADIS users.
3. Demonstrate a prototype using real, permissioned coordinate documents.
4. Measure time saved compared with manual entry.
5. Record extraction accuracy and correction rates.
6. Ask users to test the generated `.geo` file in their own COVADIS installation.
7. Ask what they would pay and how often they would use it.
8. Confirm preferred payment methods, including Mobile Money, before implementing billing.

---

## 12. Business model and proposed pricing

The following prices are early hypotheses for testing, not researched market rates.

| Plan | Indicative price | Possible limits/features |
|---|---:|---|
| Free | 0 FCFA | 5 extractions per month |
| Student | 1,500 FCFA/month | Up to 50 extractions per month |
| Professional | 5,000 FCFA/month | Up to 300 extractions per month |
| Business | 15,000 FCFA/month | Multiple users and higher limits |

Possible revenue streams:
- Monthly and annual subscriptions.
- Business/team licences.
- Bulk processing packages.
- Private/on-premise deployment.
- Custom integrations and support.
- Additional export formats or specialist workflows.

Potential local payment options include MTN Mobile Money and Orange Money, subject to provider availability, integration requirements, fees and legal/commercial terms.

Do not build payment integration before validating demand and choosing the right provider.

---

## 13. Non-functional requirements

### Accuracy and safety
- Never silently change a coordinate.
- Display uncertainty and request review.
- Preserve the source file for traceability where the user consents.
- Make it clear that the user must verify technical survey data before relying on it.

### Performance
- Show processing status.
- Support large documents through asynchronous/background jobs where needed.
- Avoid freezing the frontend during OCR.
- Start with reasonable upload limits and make them configurable.

### Security and privacy
- Validate uploaded files.
- Restrict file types and sizes.
- Store files outside public executable paths.
- Do not execute uploaded content.
- Protect project data and generated files.
- Use access controls if accounts are introduced.
- Define retention and deletion policies.
- Do not use customer survey documents to train models without explicit permission.
- Avoid logging sensitive coordinate documents or full extracted datasets unnecessarily.

### Reliability
- Keep original uploads unchanged.
- Keep export generation deterministic.
- Log processing errors without exposing secrets.
- Test generated files against COVADIS.
- Make failures understandable to users.

### Usability
- Clear language and labels.
- Responsive interface.
- Keyboard-friendly editing.
- Visible validation feedback.
- Simple workflow for non-programmers.

---

## 14. Development roadmap

### Phase 0 — Format discovery and proof of compatibility

This phase is mandatory before full implementation.

Tasks:
1. Collect several genuine `.geo` files from the COVADIS version used by the developer, with permission to use them as test fixtures.
2. Compare files with different point counts and settings.
3. Determine the meaning of every point-record field.
4. Determine line endings, encoding and exact serialization rules.
5. Generate a file with one point.
6. Open it in COVADIS.
7. Confirm displayed point name and X/Y/Z values.
8. Save it from COVADIS and compare the result.

**Exit criterion:** A Python script can generate a minimal `.geo` file that opens correctly in the target COVADIS version and displays the expected point.

### Phase 1 — Basic MVP

- React upload interface.
- Node.js upload/API layer.
- OCR for clean printed images/PDF pages.
- Parse a known table layout.
- Show extracted points in an editable table.
- Basic validation.
- Python `.geo` generator based on the verified template.
- Download and test in COVADIS.

**Exit criterion:** User can upload a supported coordinate document, review the result and produce a working `.geo` file.

### Phase 2 — Better document understanding

- Multiple table layouts.
- Column mapping.
- PDF multi-page support.
- Image preprocessing.
- Confidence scoring.
- Source crop and review workflow.
- XLSX/CSV support.
- French and English UI.

### Phase 3 — Camera and advanced recognition

- Camera capture.
- Perspective correction and deskew.
- Harder layouts and low-quality scans.
- Optional Vision LLM assistance.
- Handwriting experiments, only if user research justifies the effort.

### Phase 4 — Productization

- User accounts.
- PostgreSQL project history.
- Subscription limits.
- Payment integration.
- Team/business accounts.
- Monitoring and support.
- Deployment and backups.

### Phase 5 — Expansion

- Other CAD/GIS exports.
- More coordinate reference systems.
- Desktop/offline mode.
- More COVADIS version profiles.
- Regional market expansion.

---

## 15. Suggested repository structure

A possible monorepo layout:

```text
geoextract-ai/
├── apps/
│   ├── web/                 # React frontend
│   └── api/                 # Node.js backend
├── services/
│   ├── geobase-generator/   # Python GeoBase parser/generator
│   └── ocr-worker/          # OCR pipeline (may initially live in API)
├── packages/
│   └── shared-types/        # Shared API/data contracts
├── samples/
│   ├── input-documents/     # Permissioned test input documents
│   └── geobase-fixtures/    # Test .geo files
├── docs/
│   ├── architecture.md
│   ├── geobase-format.md
│   └── testing.md
├── .env.example
├── README.md
└── Rent?                   # Do not add unrelated project files
```

The `samples` directory must contain only documents the developer is permitted to use. Do not commit private customer survey data.

---

## 16. Suggested API design

Initial endpoint ideas (names can be adjusted during implementation):

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/extractions` | Upload and start an extraction |
| GET | `/api/extractions/:id` | Check extraction status/results |
| PATCH | `/api/extractions/:id/points` | Save user-corrected points |
| POST | `/api/extractions/:id/validate` | Run validation |
| POST | `/api/extractions/:id/export/geobase` | Generate GeoBase file |
| GET | `/api/exports/:id/download` | Download generated `.geo` file |
| DELETE | `/api/extractions/:id` | Delete an extraction and associated data |

For the MVP, authentication and project persistence may be deferred. Do not expose internal Python execution directly as a public API.

---

## 17. Testing strategy

### OCR tests
- Clean printed coordinate table.
- Low-resolution scan.
- Slightly rotated photograph.
- Different header names.
- Decimal comma and decimal point.
- Missing Z column.
- Long point identifiers.
- Multi-page document.
- OCR confusion between similar digits.

### Data validation tests
- Missing X.
- Missing Y.
- Duplicate point name.
- Duplicate coordinates.
- Invalid numeric string.
- Negative coordinate.
- Very large coordinate.
- Blank rows and repeated headers.
- Swapped X/Y mapping.

### GeoBase tests
- One point.
- Five points.
- Many points.
- Different point names.
- Optional altitude.
- Optional symbol after format is confirmed.
- Correct sequential numbering.
- Correct decimal precision.
- Correct header preservation.
- Correct line endings.
- Open generated file in COVADIS.
- Compare generated file with a COVADIS-saved file.

### End-to-end acceptance test

Given a known coordinate document:
1. Upload it.
2. Extract the expected point count.
3. Confirm all identifiers and coordinate values against a manually verified reference.
4. Correct any intentionally introduced OCR errors.
5. Export `.geo`.
6. Open in COVADIS.
7. Confirm every point and coordinate matches the expected data.

Track:
- Exact coordinate accuracy.
- Point-name accuracy.
- Percentage of rows needing manual correction.
- Average processing time.
- Time saved versus manual entry.

---

## 18. Risks and mitigations

| Risk | Mitigation |
|---|---|
| OCR reads a digit incorrectly | Confidence scores, source crops and user review |
| AI swaps X and Y | Explicit mapping and preview |
| Generated file fails in COVADIS | Template-based generator and real COVADIS acceptance tests |
| COVADIS versions differ | Maintain tested format profiles |
| Handwriting recognition is unreliable | Defer until tested and justified |
| Market is smaller than expected | Conduct interviews and pilot tests before scaling |
| Internet is unreliable | Optimize uploads; consider local/offline processing |
| Competitor already supports GeoBase | Test competitors and sharpen the product around local workflow, accuracy and usability |
| Survey data is sensitive | Access controls, deletion policy and no training without permission |

---

## 19. Product positioning

### Proposed short description

GeoExtract AI is an AI-assisted surveying utility that extracts point identifiers and X/Y/Z coordinates from documents and images, lets users verify and edit the results, and generates COVADIS-compatible GeoBase files.

### Proposed value statement

**Stop typing coordinates one point at a time. Extract, verify and export your survey points into COVADIS GeoBase.**

### Differentiation statement

The product's intended differentiation is not simply OCR. It is the specialized end-to-end workflow for coordinate documents and images, structured point review, surveying-aware validation and verified COVADIS GeoBase export.

Do not advertise “100% accurate,” “works with every COVADIS version” or “supports every coordinate system” unless testing proves those claims.

---

## 20. Development rules for AI coding agents

When an AI coding agent works on this project, it must follow these rules:

1. Read this master specification before making architectural changes.
2. Do not replace the selected stack without asking the developer.
3. Keep React, Node.js and Python responsibilities clearly separated.
4. Keep GeoBase serialization in a dedicated Python module.
5. Do not guess undocumented `.geo` fields or configuration meanings.
6. Use supplied real `.geo` fixtures for tests.
7. Preserve the original GeoBase template and never overwrite it.
8. Never silently swap X and Y.
9. Never silently round or alter coordinate values.
10. Keep the source OCR text and confidence information available for review.
11. AI may suggest interpretations, but deterministic code must parse and validate numeric values.
12. Require user review for uncertain coordinate extraction.
13. Add tests whenever parsing, validation or export behavior changes.
14. Keep secrets in environment variables; never commit API keys.
15. Validate uploaded files and protect file-processing endpoints.
16. Prefer small, testable modules over one large file.
17. Explain assumptions and unresolved questions before implementing them.
18. Do not claim COVADIS compatibility until a generated file has been opened and verified in the target COVADIS installation.
19. Keep documentation updated when architecture, file format findings or user requirements change.
20. Prioritize a working end-to-end MVP over adding many unverified features.

---

## 21. Decisions made and decisions still open

### Confirmed project decisions

- Working concept: AI coordinate extraction and GeoBase generation.
- Main problem: time-consuming manual coordinate entry into COVADIS.
- Target export: COVADIS GeoBase `.geo`.
- Frontend: React.js.
- Backend: Node.js.
- GeoBase file generation: Python.
- OCR candidates: PaddleOCR and Tesseract.
- AI vision: Computer Vision / Vision LLM.
- Database: PostgreSQL, optional initially.
- Initial market: Cameroon.
- Product should support document and image input, with camera capture planned.
- Extracted coordinates must be reviewed before export.

### Still to decide or verify

- Final product name and domain.
- Exact OCR engine after testing.
- Vision model/provider, if needed.
- Hosting and deployment approach.
- Authentication requirements.
- Whether PostgreSQL is needed in the MVP.
- Exact GeoBase field specification.
- Meaning of the numeric field between point identifier and X.
- Exact handling of symbols and invariant flags.
- Projection-selection behavior.
- Default behavior when Z is absent.
- Supported COVADIS versions.
- Maximum file size and extraction limits.
- Pricing after user interviews.
- Payment provider and offline requirements.

---

## 22. Immediate next actions

Work in this order:

1. **Study the supplied `BL3-PL5.geo` file and obtain additional known-good samples.**
2. **Document and verify the GeoBase record structure.**
3. **Build a tiny Python generator that creates one point using the verified format.**
4. **Open that generated file in COVADIS and confirm it works.**
5. **Build the React upload and coordinate-review interface.**
6. **Build the Node.js API and connect the OCR pipeline.**
7. **Connect the Python GeoBase generator.**
8. **Run an end-to-end test with a real coordinate document.**

The first milestone is not a sophisticated AI model. It is proving that the system can reliably generate a valid GeoBase file from a known, correct coordinate table. Once that works, improve recognition and broaden the supported document types.

---

## 23. Reference material supplied by the developer

The following materials were supplied during project discussion:

- `BL3-PL5.geo` — sample COVADIS GeoBase file.
- Screenshot of the COVADIS “Modification d'un point” dialog — shows point number, point identifier, X abscissa, Y ordonnée, Z altitude, associated symbol and invariant checkboxes.
- Screenshot of COVADIS Calculs Topométriques — shows the point-record list with Ligne, Élément, Matricule, Paramètres and Symbole columns.

### External market references discussed

- Nuqta / GEOTA: https://www.geota.dev/en/products/nuqta
- OCR Coordinates to Geometry: https://github.com/markseder/ocr-coordinates-to-geometry
- Mapdex: https://mapdex.ai/
- GeoKantar: https://geokantar.com/
- SurveyTool.io: https://www.surveytool.io/
- FATSONS Engineering: https://fatsons.com/
- Cameroon National Geoportal: https://geoportail.cm/en

These links are starting points for further validation. Revisit the websites and verify current feature claims, pricing, availability and compatibility before relying on them in formal commercial or academic material.

---

**End of project master specification.**
