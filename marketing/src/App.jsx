import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Import Layout and Utility Components
import Layout from './components/Layout';
import ScrollToTop from './components/ScrollToTop';

// Lazy-load page components for better performance
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Features = lazy(() => import('./pages/Features'));
const Register = lazy(() => import('./pages/Register'));
const Contact = lazy(() => import('./pages/Contact'));
const ComingSoon = lazy(() => import('./pages/ComingSoon'));



import logoImg from './assets/images/logo.png';

// A simple loader component to show while pages are loading
const PageLoader = () => (
  <div style={{
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    background: 'radial-gradient(circle at 50% 50%, #1e293b, #0f172a)',
    color: '#ffffff',
    fontFamily: "'Outfit', sans-serif"
  }}>
    <div style={{ position: 'relative', marginBottom: '24px' }}>
      <img 
        src={logoImg} 
        alt="ADAB" 
        style={{
          width: '80px',
          height: '80px',
          objectFit: 'contain',
          borderRadius: '50%',
          border: '2px solid rgba(255,255,255,0.1)',
          padding: '8px',
          background: '#ffffff',
          boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.3)',
          animation: 'pulse 1.5s infinite ease-in-out'
        }} 
      />
    </div>
    <h2 style={{
      fontSize: '2rem',
      fontWeight: 900,
      letterSpacing: '0.1em',
      margin: '0 0 8px 0',
      background: 'linear-gradient(135deg, #4ade80, #15803d)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      textTransform: 'uppercase'
    }}>ADAB</h2>
    <p style={{
      fontSize: '0.8rem',
      color: '#94a3b8',
      textTransform: 'uppercase',
      letterSpacing: '0.25em',
      margin: 0,
      fontWeight: 600
    }}>Connecting Communities</p>
  </div>
);

function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/features" element={<Features />} />
            <Route path="/register" element={<Register />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/blog" element={<Navigate to="/coming-soon" replace />} />
            <Route path="/coming-soon" element={<ComingSoon />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
