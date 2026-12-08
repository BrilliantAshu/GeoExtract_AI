import { ArrowUpRight, BookOpen, CircleHelp, FileQuestion, LifeBuoy, MessageCircle, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeading from '../components/PageHeading.jsx'

const faqs = [
  {
    question: 'Can I extract coordinates in this preview?',
    answer: 'Not yet. The document selector is an interface preview only. Files are not uploaded and OCR or AI extraction is not connected.',
  },
  {
    question: 'Are the projects and point counts real?',
    answer: 'No. Dashboard projects, activity, statistics and extraction progress are illustrative demonstration data.',
  },
  {
    question: 'Can I download a COVADIS GeoBase file?',
    answer: 'GeoBase generation is not connected. COVADIS compatibility will need to be verified against a known-good sample and the target installation before being described as supported.',
  },
  {
    question: 'How should coordinates be checked?',
    answer: 'Confirm point identifiers and X/Y values against the original source. Never assume a missing Z is zero or allow an unverified export.',
  },
]

function HelpPage() {
  return (
    <div className="content-page">
      <PageHeading
        eyebrow="HELP CENTER"
        title="How can we help?"
        description="Guidance for the GeoExtract AI workspace preview and the coordinate workflow ahead."
        action={<span className="help-status"><span /> Preview documentation</span>}
      />

      <div className="help-feature-grid">
        <Link className="help-feature-card" to="/new-extraction">
          <span className="help-feature-card__icon help-feature-card__icon--blue"><BookOpen size={19} /></span>
          <span><strong>Getting started</strong><small>Explore the document selection flow.</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <a className="help-feature-card" href="#common-questions">
          <span className="help-feature-card__icon help-feature-card__icon--gold"><FileQuestion size={19} /></span>
          <span><strong>Common questions</strong><small>Understand what is and is not connected.</small></span>
          <ArrowUpRight size={17} />
        </a>
        <a className="help-feature-card" href="#coordinate-safety">
          <span className="help-feature-card__icon help-feature-card__icon--green"><ShieldCheck size={19} /></span>
          <span><strong>Coordinate safety</strong><small>Keep review and accuracy front and center.</small></span>
          <ArrowUpRight size={17} />
        </a>
      </div>

      <div className="help-content-grid">
        <section className="surface-card faq-card" id="common-questions">
          <div className="section-heading">
            <div><p className="eyebrow">ANSWERS</p><h2>Common questions</h2><p>Clear expectations for this early interface.</p></div>
            <CircleHelp size={20} className="faq-card__heading-icon" />
          </div>
          <div className="faq-list">
            {faqs.map((faq) => (
              <details className="faq-item" key={faq.question}>
                <summary>{faq.question}<span aria-hidden="true">+</span></summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <aside className="surface-card support-card" id="coordinate-safety">
          <span className="support-card__icon"><LifeBuoy size={19} /></span>
          <p className="eyebrow">NEED A HAND?</p>
          <h2>Help us make this workflow useful.</h2>
          <p>This preview does not have a connected support inbox. For now, explore the interface and review coordinate safeguards in the project guides.</p>
          <Link className="button button--outline" to="/about"><MessageCircle size={16} /> About the project</Link>
          <div className="support-card__footnote">Support contact details will be added when a service channel is available.</div>
        </aside>
      </div>

      <div className="coordinate-reminder">
        <ShieldCheck size={18} />
        <span><strong>Survey data requires human verification.</strong> Never rely on unreviewed OCR or unverified coordinates for engineering or surveying work.</span>
      </div>
    </div>
  )
}

export default HelpPage
