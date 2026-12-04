import React from 'react';
import { useNavigate } from 'react-router-dom';

const ComingSoon = () => {
  const navigate = useNavigate();

  return (
    <section className="join-section">
      <div className="size">
        <div className="join-content">
          <h2>Coming Soon</h2>
          <p>We're working on this experience. Please check back soon.</p>
          <div className="join-buttons">
            <button className="primary-btn" onClick={() => navigate('/')}>
              Back to Home <i className="fas fa-arrow-right"></i>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ComingSoon;
