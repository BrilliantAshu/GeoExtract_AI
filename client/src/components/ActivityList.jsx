import { Check, FileCheck2, FileUp, ScanLine } from 'lucide-react'
import { demoActivities } from '../data/dashboardData.js'

const activityIcons = {
  upload: FileUp,
  scan: ScanLine,
  check: Check,
  file: FileCheck2,
}

function ActivityList() {
  return (
    <ol className="activity-list">
      {demoActivities.map((activity) => {
        const Icon = activityIcons[activity.icon]
        return (
          <li className="activity-item" key={activity.id}>
            <span className={`activity-item__icon activity-item__icon--${activity.tone}`}>
              <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span className="activity-item__copy">
              <strong>{activity.title}</strong>
              <span>{activity.description}</span>
            </span>
            <time className="activity-item__time">{activity.time}</time>
          </li>
        )
      })}
    </ol>
  )
}

export default ActivityList
