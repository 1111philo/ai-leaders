
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import Layout from './components/Layout';
import Home from './pages/Home';
import Partners from './pages/Partners';
import Universities from './pages/Universities';
import Lessons from './pages/Lessons';
import LessonDetail from './pages/LessonDetail';
import Graduation from './pages/Graduation';
import Report from './pages/Report';
import NotFound from './pages/NotFound';

function FurqanRedirect() {
  const [searchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.has('furqan')) {
      window.location.replace('https://furqanali.blog/');
    }
  }, [searchParams]);
  return null;
}

function App() {
  return (
    // reducedMotion="user": framer-motion skips transform and layout
    // animations when the OS asks for reduced motion (WCAG 2.2.2, 2.3.3).
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <FurqanRedirect />
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/partners" element={<Partners />} />
          <Route path="/universities" element={<Universities />} />
          {/* Legacy URLs — keep old links and search results working. */}
          <Route path="/employers" element={<Navigate to="/partners" replace />} />
          <Route path="/edu-partners" element={<Navigate to="/universities" replace />} />
          <Route path="/lessons" element={<Lessons />} />
          <Route path="/lessons/:slug" element={<LessonDetail />} />
          <Route path="/graduation" element={<Graduation />} />
          <Route path="/report" element={<Report />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
