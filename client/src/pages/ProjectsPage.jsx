import { ArrowDownUp, FolderKanban, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import PageHeading from '../components/PageHeading.jsx'
import ProjectTable from '../components/ProjectTable.jsx'
import { demoProjects } from '../data/dashboardData.js'

function ProjectsPage() {
  const { searchQuery, setSearchQuery } = useOutletContext()

  return (
    <div className="content-page">
      <PageHeading
        eyebrow="YOUR WORKSPACE"
        title="My Projects"
        description="Keep coordinate jobs organized from source document to reviewed point list."
        action={
          <Link className="button button--primary" to="/new-extraction">
            <Plus size={17} /> New project
          </Link>
        }
      />

      <div className="demo-notice">
        <span className="demo-notice__icon"><FolderKanban size={15} /></span>
        <p><strong>{demoProjects.length} example projects:</strong> these rows demonstrate the project list layout and are not saved records.</p>
      </div>

      <section className="surface-card projects-list-card">
        <div className="projects-toolbar">
          <div className="projects-toolbar__count">
            <strong>Project history</strong>
            <span>{demoProjects.length} examples</span>
          </div>
          <div className="projects-toolbar__controls">
            <span className="projects-inline-search"><Search size={16} /><span>{searchQuery || 'Use the search above'}</span></span>
            <button type="button" className="button button--subtle" disabled aria-label="Filter projects (preview only)">
              <SlidersHorizontal size={16} /> Filter
            </button>
            <button type="button" className="button button--subtle projects-sort" disabled aria-label="Sort projects (preview only)">
              <ArrowDownUp size={16} /> Sort
            </button>
          </div>
        </div>
        <ProjectTable searchQuery={searchQuery} onClearSearch={() => setSearchQuery('')} />
        <div className="projects-list-card__footer">
          <span>Showing example projects only</span>
          <Link to="/new-extraction">Start a new extraction <Plus size={14} /></Link>
        </div>
      </section>

      <div className="project-empty-note">
        <span className="project-empty-note__mark"><FolderKanban size={19} /></span>
        <span><strong>Project history is not connected yet</strong><small>New workspaces will appear here after project storage is implemented.</small></span>
      </div>
    </div>
  )
}

export default ProjectsPage
