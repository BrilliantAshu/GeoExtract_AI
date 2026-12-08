import { ArrowUpRight } from 'lucide-react'

function StatCard({ label, value, note, icon: Icon, tone }) {
  return (
    <article className="stat-card">
      <div className={`stat-card__icon stat-card__icon--${tone}`}>
        <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
      </div>
      <div className="stat-card__content">
        <span className="stat-card__label">{label}</span>
        <div className="stat-card__value-row">
          <strong>{value}</strong>
          <span className={`stat-card__trend stat-card__trend--${tone}`}>
            <ArrowUpRight size={13} aria-hidden="true" />
            Demo
          </span>
        </div>
        <span className="stat-card__note">{note}</span>
      </div>
    </article>
  )
}

export default StatCard
