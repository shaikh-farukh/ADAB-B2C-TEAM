import React, { useState } from "react";
import axios from "axios"; // 1. Axios imported

// --- BEST PRACTICE: API Base URL ko ek constant mein rakhein ---
const API_BASE_URL = "https://adab-server-tp-1.onrender.com/api";

const Contact = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const publicSiteUrl =
    import.meta.env.VITE_PUBLIC_SITE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const comingSoonPayload = publicSiteUrl
    ? `${publicSiteUrl.replace(/\/$/, "")}/coming-soon`
    : "Coming Soon";
  const comingSoonQrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(
    comingSoonPayload
  )}`;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setIsLoading(true);

    try {
      // --- UPDATED: Live API URL ka istemaal ---
      const response = await axios.post(
        `${API_BASE_URL}/contactus/insert`,
        formData
      );

      // Agar request successful hai
      setSuccess(true);
      setFormData({
        name: "",
        email: "",
        subject: "",
        message: "",
      });

    } catch (err) {
      // Axios error handling
      if (err.response) {
        // Server ne error response bheja (e.g., 400, 404, 500)
        setError(
          err.response.data.message ||
            "Failed to send message. Please try again."
        );
      } else if (err.request) {
        // Server se response nahi mila (e.g., server down)
        setError(
          "Network error. Could not connect to server. Please try again."
        );
      } else {
        // Request setup karne mein koi error aayi
        setError("An unexpected error occurred. Please try again.");
      }
    } finally {
      // Hamesha chalega (success ya error ke baad)
      setIsLoading(false);
    }
  };

  return (
    <div className="contact-page">
      <div className="contact-hero">
        <div className="size">
          <h1>Get in Touch</h1>
          <p>
            Have questions? We'd love to hear from you. Send us a message and
            we'll respond as soon as possible.
          </p>
        </div>
        <div className="hero-shape"></div>
      </div>

      <section className="contact-section size">
        <div className="contact-grid">
          <div className="contact-info-wrapper">
            <div className="contact-info">
              {/* Info Cards */}
              <div className="info-card">
                <div className="card-icon">
                  <i className="fas fa-map-marker-alt"></i>
                </div>
                <div className="info-card-content">
                  <h3>Visit Us</h3>
                  <p>Gujarat, Ahmedabad</p>
                </div>
              </div>
              <div className="info-card">
                <div className="card-icon">
                  <i className="fas fa-envelope"></i>
                </div>
                <div className="info-card-content">
                  <h3>Email Us</h3>
                  <p>adab.officiall01@gmail.com</p>
                </div>
              </div>
            </div>

            {/* QR Codes Section */}
            <div className="qr-section-compact">
              <div className="qr-container-compact">
                <div className="qr-card-compact">
                  <div className="qr-icon-small">
                    <i className="fas fa-store"></i>
                  </div>
                  <h4>Shop Registration</h4>
                  <div className="qr-code-box-small">
                    <img
                      src={comingSoonQrSrc}
                      alt="Shop Registration QR"
                    />
                  </div>
                </div>
                <div className="qr-card-compact">
                  <div className="qr-icon-small">
                    <i className="fas fa-user-plus"></i>
                  </div>
                  <h4>Customer Registration</h4>
                  <div className="qr-code-box-small">
                    <img
                      src={comingSoonQrSrc}
                      alt="Customer Registration QR"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="contact-form-container glass-card">
            <form
              id="contactForm"
              className="contact-form"
              onSubmit={handleSubmit}
            >
              <div className="form-header">
                <h2 className="text-gradient">Send us a Message</h2>
                <p>
                  Fill out the form below and we'll get back to you shortly.
                </p>
              </div>

              {/* --- UPDATED: Success Message (CSS Class ke saath) --- */}
              {success && (
                <div className="form-message-success">
                  <i className="fas fa-check-circle"></i> Message sent
                  successfully
                </div>
              )}

              {/* --- UPDATED: Error Message (CSS Class ke saath) --- */}
              {error && (
                <div className="form-message-error">
                  <i className="fas fa-exclamation-circle"></i> {error}
                </div>
              )}

              <div className="input-group">
                <div className="form-group">
                  <label htmlFor="name">Full Name</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="email">Email Address</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="subject">Subject</label>
                <input
                  type="text"
                  id="subject"
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="message">Message</label>
                <textarea
                  id="message"
                  name="message"
                  rows="5"
                  value={formData.message}
                  onChange={handleChange}
                  required
                ></textarea>
              </div>
              <button type="submit" className="submit-btn btn-premium" disabled={isLoading}>
                {isLoading ? (
                  <>
                    Sending.... <i className="fas fa-spinner fa-spin"></i>
                  </>
                ) : (
                  <>
                    Send Message <i className="fas fa-paper-plane"></i>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* --- UPDATED: Working Google Map Embed --- */}
      <section className="map-section-full">
        <div className="map-container">
          <iframe
            src="https://www.google.com/maps?q=Ahmedabad%2C%20Gujarat&output=embed"
            width="100%"
            height="450"
            style={{ border: 0 }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="Location Map"
          ></iframe>
        </div>
      </section>
    </div>
  );
};

export default Contact;
