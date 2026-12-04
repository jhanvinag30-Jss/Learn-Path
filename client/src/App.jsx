import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Build from './pages/Build.jsx';
import Paths from './pages/Paths.jsx';
import RoadmapPage from './pages/RoadmapPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import { ProjectsList, ProjectDetail } from './pages/Projects.jsx';
import Tutor from './pages/Tutor.jsx';
import Quiz from './pages/Quiz.jsx';
import Settings from './pages/Settings.jsx';
import { Logo } from './components/Icon.jsx';

function Protected({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="boot" aria-busy="true"><Logo size={44} /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return children;
}
function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="boot" aria-busy="true"><Logo size={44} /></div>;
  return user ? <Navigate to="/paths" replace /> : children;
}
function Home() {
  const { ready } = useAuth();
  return ready ? <Landing /> : <div className="boot" aria-busy="true"><Logo size={44} /></div>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<GuestOnly><Auth mode="login" /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><Auth mode="signup" /></GuestOnly>} />
      <Route path="/build" element={<Protected><Build /></Protected>} />
      <Route path="/paths" element={<Protected><Paths /></Protected>} />
      <Route path="/roadmap" element={<Protected><RoadmapPage /></Protected>} />
      <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
      <Route path="/projects" element={<Protected><ProjectsList /></Protected>} />
      <Route path="/projects/:id" element={<Protected><ProjectDetail /></Protected>} />
      <Route path="/tutor" element={<Protected><Tutor /></Protected>} />
      <Route path="/quiz/:topicId" element={<Protected><Quiz /></Protected>} />
      <Route path="/settings" element={<Protected><Settings /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
