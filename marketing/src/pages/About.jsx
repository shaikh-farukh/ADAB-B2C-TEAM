import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// Import only the images needed for THIS page
import storyImg from '../assets/images/story.png';

const About = () => {
  const navigate = useNavigate();

  // Intersection Observer for animations
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('active');
          }
        });
      },
      { threshold: 0.1 }
    );

    const revealElements = document.querySelectorAll('.reveal');
    revealElements.forEach((el) => observer.observe(el));

    return () => revealElements.forEach((el) => observer.unobserve(el));
  }, []);

  return (
    <>
      {/* Hero Section */}
      <section className="about-hero about-hero--refresh reveal">
        <div className="floating-element element-1"></div>
        <div className="floating-element element-2"></div>
        <div className="floating-element element-3"></div>
        <div className="size">
          <div className="about-hero-content reveal">
            <div className="hero-text">
              <span className="section-badge reveal">Our Story</span>
              <h1 className="reveal">Empowering Local Commerce Through <span className="highlight">Digital Innovation</span></h1>
              <p className="reveal">ADAB is more than just a platform - it's a movement to strengthen local communities by bringing neighborhood stores into the digital age. We're building bridges between traditional retail and the digital economy.</p>
            </div>
            <div className="hero-visual reveal">
              <div className="hero-image-wrapper">
                <div className="hero-main-card">
                  <div className="hero-card-icon">
                    <i className="fas fa-store"></i>
                  </div>
                  <h3>500+ Local Stores</h3>
                  <p>Connected and empowered with digital tools to reach more customers and grow their business</p>
                </div>
                <div className="hero-floating-card hero-floating-card-1">
                  <div className="card-icon">
                    <i className="fas fa-users"></i>
                  </div>
                  <h4>50K+ Users</h4>
                  <p>Happy customers</p>
                </div>
                <div className="hero-floating-card hero-floating-card-2">
                  <div className="card-icon">
                    <i className="fas fa-map-marker-alt"></i>
                  </div>
                  <h4>10+ Cities</h4>
                  <p>Across India</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="about-hero-shape"></div>
      </section>

      {/* Mission Section */}
      <section className="mission-section reveal">
        <div className="size">
          <div className="mission-grid">
            <div className="mission-content reveal">
              <div className="mission-content-new">
                <span className="section-badge reveal">Our Mission</span>
                <h2 className="reveal">Bridging the Gap Between <span className="highlight">Local</span> and <span className="highlight">Digital</span></h2>
                <p className="reveal">We're on a mission to empower local grocery stores with digital tools that were previously only available to large retail chains. By making e-commerce accessible to neighborhood stores, we're helping preserve the heart of communities while bringing convenience to customers.</p>
              </div>
              <div className="mission-stats">
                <div className="stat-card"><h3>500+</h3><p>Local Stores</p></div>
                <div className="stat-card"><h3>50K+</h3><p>Happy Customers</p></div>
                <div className="stat-card"><h3>10+</h3><p>Cities</p></div>
              </div>
            </div>
            <div className="mission-image reveal">
              <img src={storyImg} alt="ADAB Mission" />
            </div>
          </div>
        </div>
      </section>

      {/* Team Section (Hidden) */}

      {/* Join Us Section */}
      <section className="join-section reveal">
        <div className="join-floating-element join-element-1"></div>
        <div className="join-floating-element join-element-2"></div>
        <div className="size">
          <div className="join-content reveal">
            <h2 className="reveal">Ready to Join the Digital Revolution?</h2>
            <p className="reveal">Be part of the movement that's transforming local commerce</p>
            <div className="join-buttons">
              <button className="primary-btn" onClick={() => navigate('/register')}>Register Your Store <i className="fas fa-arrow-right"></i></button>
              <button className="secondary-btn" onClick={() => navigate('/coming-soon')}><span>Learn More</span><i className="fas fa-info-circle"></i></button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default About;
