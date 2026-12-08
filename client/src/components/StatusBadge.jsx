function StatusBadge({ children, tone = 'neutral' }) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {children}
    </span>
  )
}

export default StatusBadge
