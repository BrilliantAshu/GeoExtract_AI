import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileImage,
  FilePlus2,
  FileText,
  FolderKanban,
  MapPinned,
  ScanLine,
  Upload,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import ActivityList from '../components/ActivityList.jsx'
import AssetFrame from '../components/AssetFrame.jsx'
import ProjectTable, { ProjectTableFooter } from '../components/ProjectTable.jsx'
import SectionHeading from '../components/SectionHeading.jsx'
import StatCard from '../components/StatCard.jsx'

const quickActions = [
  {
    title: 'Upload a document',
    description: 'Start with a PDF, spreadsheet or image.',
    icon: Upload,
    tone: 'blue',
    to: '/new-extraction',
  },
  {
    title: 'Take a photo',
    description: 'Capture a printed coordinate sheet.',
    icon: FileImage,
    tone: 'gold',
    to: '/new-extraction',
    state: { workflow: 'capture' },
  },
  {
    title: 'Browse projects',
    description: 'Find a project in your workspace.',
    icon: FolderKanban,
    tone: 'green',
    to: '/projects',
  },
  {
    title: 'Prepare GeoBase',
    description: 'Review what is needed before export.',
    icon: FileText,
    tone: 'navy',
    to: '/new-extraction',
    state: { workflow: 'geobase' },
  },
]

function DashboardPage() {
  const { searchQuery, setSearchQuery } = useOutletContext()

  return (
    <div className="dashboard-page">
      <section className="welcome-panel">
        <div className="welcome-panel__copy">
          <div className="welcome-panel__eyebrow">
            <span className="welcome-panel__eyebrow-dot" />
            YOUR SURVEY WORKSPACE
          </div>
          <h1>Welcome back!</h1>
          <p>Manage your coordinate extraction projects from one place.</p>
          <div className="welcome-panel__actions">
            <Link to="/new-extraction" className="button button--primary">
              <FilePlus2 size={17} aria-hidden="true" />
              New project
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <span className="welcome-panel__date">Plan · Review · Export</span>
          </div>
        </div>
        <AssetFrame kind="hero" />
        <div className="welcome-panel__demo"><span /> Sample workspace</div>
      </section>

      <div className="demo-notice">
        <span className="demo-notice__icon"><AlertTriangle size={15} /></span>
        <p><strong>Preview data:</strong> project totals, activity and progress below are illustrative examples, not live records.</p>
      </div>

      <section className="stats-grid" aria-label="Sample project statistics">
        <StatCard label="Total projects" value="24" note="Example workspace total" icon={FolderKanban} tone="blue" />
        <StatCard label="Completed" value="16" note="Example completed projects" icon={CheckCircle2} tone="green" />
        <StatCard label="In progress" value="06" note="Example projects underway" icon={Clock3} tone="gold" />
        <StatCard label="Needs attention" value="02" note="Example review flags" icon={AlertTriangle} tone="red" />
      </section>

      <section className="dashboard-section" aria-labelledby="quick-actions-title">
        <SectionHeading
          eyebrow="GET STARTED"
          title="Quick actions"
          description="Pick up where your next field task begins."
        />
        <div className="quick-actions-grid">
          {quickActions.map((action) => {
            const Icon = action.icon
            return (
              <Link className="quick-action-card" to={action.to} state={action.state} key={action.title}>
                <span className={`quick-action-card__icon quick-action-card__icon--${action.tone}`}>
                  <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span className="quick-action-card__copy">
                  <strong>{action.title}</strong>
                  <span>{action.description}</span>
                </span>
                <ArrowUpRight className="quick-action-card__arrow" size={17} aria-hidden="true" />
              </Link>
            )
          })}
        </div>
      </section>

      <section className="dashboard-lower-grid">
        <div className="surface-card recent-projects-card">
          <div className="surface-card__heading">
            <SectionHeading
              eyebrow="WORKSPACE"
              title="Recent projects"
              description="A snapshot of example survey work."
              action={<span className="demo-pill">DEMO DATA</span>}
            />
          </div>
          <ProjectTable searchQuery={searchQuery} onClearSearch={() => setSearchQuery('')} limit={4} />
          <div className="surface-card__footer"><ProjectTableFooter /></div>
        </div>

        <div className="right-rail">
          <div className="surface-card activity-card">
            <div className="surface-card__heading">
              <SectionHeading
                eyebrow="WORKSPACE FEED"
                title="Recent activity"
                description="Example timeline · not live"
                action={<button type="button" className="icon-button activity-card__more" aria-label="Activity options">···</button>}
              />
            </div>
            <ActivityList />
            <div className="activity-card__disclaimer">Illustrative activity only. No documents have been processed.</div>
          </div>

          <div className="surface-card extraction-card">
            <div className="extraction-card__heading">
              <span className="extraction-card__icon"><ScanLine size={17} /></span>
              <span>
                <strong>Extraction overview</strong>
                <small>Demo progress · not a live job</small>
              </span>
              <span className="demo-pill">SAMPLE</span>
            </div>
            <div className="extraction-card__project">
              <span className="extraction-card__file"><FileText size={17} /></span>
              <span><strong>Mungo River Survey</strong><small>coordinates.pdf · example</small></span>
              <span className="extraction-card__percent">74%</span>
            </div>
            <div className="progress-track" role="img" aria-label="Example extraction progress: 74 percent">
              <span style={{ width: '74%' }} />
            </div>
            <div className="extraction-card__summary">
              <span><MapPinned size={14} /> 48 sample points</span>
              <span><AlertTriangle size={14} /> 2 need review</span>
            </div>
            <Link className="extraction-card__link" to="/new-extraction">
              Explore the review workflow <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default DashboardPage
