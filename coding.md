# GeoExtract AI — Vibe Coding Guide

> **File:** `coding.md`  
> **Purpose:** Day-to-day instructions for the developer and AI coding agent while building, debugging, testing and extending GeoExtract AI.  
> **Companion document:** `GeoExtract_AI_Project_Master_Specification.md`

---

## 1. How to use this guide

Before coding, the AI agent must:

1. Read this file completely.
2. Read `GeoExtract_AI_Project_Master_Specification.md`.
3. Inspect the existing repository and understand its current structure.
4. Check existing code, dependencies, conventions and tests.
5. Identify the smallest useful task and how it will be verified.
6. Explain important assumptions or unresolved decisions before implementing them.

The Master Specification defines the product and its requirements. This file defines the coding workflow and engineering rules. Existing working code and verified tests describe the current implementation. A confirmed developer decision overrides an earlier proposal. If documents conflict, explain the conflict and ask; do not silently choose.

Do not build the entire application in one huge operation. Work in small, testable steps and keep the application runnable.

---

## 2. Project mission

Build an application that extracts surveying coordinate points from documents and images, lets users review and correct the extracted data, and generates a COVADIS-compatible GeoBase `.geo` file.

```text
Upload / capture document
          |
          v
 OCR / computer vision
          |
          v
 Extract point IDs and X/Y/Z
          |
          v
 Normalize and validate
          |
          v
 User reviews and edits
          |
          v
 Generate GeoBase .geo
          |
          v
 Download and open in COVADIS
```

The goal is to eliminate repetitive manual coordinate entry into COVADIS without compromising surveying-data accuracy.

---

## 3. Confirmed technology stack

Use this stack unless the developer approves a change.

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React.js | Upload, camera workflow, preview, coordinate review and export |
| Backend | Node.js | API, uploads, jobs, orchestration and application logic |
| AI Vision | Computer Vision / Vision LLM | Interpret table layouts and difficult documents |
| OCR | PaddleOCR / Tesseract | Read point names, numbers and coordinate text |
| Data structure | JSON / JavaScript objects | Exchange normalized coordinate records |
| File generation | Node.js (JavaScript) | Parse verified templates and generate `.geo` files |
| Database | PostgreSQL (optional initially) | Store users, projects, extractions and history |

### Stack rules

**Language decision (confirmed):** The developer has chosen to keep the project entirely in JavaScript. Use JavaScript/Node.js for the frontend, backend, data processing, OCR orchestration and GeoBase file generation. Do not create Python scripts, Python services, `requirements.txt`, or a Python runtime dependency. If a chosen OCR engine only offers a Python implementation, first look for a JavaScript package, browser/server API, or an independently hosted OCR service that can be called from Node.js; explain the trade-offs before proposing an exception.

- Do not replace React.js or Node.js without approval.
- Keep GeoBase serialization in a dedicated Node.js service/module, not in React components.
- Use JavaScript/Node.js for application logic, data processing and file generation.
- Do not introduce Python as a runtime dependency for the MVP.
- React communicates with Node.js through documented API contracts.
- PostgreSQL is optional until persistence is needed.
- Do not add frameworks, services or dependencies without explaining their value.
- Inspect the repository and choose compatible maintained dependency versions; do not invent versions.

---

## 4. Architecture and responsibilities

```text
React frontend
  Upload | Camera | Preview | Review | Export
                    |
                 HTTP/JSON
                    |
Node.js backend/API
  Upload validation | Jobs | Validation | Projects
          |                         |
          v                         v
 OCR / Vision pipeline       Node.js GeoBase generator
 PaddleOCR / Tesseract       Parse / serialize / validate
          |                         |
          v                         v
 Extracted point data          Generated .geo file
          |                         |
          +-----------+-------------+
                      |
                React download
```

### React frontend

- Upload supported files and capture images where supported.
- Show upload and processing progress.
- Display extracted point records.
- Allow editing point identifiers and X/Y/Z values.
- Show confidence indicators and warnings.
- Provide column mapping and export settings.
- Download generated files only after backend success.

### Node.js backend

- Receive and validate uploads.
- Enforce file type and size limits.
- Create and track extraction jobs.
- Call OCR/vision components.
- Normalize and validate records.
- Call the Node.js generator.
- Provide safe access to generated downloads.
- Return consistent status and error responses.

### Node.js GeoBase generator

- Accept structured point data and verified export settings.
- Use a known-good GeoBase template or verified format profile.
- Preserve required headers/configuration.
- Serialize point records using confirmed rules.
- Preserve required encoding and line endings using Node.js Buffer and filesystem APIs where appropriate.
- Validate generated output.
- Never overwrite the original template.

### OCR/vision

- Extract text and table structure.
- Preserve source page/row/bounding-box information where possible.
- Return confidence values where supported.
- Never silently alter numeric values.
- Send ambiguous results to human review.

---

## 5. Non-negotiable coordinate accuracy rules

Coordinate accuracy is the most important quality requirement.

1. Never silently swap X and Y.
2. Never silently round or alter coordinate values.
3. Never invent an unreadable digit or missing coordinate.
4. Never invent point identifiers unless the user explicitly selects auto-naming.
5. Do not assume missing Z is zero; use an explicit user-selected policy.
6. Preserve raw OCR text for uncertain values.
7. Keep confidence and source-location metadata where available.
8. Highlight suspicious or uncertain values.
9. Require user review before final export.
10. Keep the original uploaded document unchanged.
11. Keep raw extraction separate from user corrections.
12. Make numeric parsing and GeoBase serialization deterministic.

**AI assists recognition; deterministic code parses and validates numeric data.** A Vision LLM may suggest interpretations, but it must not be the final authority for coordinate correctness.

---

## 6. Core data contracts

Use a consistent normalized structure. This is a starting contract; update it deliberately if implementation needs change.

### Coordinate point

```ts
type CoordinatePoint = {
  id: string;                 // Internal unique ID
  lineNumber?: number;
  element: "Point";
  pointId: string;             // Survey ID, e.g. B1, P1, ST01
  x: string | null;            // Preserve decimal text
  y: string | null;
  z: string | null;
  symbol?: string | null;
  reviewed: boolean;
  needsReview: boolean;
  warnings: string[];
  confidence?: {
    pointId?: number;
    x?: number;
    y?: number;
    z?: number;
  };
  source?: {
    fileName?: string;
    page?: number;
    row?: number;
    boundingBox?: [number, number, number, number];
    rawText?: string;
  };
};
```

Keep coordinate values as strings through extraction and review to avoid accidental floating-point precision loss. Parse separately for validation and calculations. Retain the original text.

### Extraction

```ts
type Extraction = {
  id: string;
  projectName?: string;
  originalFileName: string;
  status:
    | "uploaded"
    | "processing"
    | "review_required"
    | "ready_to_export"
    | "exported"
    | "failed";
  detectedHeaders?: string[];
  selectedColumns?: {
    pointId?: string;
    x?: string;
    y?: string;
    z?: string;
    symbol?: string;
  };
  projection?: string;
  points: CoordinatePoint[];
  createdAt: string;
  updatedAt: string;
};
```

### Export settings

```ts
type GeoBaseExportSettings = {
  templateId: string;
  projectionName?: string;
  missingAltitudePolicy: "ask" | "zero" | "reject";
  coordinatePrecision?: number;
  includeSymbols: boolean;
};
```

These are application-level proposals, not claims about all options supported by the `.geo` format. Do not expose settings until their output behavior is verified.

---

## 7. GeoBase `.geo` format — strict rules

A user supplied a working sample named `BL3-PL5.geo`. It contains configuration records including `Option_Correc`, `Option_Projec`, `Option_Nivell` and `Option_Planim`, followed by point records resembling:

```text
000001  Point            P1               0  536884.090200  459526.055500     0.000000
000002  Point            P2               0  536904.382900  459518.975300     0.000000
```

The COVADIS point-edit dialog shows:
- Numéro de ligne
- Matricule du point
- X = abscisse
- Y = ordonnée
- Z = altitude
- Symbole associé
- Invariant controls

The COVADIS list shows:
- Ligne
- Élément
- Matricule
- Paramètres
- Symbole

### Unknown format details — do not guess

The exact meaning of every field, numeric flag between point ID and X, field widths, symbol representation, invariant flags, encoding, line endings, projection behavior and version differences still require verification.

### Required investigation

1. Inspect known-good `.geo` files as raw text/bytes.
2. Collect more examples with different point counts/settings if available.
3. Determine every record field and its meaning.
4. Confirm field widths and whitespace rules.
5. Confirm encoding and line endings.
6. Confirm symbol and invariant storage.
7. Confirm projection/header behavior.
8. Build the serializer only from verified rules.
9. Generate a one-point file.
10. Open it in the target COVADIS version.
11. Confirm the point ID and X/Y/Z values.
12. Test multiple points and edge cases.
13. Compare generated output with a file saved by COVADIS.

### GeoBase safety rules

- Never overwrite the source template.
- Never guess the format based only on visual spacing.
- Preserve required header/configuration records.
- Keep serialization in a dedicated JavaScript/Node.js module.
- Add automated tests for every confirmed serialization rule.
- Do not claim compatibility until a generated file has been opened and checked in COVADIS.

**First GeoBase milestone:** A Node.js module generates a valid one-point file from a verified template, and that file opens in the target COVADIS installation with the expected point values.

---

## 8. OCR and computer vision

### OCR adapter

Keep OCR behind a replaceable interface so PaddleOCR or Tesseract can be changed without rewriting the application.

Conceptual interface:

```ts
type OCRResult = {
  text: string;
  confidence?: number;
  page?: number;
  boundingBox?: [number, number, number, number];
};

interface OCRProvider {
  extract(filePath: string): Promise<OCRResult[]>;
}
```

The implementation should use a JavaScript-compatible OCR library or call an OCR provider/service through a replaceable Node.js adapter. Choose the simplest reliable MVP approach.

### Suggested pipeline

1. Identify file type.
2. Extract text directly from digital PDFs where possible.
3. Render scanned PDF pages to images when necessary.
4. Correct orientation and deskew.
5. Improve contrast/denoise where useful.
6. Detect table regions.
7. Run OCR.
8. Identify rows and columns.
9. Parse point IDs and coordinate strings.
10. Attach confidence and source metadata.
11. Validate and send results to review.

### PaddleOCR vs Tesseract

Test both on real, permissioned sample documents. Compare:
- Coordinate digit accuracy.
- Decimal point/comma recognition.
- Table layout handling.
- Processing speed.
- Installation/deployment complexity.
- CPU/RAM needs.
- Language support.

Choose based on measured results, not popularity alone.

### Vision LLM

May help interpret unusual layouts, suggest headers, locate tables and propose column mappings. It must not invent unreadable digits, silently correct coordinates, decide ambiguous X/Y mapping without confirmation or export unreviewed results.

---

## 9. File input and upload security

### Initial target formats

Prioritize PDF, JPG/JPEG, PNG, XLSX and CSV. Later candidates: DOCX, TIFF, HEIC, camera capture, multi-page batch processing and experimental handwriting recognition.

### Upload rules

- Validate actual file content where practical, not just extension.
- Apply configurable file-size limits.
- Generate safe internal filenames.
- Never trust user-provided paths.
- Store uploads outside public executable directories.
- Never execute uploaded content.
- Use temporary storage and cleanup policies.
- Return clear errors for unsupported, corrupted or oversized files.
- Do not expose server filesystem paths to the browser.

---

## 10. API conventions

Suggested MVP routes:

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/extractions` | Upload source and start extraction |
| GET | `/api/extractions/:id` | Get status and results |
| PATCH | `/api/extractions/:id/points` | Save edited points |
| POST | `/api/extractions/:id/validate` | Validate records |
| POST | `/api/extractions/:id/export/geobase` | Generate GeoBase |
| GET | `/api/exports/:id/download` | Download `.geo` |
| DELETE | `/api/extractions/:id` | Delete extraction and files |

Use a consistent response shape:

```json
{
  "success": true,
  "data": {},
  "error": null
}
```

Failure example:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "INVALID_FILE_TYPE",
    "message": "This file type is not supported."
  }
}
```

API rules:
- Validate all request bodies.
- Use suitable HTTP status codes.
- Use consistent error codes.
- Do not return stack traces, secrets or internal paths.
- Make long OCR jobs asynchronous when needed.
- Return a job/extraction ID and expose a status endpoint.
- Document request and response contracts.
- Check user ownership when authentication is introduced.

---

## 11. Frontend guidance

### Design priorities

Professional, uncluttered, responsive, quick to use, clear about errors and uncertainty, and suitable for French- and English-speaking users. Avoid spending time on decorative animations before the core workflow works.

### Main screens

1. Home/dashboard.
2. New extraction/upload.
3. Document preview.
4. Column mapping.
5. Extraction review table.
6. Export settings.
7. Export result/download.
8. Project history (later).

### Coordinate review table

| Point | X | Y | Z | Status |
|---|---:|---:|---:|---|
| B1 | 535768.0000 | 460366.0000 | 0.000 | Reviewed |
| B2 | 535780.0000 | 460380.0000 | 0.000 | Needs review |

Illustrative values only.

The table should support inline editing, adding/deleting rows, warnings, source inspection for uncertain values, row review status, search/filter for large lists and a visible point count.

Always show upload progress, processing status, detected point count, warning count and export status. Do not show success until the backend confirms it.

---

## 12. Validation and error handling

### Required checks

- Blank point identifier (unless an explicit auto-naming option is selected).
- Missing X or Y.
- Invalid numeric X/Y/Z.
- Missing Z according to selected policy.
- Duplicate point identifiers.
- Duplicate coordinate pairs (warn; never automatically delete).
- Decimal separator ambiguity.
- Suspicious coordinate values.
- Repeated headers misread as data.
- Potential row shifts.
- Possible X/Y swap.

Do not hardcode Cameroon coordinate ranges as universal rules. Coordinate ranges depend on the selected coordinate reference system. Use projection-aware warnings only when the projection is known and rules are reliable.

### Suggested error codes

- `INVALID_FILE_TYPE`
- `FILE_TOO_LARGE`
- `FILE_READ_FAILED`
- `PDF_CONVERSION_FAILED`
- `OCR_FAILED`
- `NO_COORDINATE_TABLE_FOUND`
- `COLUMN_MAPPING_REQUIRED`
- `INVALID_COORDINATE`
- `MISSING_REQUIRED_FIELD`
- `GEOBASE_TEMPLATE_INVALID`
- `GEOBASE_GENERATION_FAILED`
- `EXPORT_NOT_READY`

Messages should explain what happened and what the user can do next. Never hide errors with empty catch blocks or remove validation just to make an error disappear.

---

## 13. Security and privacy

Coordinate documents may contain sensitive land/property information.

- Validate uploads and restrict size/type.
- Use safe filenames and controlled storage.
- Protect original uploads and generated files.
- Add access controls when accounts exist.
- Never accept arbitrary filesystem paths from users.
- Never expose unrestricted shell execution or arbitrary code execution.
- Keep secrets in environment variables.
- Exclude `.env` from Git; commit only `.env.example` placeholders.
- Define deletion and retention policies.
- Avoid logging full coordinate datasets unnecessarily.
- Do not use customer files to train models without explicit permission.
- Ensure users can access only their own projects unless sharing is explicitly implemented.

---

## 14. Database guidance

PostgreSQL is optional for the first prototype. Start without it if a safe demonstration can be built using temporary files and in-memory job state. Add PostgreSQL when accounts, project history, persistence, team access or billing are required.

Potential tables later:
- `users`
- `projects`
- `uploads`
- `extractions`
- `coordinate_points`
- `export_jobs`
- `generated_files`
- `geobase_templates`

Use migrations for schema changes. Avoid storing large file contents in PostgreSQL without a clear reason; store metadata and use suitable file/object storage.

---

## 15. Testing requirements

### Unit tests

Test numeric parsing, decimal separators, point IDs, column mapping, duplicate detection, missing fields, point numbering, GeoBase serialization, line endings and encoding.

### OCR test fixtures

Use permissioned samples:
- Clean printed table.
- Scanned table.
- Rotated/low-contrast image.
- Different headers.
- Decimal comma and decimal point.
- Missing Z.
- Long point names.
- Multi-page PDF.
- Confusing digits.

Maintain manually verified expected results for each fixture.

### Integration tests

Test React upload → Node.js API → OCR worker → normalized data → validation → Node.js GeoBase generator → download. Test failures at each stage.

### COVADIS acceptance tests

A generated file is not verified until opened in the target COVADIS installation. Confirm:
- File opens without error.
- Expected point count appears.
- Point IDs are correct.
- X/Y/Z values are correct.
- Projection/configuration is preserved.
- No points are missing or duplicated.
- Symbols behave correctly if supported.

Record the COVADIS version used for each test.

---

## 16. How to work on every coding task

### Step 1 — Understand
Read relevant code and requirements. Identify inputs, outputs and dependencies. Ask one focused question only if an essential requirement is unclear.

### Step 2 — Plan
For substantial work, briefly state:
- What will change.
- Which files/modules are involved.
- Assumptions.
- How it will be tested.

### Step 3 — Implement
Make the smallest complete change. Follow existing conventions. Avoid unrelated refactoring and unnecessary dependencies.

### Step 4 — Test
Run relevant tests, lint/type checks if configured, and test the actual workflow where practical. Test failure states too.

### Step 5 — Report
Summarize what changed, files touched, commands/tests run, pass/fail status, known limitations and the next useful task.

Never claim a test passed if it was not run.

---

## 17. Debugging rules

When a bug is reported:

1. Inspect the error and relevant code.
2. Reproduce the issue if possible.
3. Find the root cause before changing code.
4. Explain the cause in understandable language.
5. Make the smallest safe fix.
6. Add a regression test where practical.
7. Run the relevant test again.
8. Explain how the developer can verify the fix.

If no error is visible, inspect browser console, network requests, backend logs and worker output systematically. Do not randomly rewrite the application or suppress errors.

---

## 18. Git and code quality

- Keep `main` stable.
- Use feature branches for substantial changes.
- Commit small logical changes with descriptive messages.
- Review diffs before committing.
- Never commit `.env`, secrets, private survey documents or customer data.
- Use synthetic or permissioned test fixtures.
- Use clear names and focused functions.
- Avoid giant components and route files.
- Separate OCR, parsing, validation and serialization.
- Avoid duplicated business rules.
- Comment non-obvious GeoBase rules.
- Keep TypeScript types aligned with API contracts if TypeScript is used.
- Keep Node.js logic deterministic and testable.

---

## 19. Environment configuration

Use environment variables only for values actually required by the implementation. Potential `.env.example` entries:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=
UPLOAD_DIR=
GENERATED_FILES_DIR=
OCR_PROVIDER=
VISION_API_KEY=
```

Rules:
- Never commit real secrets.
- Validate required variables at startup.
- Provide clear setup errors.
- - Document system dependencies for OCR and PDF processing.

---

## 20. Suggested repository structure

Adapt to the existing repository; do not force a restructure.

```text
geoextract-ai/
├── apps/
│   ├── web/                    # React frontend
│   │   └── src/
│   │       ├── components/
│   │       ├── pages/
│   │       ├── features/
│   │       ├── services/
│   │       ├── hooks/
│   │       └── types/
│   └── api/                    # Node.js backend
│       └── src/
│           ├── routes/
│           ├── controllers/
│           ├── services/
│           ├── middleware/
│           ├── validators/
│           ├── jobs/
│           └── types/
├── services/
│   ├── geobase-generator/      # Node.js GeoBase parser/generator
│   │   ├── src/
│   │   └── tests/
│   └── ocr-worker/
│       ├── src/
│       └── tests/
├── packages/
│   └── shared-types/
├── samples/
│   ├── input-documents/
│   └── geobase-fixtures/
├── docs/
├── coding.md
├── GeoExtract_AI_Project_Master_Specification.md
├── .env.example
├── .gitignore
└── README.md
```

This is a proposal. Do not create every folder until needed.

---

## 21. MVP implementation order

### Milestone 1 — Prove GeoBase output
- Inspect the supplied `.geo` file.
- Obtain additional known-good examples if possible.
- Determine record structure and field meanings.
- Build a Node.js parser/serializer.
- Generate a one-point file.
- Open it in COVADIS and verify values.

**Done when:** The generated file opens in the target COVADIS version and displays the correct point.

### Milestone 2 — Manual-data prototype
- Build a simple React interface for entering/pasting coordinate rows.
- Send structured points to Node.js.
- Call the Node.js generator.
- Download the `.geo`.
- Test in COVADIS.

This proves the export pipeline before adding OCR complexity.

### Milestone 3 — Upload and OCR
- Add PDF/image uploads.
- Extract text and detect coordinate rows.
- Parse IDs and X/Y/Z.
- Show extracted points in the review table.

### Milestone 4 — Validation and correction
- Add column mapping.
- Add warnings/confidence indicators.
- Add inline editing and source comparison.
- Add export readiness checks.

### Milestone 5 — Broader inputs
- Add XLSX and CSV.
- Add multi-page PDF.
- Add camera capture.
- Add more table layouts.

### Milestone 6 — Product features
- Add PostgreSQL if required.
- Add accounts and project history.
- Add subscription/payment features only after market validation.

---

## 22. Definition of done

A coding task is complete only when:
- Requested behavior is implemented.
- Existing behavior has not been unintentionally broken.
- Relevant validation and error states exist.
- Tests have been run, or inability to run them is disclosed.
- Documentation is updated when necessary.
- No secrets or private data were committed.
- The developer receives a clear summary.

The MVP is complete when a user can upload a supported coordinate document, extract point IDs and coordinates, review/correct the data, generate a `.geo` file using verified format rules, open it in the target COVADIS installation and confirm every expected point/value.

---

## 23. Communication style for the AI coding agent

The developer is learning while building. Keep explanations practical and understandable.

When giving code:
- Say exactly where each file belongs.
- Provide complete code for new files.
- For edits, identify the file and exact section.
- Explain how snippets connect to the rest of the application.
- Explain commands and setup steps.
- Do not assume advanced programming knowledge.

When making architecture decisions:
- Explain why.
- State trade-offs.
- Separate confirmed facts from suggestions.
- Ask before major or irreversible changes.

Avoid overwhelming the developer with many questions. Ask only what is needed for the current task.

---

## 24. Current project status

At the time this guide was written:

- Product concept and initial workflow are defined.
- React.js and Node.js are selected as the application stack; the project will use JavaScript throughout.
- PaddleOCR and Tesseract are candidate OCR engines.
- Computer Vision / Vision LLM is planned for document understanding.
- PostgreSQL is optional for the initial MVP.
- A sample `.geo` file and COVADIS screenshots have been supplied.
- The GeoBase format is not yet fully reverse-engineered or verified.
- No generated file may be called COVADIS-compatible until opened and checked in the target installation.
- First priority: prove GeoBase generation with a minimal known point using Node.js.

Update this section as development progresses.

---

## 25. First instruction to the coding agent

When the repository is opened for the first time, do not immediately generate the whole application.

1. Inspect and report the repository structure.
2. Read `coding.md` and `GeoExtract_AI_Project_Master_Specification.md`.
3. Identify whether the React.js and Node.js environments are configured.
4. Locate available `.geo` fixtures.
5. Report what is implemented and what is missing.
6. Propose the smallest next milestone.
7. Wait for developer approval before large architectural changes.

**Use JavaScript/Node.js throughout the application. Start with a verified, working GeoBase export pipeline. Then build the AI extraction workflow around it.**

---

**End of `coding.md`.**
