import { Bell, ChevronDown, Menu, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import BrandLogo from './BrandLogo.jsx'

function Topbar({
  title,
  searchQuery,
  onSearchChange,
  onMenuToggle,
  navigationExpanded,
  onNotificationToggle,
  onProfileToggle,
  notificationOpen,
  profileOpen,
}) {
  return (
    <header className="topbar">
      <div className="topbar__leading">
        <button
          type="button"
          className="icon-button topbar__menu"
          aria-label="Toggle navigation menu"
          aria-controls="main-navigation"
          aria-expanded={navigationExpanded}
          onClick={onMenuToggle}
        >
          <Menu size={20} />
        </button>
        <div className="topbar__mobile-brand"><BrandLogo compact /></div>
        <div className="topbar__title">
          <span>Workspace</span>
          <span className="topbar__title-divider">/</span>
          <strong>{title}</strong>
        </div>
      </div>

      <div className="topbar__tools">
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search projects</span>
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>

        <div className="topbar-popover-wrap">
          <button
            type="button"
            className={`icon-button topbar__notification${notificationOpen ? ' is-active' : ''}`}
            aria-label="Notifications"
            aria-expanded={notificationOpen}
            onClick={onNotificationToggle}
          >
            <Bell size={19} />
            <span className="notification-dot" aria-hidden="true" />
          </button>
          {notificationOpen && (
            <div className="popover notification-popover">
              <div className="popover__heading">
                <strong>Notifications</strong>
                <span className="demo-pill">PREVIEW</span>
              </div>
              <p>Notifications will appear here when workspace activity is connected.</p>
              <Link to="/settings" className="popover__link" onClick={onNotificationToggle}>Notification preferences</Link>
            </div>
          )}
        </div>

        <span className="topbar__divider" aria-hidden="true" />

        <div className="topbar-popover-wrap">
          <button
            type="button"
            className="profile-trigger"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            onClick={onProfileToggle}
          >
            <span className="avatar">S</span>
            <span className="profile-trigger__name">Surveyor</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
          {profileOpen && (
            <div className="popover profile-popover">
              <strong>Survey workspace</strong>
              <span>Account features are not connected yet.</span>
              <Link to="/settings" className="popover__link" onClick={onProfileToggle}>Workspace settings</Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default Topbar
