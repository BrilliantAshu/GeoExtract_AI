import {
  Command,
  Sparkles,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { navigationItems } from '../data/navigationItems.js'
import BrandLogo from './BrandLogo.jsx'

function NavigationLink({ item, onNavigate }) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
      onClick={onNavigate}
      title={item.label}
    >
      <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
      <span>{item.label}</span>
      {item.to === '/new-extraction' && <span className="nav-link__plus">+</span>}
    </NavLink>
  )
}

function Sidebar({ collapsed, mobileOpen, onNavigate, onClose }) {
  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={onClose}
        />
      )}
      <aside
        id="main-navigation"
        className={`sidebar${collapsed ? ' sidebar--collapsed' : ''}${mobileOpen ? ' sidebar--mobile-open' : ''}`}
        aria-label="Main navigation"
      >
        <div className="sidebar__brand-row">
          <BrandLogo />
          <button
            type="button"
            className="icon-button sidebar__close"
            aria-label="Close navigation"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-switcher">
          <span className="workspace-switcher__icon"><Command size={17} /></span>
          <span className="workspace-switcher__copy">
            <strong>Survey workspace</strong>
            <small>Personal workspace</small>
          </span>
          <span className="workspace-switcher__chevron" aria-hidden="true">⌄</span>
        </div>

        <nav className="sidebar__nav">
          <p className="sidebar__label">WORKSPACE</p>
          {navigationItems.slice(0, 3).map((item) => (
            <NavigationLink key={item.to} item={item} onNavigate={onNavigate} />
          ))}
          <p className="sidebar__label sidebar__label--spaced">PREFERENCES</p>
          {navigationItems.slice(3).map((item) => (
            <NavigationLink key={item.to} item={item} onNavigate={onNavigate} />
          ))}
        </nav>

        <div className="sidebar__bottom">
          <div className="sidebar__plan">
            <span className="sidebar__plan-icon"><Sparkles size={16} /></span>
            <div>
              <strong>Early access</strong>
              <span>Workspace preview</span>
            </div>
          </div>
          <div className="sidebar-profile">
            <span className="avatar avatar--sidebar">S</span>
            <span className="sidebar-profile__copy">
              <strong>Surveyor</strong>
              <small>Local preview</small>
            </span>
            <span className="sidebar-profile__menu" aria-hidden="true">···</span>
          </div>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
