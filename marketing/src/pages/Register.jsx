import React, { useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

// API placeholder (to be replaced with actual backend registration endpoint)
const API_BASE_URL = "https://adab-server-tp-1.onrender.com/api";

const Register = () => {
    const [formData, setFormData] = useState({
        storeName: '',
        storeType: '',
        ownerName: '',
    });

    const [previews, setPreviews] = useState({
        ownerImage: null,
    });

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [success, setSuccess] = useState(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleFileChange = (e) => {
        const { name, files } = e.target;
        if (files && files[0]) {
            const file = files[0];
            setFormData(prev => ({ ...prev, [name]: file }));
            const previewUrl = URL.createObjectURL(file);
            setPreviews(prev => ({ ...prev, [name]: previewUrl }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setSuccess(false);
        setIsLoading(true);

        const dataToSend = new FormData();
        for (const key in formData) {
            dataToSend.append(key, formData[key]);
        }

        try {
            // Simulated API call (replace with actual endpoint when ready, e.g., /auth/signup)
            // await axios.post(`${API_BASE_URL}/register/complete-profile`, dataToSend);
            
            await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate latency
            
            setSuccess(true);
            setFormData({
                storeName: '',
                storeType: '',
                ownerName: '',
            });
            setPreviews({ ownerImage: null });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Failed to register store. Please try again."
            );
        } finally {
            setIsLoading(false);
        }
    };

    // Determine client portal URL dynamically
    const getClientPortalUrl = () => {
        const hostname = window.location.hostname;
        const origin = window.location.origin;
        
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            return 'http://localhost:5001';
        }
        if (!hostname.includes('onrender.com') || hostname.includes('myadab.com')) {
            return `${origin}/client`;
        }
        return 'https://adab-frontend-client-1705.onrender.com';
    };
    const clientPortalUrl = getClientPortalUrl();

    return (
        <div className="register-page">
            {/* Client Redirect Banner */}
            <div className="register-client-banner">
                <i className="fas fa-shopping-bag"></i>
                <span>Are you a <strong>customer</strong> looking to shop? </span>
                <a href={clientPortalUrl} target="_blank" rel="noopener noreferrer" className="register-client-link">
                    Go to Shopping App <i className="fas fa-external-link-alt"></i>
                </a>
            </div>

            <div className="register-hero">
                <div className="size">
                    <h1>Register Your Store</h1>
                    <p>Join thousands of successful store owners on ADAB and transform your business digitally</p>
                </div>
                <div className="hero-shape"></div>
            </div>

            <section className="register-section size">
                <div className="register-grid">
                    <div className="register-info">
                        <div className="info-card">
                            <div className="card-icon"><i className="fas fa-rocket"></i></div>
                            <h3>Quick Setup</h3>
                            <p>Get your store online in minutes with our easy registration process</p>
                        </div>
                        <div className="info-card">
                            <div className="card-icon"><i className="fas fa-shield-alt"></i></div>
                            <h3>Secure Platform</h3>
                            <p>Your data is protected with enterprise-grade security measures</p>
                        </div>
                        <div className="info-card">
                            <div className="card-icon"><i className="fas fa-headset"></i></div>
                            <h3>24/7 Support</h3>
                            <p>Our dedicated team is always here to help you succeed</p>
                        </div>
                    </div>

                    <div className="register-form-container glass-card">
                        <form id="registerForm" className="register-form" onSubmit={handleSubmit}>
                            <div className="form-header">
                                <h2 className="text-gradient">Store Information</h2>
                                <p>Fill in your store details to get started</p>
                            </div>

                            {success && (
                                <div className="form-message-success">
                                    <i className="fas fa-check-circle"></i> Registration successful! Our team will contact you shortly.
                                </div>
                            )}

                            {error && (
                                <div className="form-message-error">
                                    <i className="fas fa-exclamation-circle"></i> {error}
                                </div>
                            )}

                            <div className="form-section">
                                <h3><i className="fas fa-store"></i> Basic Details</h3>
                                <div className="input-group">
                                    <div className="form-group">
                                        <label htmlFor="storeName">Store Name*</label>
                                        <input type="text" id="storeName" name="storeName" value={formData.storeName} onChange={handleChange} required />
                                    </div>
                                    <div className="form-group">
                                        <label htmlFor="storeType">Store Type*</label>
                                        <select id="storeType" name="storeType" value={formData.storeType} onChange={handleChange} required>
                                            <option value="">Select Type</option>
                                            <option value="grocery">Grocery Store</option>
                                            <option value="supermarket">Supermarket</option>
                                            <option value="convenience">Convenience Store</option>
                                            <option value="organic">Organic Store</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="form-section">
                                <h3><i className="fas fa-user"></i> Owner Details</h3>
                                <div className="input-group">
                                    <div className="form-group">
                                        <label htmlFor="ownerName">Owner Name*</label>
                                        <input type="text" id="ownerName" name="ownerName" value={formData.ownerName} onChange={handleChange} required />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="ownerImage">Owner Photo*</label>
                                    <div className="file-upload">
                                        <input type="file" id="ownerImage" name="ownerImage" accept="image/*" onChange={handleFileChange} required={!previews.ownerImage} />
                                        <label htmlFor="ownerImage" className="file-label">
                                            <i className="fas fa-cloud-upload-alt"></i>
                                            <span>Upload Photo</span>
                                        </label>
                                        {previews.ownerImage && (
                                            <div className="image-preview show">
                                                <img src={previews.ownerImage} alt="Owner Preview" />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <button type="submit" className="submit-btn btn-premium" disabled={isLoading}>
                                {isLoading ? (
                                    <>Processing.... <i className="fas fa-spinner fa-spin"></i></>
                                ) : (
                                    <>Register Store <i className="fas fa-arrow-right"></i></>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default Register;
