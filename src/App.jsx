import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import Dashboard from './pages/Dashboard'
import Learn from './pages/Learn'
import Play from './pages/Play'
import Analysis from './pages/Analysis'
import Review from './pages/Review'
import GameHistory from './pages/GameHistory'
import ImportGame from './pages/ImportGame'
import Puzzles from './pages/Puzzles'
import Teacher from './pages/Teacher'
import Progress from './pages/Progress'
import Settings from './pages/Settings'
import { WorkspaceProvider } from './services/storage/WorkspaceContext'

export default function App() {
  return <BrowserRouter><WorkspaceProvider><Routes>
    <Route element={<AppLayout />}>
      <Route index element={<Dashboard />} />
      <Route path="learn" element={<Learn />} />
      <Route path="learn/:courseId/:lessonIndex" element={<Learn />} />
      <Route path="play" element={<Play />} />
      <Route path="analysis" element={<Analysis />} />
      <Route path="games" element={<GameHistory />} />
      <Route path="import" element={<ImportGame />} />
      <Route path="review/:gameId" element={<Review />} />
      <Route path="puzzles" element={<Puzzles />} />
      <Route path="teacher" element={<Teacher />} />
      <Route path="progress" element={<Progress />} />
      <Route path="settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes></WorkspaceProvider></BrowserRouter>
}
