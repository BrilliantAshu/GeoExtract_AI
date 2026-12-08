# AGENTS.md — GeoExtract AI

## 1. Project Identity

**Project Name:** GeoExtract AI  
**Tagline:** From Document to Coordinates  
**Purpose:** AI-powered coordinate extraction, validation and GeoBase file generation for AutoCAD COVADIS.

GeoExtract AI is a surveying productivity application designed to eliminate the tedious manual entry of X, Y and Z coordinates into COVADIS.

The application accepts coordinate information from documents, scanned files, images and camera captures. It extracts, organizes and validates the coordinates before generating a GeoBase `.geo` file for use in COVADIS.

**Primary objective:** Transform coordinate information from documents into structured, validated and exportable GeoBase files.

---

## 2. Permanent Instructions for AI Agents

These instructions must be followed throughout the entire development process.

1. Always read this file before making significant project changes.
2. Read `coding.md` for detailed development guidelines.
3. Read `GeoExtract_AI_Project_Master_Specification.md` for the full project requirements.
4. Understand the existing project structure before creating or modifying files.
5. Never recreate an existing file without inspecting it first.
6. Never delete existing code or functionality without a clear reason and approval.
7. Do not introduce unnecessary dependencies.
8. Do not make unrelated changes to files outside the current task.
9. Follow the existing coding conventions and architecture.
10. Build reusable, maintainable and scalable components.
11. Explain important implementation decisions.
12. Test new functionality before considering it complete.
13. Report errors and incomplete functionality honestly.
14. Never claim a feature works if it has not been tested.

**Important:** Do not blindly execute instructions that conflict with this document or the project's established architecture. Explain the conflict before proceeding.

---

## 3. Technology Stack

The entire application must use JavaScript.

| Application Layer | Technology |
|---|---|
| Frontend | React.js |
| Frontend tooling | Vite |
| Styling | Tailwind CSS |
| Navigation | React Router |
| Icons | Lucide React |
| Backend | Node.js |
| Backend framework | Express.js |
| API communication | REST API |
| Data format | JSON |
| Validation | Zod |
| File uploads | Multer |
| Database | PostgreSQL / Supabase |
| AI understanding | Vision LLM |
| OCR | Verified JavaScript-compatible integration or external OCR service |
| GeoBase generation | Node.js |

### Strict technology rules

- Use JavaScript ES modules throughout the application.
- Use `.js` and `.jsx` files where appropriate.
- Do not introduce Python scripts.
- Do not create Python microservices.
- Do not require a Python runtime.
- Do not use PHP as the backend.
- Do not introduce TypeScript unless explicitly approved.
- All coordinate processing and GeoBase file generation must be implemented in JavaScript.

If an OCR engine requires a native runtime or an external service, explain the integration requirements before implementing it. Keep the application's business logic and processing orchestration in JavaScript.

---

## 4. Project Architecture

Maintain a clear separation between the frontend and backend.

```text
GeoExtract-AI/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── context/
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── extraction/
│   │   ├── geobase/
│   │   └── app.js
│   ├── uploads/
│   ├── exports/
│   └── package.json
│
├── .github/
├── AGENTS.md
├── coding.md
├── GeoExtract_AI_Project_Master_Specification.md
└── README.md
```

This is the target architecture, not permission to recreate the entire project. Adapt it to the existing repository and introduce folders as they become necessary.

---

## 5. Product Design and Branding

The application must look like a modern, professional surveying and engineering software product.

### Official colour palette

| Colour | Hexadecimal | Usage |
|---|---|---|
| Deep Navy | `#071B3A` | Primary brand colour |
| Gold | `#FFBF24` | Main actions and highlights |
| Emerald Green | `#16A765` | Success and validation |
| Royal Blue | `#2563EB` | AI and technology elements |
| Light Background | `#F4F6FC` | Main workspace |
| White | `#FFFFFF` | Cards and content surfaces |

### Design principles

- Professional engineering and surveying appearance.
- Clean, modern and premium UI.
- Consistent spacing and typography.
- Clear visual hierarchy.
- Rounded cards and subtle shadows.
- Professional icons using Lucide React.
- Responsive layouts for desktop, tablet and mobile.
- Accessible contrast and readable text.
- Consistent navigation and reusable components.
- Avoid unnecessary animations and visual clutter.

### Important branding rules

Use the GeoExtract AI name and the tagline:

**From Document to Coordinates**

Maintain consistent branding across the landing page, authentication screens, dashboard and all application pages.

Do not randomly change the approved colour palette or logo.

---

## 6. Main Application Features

The application should eventually support the following features.

### A. Authentication

- User registration.
- User login.
- Password recovery.
- User profile management.
- Secure authentication.

### B. Dashboard

Display:

- Total projects.
- Completed projects.
- Projects in progress.
- Extraction issues.
- Recent projects.
- Quick actions.
- Recent activity.

### C. New Project

Allow users to:

- Create a project.
- Enter a project name.
- Add project descriptions.
- Upload coordinate documents.
- Upload scanned documents and images.
- Capture documents using a camera.
- Select supported input formats.

### D. Coordinate Extraction

The extraction system should:

- Identify coordinate tables.
- Recognize point identifiers.
- Extract X coordinates.
- Extract Y coordinates.
- Extract Z coordinates where available.
- Recognize different coordinate table layouts.
- Support multiple pages where possible.
- Identify uncertain or unreadable values.
- Preserve the original extracted information.

### E. Coordinate Review and Editing

Users must be able to:

- View extracted coordinates in a table.
- Edit point identifiers.
- Edit X, Y and Z values.
- Add new points.
- Delete incorrect points.
- Review extraction warnings.
- Correct OCR mistakes.
- Validate the records before export.

### F. Coordinate Validation

Validation should check:

- Missing point identifiers.
- Missing coordinate values.
- Invalid numerical values.
- Duplicate point identifiers.
- Duplicate records.
- Unexpected coordinate formats.
- Possible X/Y column confusion.
- Unreadable or low-confidence values.

Never silently modify coordinates to make them pass validation.

### G. Map Preview

Where sufficient information is available, provide:

- A coordinate-based point preview.
- Point labels.
- Basic spatial visualization.
- Zoom controls.
- Point selection.
- Coordinate inspection.

Do not invent geographic locations when the coordinate reference system is unknown.

### H. GeoBase Export

Users should be able to:

- Generate a `.geo` file.
- Download the generated file.
- Review export status.
- View export errors.
- Re-export after correcting coordinates.

The generated file must be tested against the target COVADIS version.

### I. My Projects

Include:

- Project history.
- Project search.
- Project status.
- Project details.
- Reopening previous projects.
- Editing saved coordinate records.
- Downloading previous exports.
- Deleting projects with confirmation.

### J. Settings

Include:

- General preferences.
- Account settings.
- Theme preferences.
- Notification preferences.
- OCR configuration where supported.
- Validation preferences.
- Storage and data management.

### K. Help & Support

Include:

- User guide.
- Frequently asked questions.
- Tutorials.
- Contact support.
- Troubleshooting information.

### L. About

Include:

- Project description.
- GeoExtract AI branding.
- Main capabilities.
- Application version.
- Developer information.

---

## 7. Coordinate Accuracy Rules

This is one of the most important sections of the entire project.

Surveying coordinates require accuracy. A small numerical error can affect an engineering or surveying project.

AI agents must follow these rules:

1. Never silently change an extracted coordinate.
2. Never automatically swap X and Y.
3. Never round coordinate values without user approval.
4. Never invent unreadable digits.
5. Never invent missing coordinate values.
6. Never assume a missing Z value is zero.
7. Never generate fake point identifiers.
8. Preserve the original extracted text.
9. Preserve user corrections separately from original extraction results.
10. Display uncertain values for manual review.
11. Require coordinate review before export.
12. Keep a record of validation errors.

### Example coordinate record

```json
{
  "pointId": "P1",
  "x": 536884.0902,
  "y": 459526.0555,
  "z": 0,
  "confidence": 0.98,
  "source": "document",
  "reviewStatus": "pending"
}
```

This is an illustrative data structure. The system must not interpret an example Z value as a rule that missing altitudes equal zero.

---

## 8. AI and OCR Instructions

AI should assist with document understanding and coordinate recognition.

It must not be responsible for silently deciding the final coordinate values.

### Required workflow

1. Receive the uploaded document.
2. Validate the file.
3. Process the document.
4. Detect coordinate tables.
5. Extract text and coordinate candidates.
6. Identify point identifiers and coordinate columns.
7. Organize the information into structured JavaScript objects.
8. Assign confidence information where supported.
9. Run deterministic validation.
10. Present results for user review.

### Important rules

- Retain the original document.
- Retain raw OCR output.
- Keep extraction and correction data separate.
- Allow users to correct incorrect extraction results.
- Clearly identify low-confidence values.
- Handle extraction failures gracefully.
- Do not assume every document has the same coordinate layout.

---

## 9. GeoBase File Generation Rules

The GeoBase generator is a core component of GeoExtract AI.

### Mandatory requirements

- Implement the generator using Node.js.
- Use JavaScript file-system operations.
- Preserve required configuration records.
- Preserve the original template.
- Generate output from validated coordinate records.
- Maintain the expected line structure.
- Handle numeric formatting carefully.
- Report invalid export records.
- Never overwrite original source files.

### COVADIS compatibility

Do not assume the `.geo` format is fully understood.

Before building a production generator:

1. Study the supplied known-good `.geo` sample.
2. Identify its configuration records.
3. Investigate record structure and field positions.
4. Determine encoding and line-ending requirements.
5. Determine how point identifiers and coordinate fields are represented.
6. Compare generated output against a known-good file.
7. Test with one point.
8. Open the generated file in the target COVADIS installation.
9. Verify the displayed point identifiers and X, Y and Z values.
10. Test multiple points before declaring the generator complete.

Never claim compatibility without successful testing.

---

## 10. Backend and API Rules

Keep the backend modular.

Suggested API endpoints:

```text
POST   /api/extractions
GET    /api/extractions/:id
PATCH  /api/extractions/:id/points
POST   /api/extractions/:id/validate
POST   /api/extractions/:id/export/geobase
GET    /api/exports/:id/download
DELETE /api/extractions/:id
```

Use:

- Controllers for request handling.
- Services for business logic.
- Routes for API organization.
- Middleware for authentication and file validation.
- Validators for request validation.
- Utilities for reusable functions.

Do not put the entire backend into one large file.

Use environment variables for secrets and configuration.

---

## 11. Frontend Development Rules

Build reusable React components.

Examples:

- Sidebar
- Navbar
- DashboardCard
- ProjectCard
- FileUploader
- ExtractionProgress
- CoordinateTable
- CoordinateEditor
- ValidationBadge
- MapPreview
- ExportPanel
- ConfirmationModal
- LoadingState
- EmptyState
- ErrorMessage

### UI requirements

- All main navigation links must work.
- Forms must validate user input.
- Buttons must perform their intended actions.
- Display loading states during processing.
- Display clear error and success messages.
- Avoid placeholder functionality presented as completed functionality.
- Use responsive layouts.
- Avoid duplicated component code.

Build the desktop experience and ensure mobile usability.

---

## 12. Security and File Handling

Uploaded documents must be handled securely.

Requirements:

- Validate file extensions and MIME types.
- Limit upload size.
- Generate safe filenames.
- Prevent directory traversal.
- Avoid executing uploaded files.
- Restrict access to user files.
- Protect sensitive environment variables.
- Avoid exposing API keys in frontend code.
- Implement appropriate authentication and authorization.
- Clean up temporary files when no longer required.

Never trust uploaded file contents simply because their extensions appear valid.

---

## 13. Database Rules

PostgreSQL/Supabase may be introduced when persistence is needed.

Possible entities include:

- Users
- Projects
- UploadedDocuments
- Extractions
- CoordinatePoints
- ValidationReports
- ExportedFiles

Do not introduce database complexity before the basic workflow is working.

Keep database access separate from business logic.

---

## 14. Testing Requirements

Test each important feature before moving forward.

### Frontend testing

- Navigation.
- Forms.
- Upload interface.
- Coordinate editing.
- Responsive layouts.
- Error handling.

### Backend testing

- API responses.
- Upload validation.
- Coordinate parsing.
- Coordinate validation.
- File handling.
- Export generation.

### GeoBase testing

- Single-point export.
- Multiple-point export.
- Decimal preservation.
- Point identifier preservation.
- Configuration preservation.
- Opening files in COVADIS.

Do not mark a feature as complete just because the application compiles.

---

## 15. Development Workflow

Follow this sequence unless the developer explicitly changes the priority.

### Phase 1: Project Setup

- Inspect repository.
- Configure React and Vite.
- Configure Node.js and Express.
- Establish the frontend/backend communication.
- Configure project scripts.

### Phase 2: Frontend UI

- Landing page.
- Authentication screens.
- Dashboard.
- My Projects.
- New Project.
- Extraction Results.
- Map Preview.
- Settings.
- Help & Support.
- About.
- Mobile responsiveness.

### Phase 3: Coordinate Management

- Coordinate data structures.
- Manual coordinate entry.
- Coordinate table.
- Editing and deletion.
- Validation.

### Phase 4: GeoBase Generator

- Study the sample file.
- Implement a parser and serializer.
- Generate test files.
- Test in COVADIS.

### Phase 5: Document Processing

- File uploads.
- OCR integration.
- AI-assisted extraction.
- Confidence handling.
- Review workflow.

### Phase 6: Persistence and Production

- Database.
- Authentication.
- Project history.
- Security.
- Testing.
- Deployment.

---

## 16. Git and Code Management

- Use meaningful commit messages.
- Do not commit `.env` files.
- Do not commit secrets or API keys.
- Keep `.gitignore` updated.
- Do not overwrite working code unnecessarily.
- Inspect Git status before major changes.
- Make logical, manageable commits.

---

## 17. How AI Agents Must Work

When given a development task:

1. Understand the requested feature.
2. Inspect the relevant existing files.
3. Read the applicable project documentation.
4. Identify dependencies and affected components.
5. Explain the implementation plan briefly.
6. Implement the feature using the existing architecture.
7. Test the implementation.
8. Fix errors introduced by the changes.
9. Summarize modified and created files.
10. Explain how the developer can test the feature.

### Avoid these behaviours

- Generating the entire application in one step.
- Replacing existing architecture without approval.
- Creating unnecessary files.
- Installing packages without justification.
- Changing the design system without approval.
- Using mock data as if it were real extracted data.
- Claiming integrations work without testing.
- Introducing Python into the application.
- Generating GeoBase files without understanding their format.

---

## 18. Definition of Done

A feature is complete only when:

- It meets the requested requirements.
- It follows the project's architecture.
- It uses the approved technology stack.
- It works as intended.
- It handles errors appropriately.
- It has been tested.
- It does not break existing functionality.
- Its implementation is documented where necessary.

---

## 19. Current Project Direction

GeoExtract AI is being developed as a professional, responsive web application.

The immediate priority is:

**Build the complete frontend UI using the approved GeoExtract AI designs and branding.**

After the UI is established, proceed with the backend and coordinate-processing functionality.

Do not jump directly into AI extraction before the basic project structure and manual coordinate workflow are working.

---

## 20. Final Instruction

You are assisting in developing GeoExtract AI as a serious surveying productivity solution.

Prioritize:

1. Coordinate accuracy.
2. COVADIS compatibility.
3. Reliable document processing.
4. Clean user experience.
5. Maintainable JavaScript code.
6. Security.
7. Practical functionality.

Always remember:

**GeoExtract AI — From Document to Coordinates.**

**Extract. Validate. Export.**