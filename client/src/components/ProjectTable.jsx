import { ArrowUpRight, FolderSearch, MoreHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { demoProjects } from '../data/dashboardData.js'
import AssetFrame from './AssetFrame.jsx'
import StatusBadge from './StatusBadge.jsx'

function ProjectTable({ searchQuery = '', onClearSearch, limit }) {
  const [selectedProject, setSelectedProject] = useState(null)
  const normalizedQuery = searchQuery.trim().toLowerCase()
  const matchingProjects = demoProjects.filter((project) =>
    `${project.name} ${project.location} ${project.status}`.toLowerCase().includes(normalizedQuery),
  )
  const visibleProjects = limit ? matchingProjects.slice(0, limit) : matchingProjects

  return (
    <>
      <div className="table-scroll" role="region" aria-label="Scrollable project table" tabIndex={0}>
        <table className="project-table">
          <thead>
            <tr>
              <th scope="col">PROJECT NAME</th>
              <th scope="col">DATE CREATED</th>
              <th scope="col">POINTS</th>
              <th scope="col">STATUS</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visibleProjects.map((project) => (
              <tr key={project.id}>
                <td>
                  <div className="project-name-cell">
                    <span className={`project-name-cell__icon project-name-cell__icon--${project.tone}`}>
                      <AssetFrame kind="project" projectId={project.id} />
                    </span>
                    <span>
                      <strong>{project.name}</strong>
                      <small>{project.location}</small>
                    </span>
                  </div>
                </td>
                <td className="table-date">{project.date}</td>
                <td><span className="point-count">{project.points}</span></td>
                <td><StatusBadge tone={project.tone}>{project.status}</StatusBadge></td>
                <td>
                  <button
                    type="button"
                    className="icon-button table-action"
                    aria-label={`View ${project.name} sample details`}
                    onClick={() => setSelectedProject(project)}
                  >
                    <MoreHorizontal size={19} />
                  </button>
                </td>
              </tr>
            ))}
            {visibleProjects.length === 0 && (
              <tr>
                <td className="table-empty" colSpan="5">
                  <div className="table-empty__state">
                    <FolderSearch size={20} aria-hidden="true" />
                    <strong>No matching projects</strong>
                    <span>
                      No example project matches “{searchQuery}”. Search by project name, location or status.
                    </span>
                    {onClearSearch && (
                      <button type="button" className="table-empty__clear" onClick={onClearSearch}>
                        Clear search
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {selectedProject && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedProject(null)
          }}
        >
          <section className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="project-dialog-title">
            <div className="dialog-card__topline">
              <span className="demo-pill">DEMO PROJECT</span>
              <button
                type="button"
                className="icon-button"
                aria-label="Close project details"
                onClick={() => setSelectedProject(null)}
              >
                <MoreHorizontal size={19} />
              </button>
            </div>
            <h2 id="project-dialog-title">{selectedProject.name}</h2>
            <p>{selectedProject.location} · Created {selectedProject.date}</p>
            <div className="dialog-card__summary">
              <span><strong>{selectedProject.points}</strong> sample points</span>
              <StatusBadge tone={selectedProject.tone}>{selectedProject.status}</StatusBadge>
            </div>
            <p className="dialog-card__note">This example project is demonstration content. Project records are not connected to storage.</p>
            <button type="button" className="button button--primary dialog-card__button" onClick={() => setSelectedProject(null)}>
              Close preview <ArrowUpRight size={16} />
            </button>
          </section>
        </div>
      )}
    </>
  )
}

export function ProjectTableFooter({ to = '/projects' }) {
  return (
    <Link className="table-footer-link" to={to}>
      View all projects <ArrowUpRight size={15} aria-hidden="true" />
    </Link>
  )
}

export default ProjectTable
