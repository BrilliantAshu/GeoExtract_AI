import {
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  FileCheck2,
  MapPinned,
  ScanLine,
  ShieldCheck,
} from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'

const workflowStages = [
  { number: '01', title: 'Extract', description: 'Read point identifiers and coordinate candidates from a source.', icon: ScanLine },
  { number: '02', title: 'Validate', description: 'Review every value and resolve uncertainties before use.', icon: ShieldCheck },
  { number: '03', title: 'Export', description: 'Prepare a verified GeoBase file for a supported COVADIS workflow.', icon: FileCheck2 },
]

function AboutPage() {
  return (
    <div className="content-page">
      <PageHeading
        eyebrow="OUR PURPOSE"
        title="From Document to Coordinates"
        description="GeoExtract AI is being designed to make coordinate preparation clearer, more careful and less repetitive."
        action={<span className="about-version"><span /> Frontend milestone · Preview</span>}
      />

      <section className="about-hero surface-card">
        <div className="about-hero__brand">
          <span className="about-hero__mark"><MapPinned size={25} /></span>
          <span>GeoExtract <strong>AI</strong></span>
        </div>
        <div className="about-hero__copy">
          <p className="eyebrow">BUILT FOR SURVEY WORKFLOWS</p>
          <h2>Less retyping. More confidence in every point.</h2>
          <p>The product vision is a thoughtful bridge between coordinate documents and COVADIS GeoBase workflows, with people reviewing the numbers before they are used.</p>
        </div>
        <div className="about-hero__statement"><CircleDot size={17} /> AI assists recognition. People verify coordinates.</div>
      </section>

      <div className="about-principles-grid">
        <article className="principle-card">
          <span className="principle-card__icon principle-card__icon--blue"><ScanLine size={18} /></span>
          <h3>Document-first</h3>
          <p>Designed around coordinate sheets, scanned documents and the details that make each survey source different.</p>
        </article>
        <article className="principle-card">
          <span className="principle-card__icon principle-card__icon--green"><ShieldCheck size={18} /></span>
          <h3>Review before reliance</h3>
          <p>Numeric values should remain visible, editable and subject to careful review—never silently “fixed.”</p>
        </article>
        <article className="principle-card">
          <span className="principle-card__icon principle-card__icon--gold"><CheckCircle2 size={18} /></span>
          <h3>Honest about readiness</h3>
          <p>OCR, AI extraction, project storage and GeoBase export are planned, but are not connected in this frontend preview.</p>
        </article>
      </div>

      <section className="surface-card about-workflow">
        <div className="section-heading">
          <div><p className="eyebrow">PRODUCT DIRECTION</p><h2>A careful three-step workflow</h2><p>Each stage is a product goal, not a claim about a working integration.</p></div>
          <span className="demo-pill">PLANNED</span>
        </div>
        <div className="workflow-stages">
          {workflowStages.map((stage, index) => {
            const Icon = stage.icon
            return (
              <div className="workflow-stage" key={stage.number}>
                <span className="workflow-stage__number">{stage.number}</span>
                <span className="workflow-stage__icon"><Icon size={18} /></span>
                <h3>{stage.title}</h3>
                <p>{stage.description}</p>
                {index < workflowStages.length - 1 && <ArrowUpRight className="workflow-stage__arrow" size={17} aria-hidden="true" />}
              </div>
            )
          })}
        </div>
      </section>

      <div className="about-bottom-note">
        <span><MapPinned size={17} /> GeoExtract AI <small>From Document to Coordinates</small></span>
        <span>Focused on reliable surveying workflows <i /> Built in milestones</span>
      </div>
    </div>
  )
}

export default AboutPage
