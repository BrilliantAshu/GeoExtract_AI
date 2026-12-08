import { useState } from 'react'
import {
  BellRing,
  Globe2,
  LockKeyhole,
  MonitorCog,
  Ruler,
  Save,
  UserRound,
} from 'lucide-react'
import PageHeading from '../components/PageHeading.jsx'

function PreferenceToggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`preference-toggle${checked ? ' preference-toggle--on' : ''}`}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
    >
      <span />
    </button>
  )
}

function SettingsPage() {
  const [preferences, setPreferences] = useState({
    emailUpdates: true,
    reviewReminders: true,
    showCoordinateHints: true,
  })

  function togglePreference(key) {
    setPreferences((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <div className="content-page">
      <PageHeading
        eyebrow="WORKSPACE PREFERENCES"
        title="Settings"
        description="Shape how your survey workspace looks and keeps you informed."
        action={<span className="demo-pill">PREVIEW SETTINGS</span>}
      />

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          <a className="settings-nav__item settings-nav__item--active" href="#profile"><UserRound size={17} /> Profile</a>
          <a className="settings-nav__item" href="#preferences"><BellRing size={17} /> Notifications</a>
          <a className="settings-nav__item" href="#coordinate-review"><Ruler size={17} /> Coordinate review</a>
          <a className="settings-nav__item" href="#workspace"><MonitorCog size={17} /> Workspace</a>
        </nav>

        <div className="settings-panels">
          <section className="surface-card settings-card" id="profile">
            <div className="settings-card__heading">
              <span className="settings-card__icon"><UserRound size={17} /></span>
              <span><h2>Profile</h2><p>Account details for this local preview.</p></span>
            </div>
            <div className="profile-summary">
              <span className="avatar avatar--large">S</span>
              <span><strong>Surveyor</strong><small>Demo workspace profile</small></span>
              <span className="demo-pill">NOT CONNECTED</span>
            </div>
            <p className="settings-inline-note"><LockKeyhole size={15} /> Sign-in and profile management are not available in this preview.</p>
          </section>

          <section className="surface-card settings-card" id="preferences">
            <div className="settings-card__heading">
              <span className="settings-card__icon settings-card__icon--gold"><BellRing size={17} /></span>
              <span><h2>Notifications</h2><p>These controls only update the current browser session.</p></span>
            </div>
            <div className="preference-row">
              <span><strong>Product updates</strong><small>Hear about workspace improvements.</small></span>
              <PreferenceToggle checked={preferences.emailUpdates} onChange={() => togglePreference('emailUpdates')} label="Product updates" />
            </div>
            <div className="preference-row">
              <span><strong>Review reminders</strong><small>Reminder when a sample project needs attention.</small></span>
              <PreferenceToggle checked={preferences.reviewReminders} onChange={() => togglePreference('reviewReminders')} label="Review reminders" />
            </div>
          </section>

          <section className="surface-card settings-card" id="coordinate-review">
            <div className="settings-card__heading">
              <span className="settings-card__icon settings-card__icon--green"><Ruler size={17} /></span>
              <span><h2>Coordinate review</h2><p>Review safeguards are planned; no extraction data is currently processed.</p></span>
            </div>
            <div className="preference-row">
              <span><strong>Show review guidance</strong><small>Keep X, Y and optional Z clearly identified.</small></span>
              <PreferenceToggle checked={preferences.showCoordinateHints} onChange={() => togglePreference('showCoordinateHints')} label="Show coordinate review guidance" />
            </div>
            <div className="settings-callout"><Globe2 size={16} /><span><strong>Coordinate reference system</strong><small>Choose and confirm the CRS during a future extraction workflow. This preview will not infer one.</small></span></div>
          </section>

          <div className="settings-save-note"><Save size={15} /> Preference changes are temporary and will reset when this page reloads.</div>
        </div>
      </div>
    </div>
  )
}

export default SettingsPage
