import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout.jsx'
import AboutPage from './pages/AboutPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import HelpPage from './pages/HelpPage.jsx'
import NewExtractionPage from './pages/NewExtractionPage.jsx'
import ProjectsPage from './pages/ProjectsPage.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import PreprocessingPage from './pages/PreprocessingPage.jsx'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="new-extraction" element={<NewExtractionPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="developer/preprocessing" element={<PreprocessingPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
