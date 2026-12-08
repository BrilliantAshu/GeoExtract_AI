import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar.jsx'
import Topbar from '../components/Topbar.jsx'
import { navigationItems } from '../data/navigationItems.js'

const pageTitles = {
  '/': 'Dashboard',
  '/projects': 'My Projects',
  '/new-extraction': 'New Extraction',
  '/settings': 'Settings',
  '/help': 'Help & Support',
  '/about': 'About GeoExtract',
  '/developer/preprocessing': 'Preprocessing Laboratory',
}

function DashboardLayout() {
  const location = useLocation()
  const [searchQuery, setSearchQuery] = useState('')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const isMobileViewport = window.matchMedia('(max-width: 760px)').matches

  function toggleNavigation() {
    if (isMobileViewport) {
      setMobileMenuOpen((isOpen) => !isOpen)
      return
    }
    setSidebarCollapsed((isCollapsed) => !isCollapsed)
  }

  return (
    <div className={`app-shell${sidebarCollapsed ? ' app-shell--collapsed' : ''}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onNavigate={() => {
          setMobileMenuOpen(false)
          setNotificationOpen(false)
          setProfileOpen(false)
        }}
        onClose={() => setMobileMenuOpen(false)}
      />
      <div className="app-main">
        <Topbar
          title={pageTitles[location.pathname] ?? 'Workspace'}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onMenuToggle={toggleNavigation}
          navigationExpanded={isMobileViewport ? mobileMenuOpen : !sidebarCollapsed}
          notificationOpen={notificationOpen}
          onNotificationToggle={() => {
            setNotificationOpen((isOpen) => !isOpen)
            setProfileOpen(false)
          }}
          profileOpen={profileOpen}
          onProfileToggle={() => {
            setProfileOpen((isOpen) => !isOpen)
            setNotificationOpen(false)
          }}
        />
        <main className="page-content">
          <Outlet context={{ searchQuery, setSearchQuery, navigationItems }} />
        </main>
        <footer className="app-footer">
          <span>GeoExtract AI <span aria-hidden="true">·</span> From Document to Coordinates</span>
          <span>Workspace preview <span aria-hidden="true">·</span> No connected services</span>
        </footer>
      </div>
    </div>
  )
}

export default DashboardLayout
