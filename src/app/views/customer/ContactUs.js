import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from 'components/ui/primitives';
import ContactUsModal from 'components/ContactUsModal/ContactUsModal';

const ContactUs = () => {
  const [searchParams] = useSearchParams();
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get('open') === '1') {
      setIsModalOpen(true);
    }
  }, [searchParams]);

  return (
    <>
      <div className="content customer-contact-page">
        <header className="contact-page-heading">
          <span className="contact-eyebrow">KUKU SUPPORT</span>
          <h1>How can we help?</h1>
          <p>Reach our team or send a complaint and we’ll follow up with you.</p>
        </header>

        <div className="contact-page-grid">
          <section className="contact-complaint-card">
            <div className="contact-complaint-icon" aria-hidden="true">
              <i className="fas fa-comment-dots" />
            </div>
            <span className="contact-card-kicker">PERSONAL SUPPORT</span>
            <h2>Send us a complaint</h2>
            <p>
              Report an issue or ask for help. We’ll create a support ticket so
              you can track the follow-up.
            </p>
            <Button color="primary" onClick={() => setIsModalOpen(true)}>
              Open complaint form
              <i className="fas fa-arrow-right ms-2" aria-hidden="true" />
            </Button>
            <div className="contact-response-note">
              <i className="fas fa-clock" aria-hidden="true" />
              <span>Our team replies within 24 hours.</span>
            </div>
          </section>

          <section className="contact-details-card">
            <div className="contact-details-heading">
              <span className="contact-card-kicker">GET IN TOUCH</span>
              <h2>Contact support</h2>
              <p>Choose the best way to reach our team.</p>
            </div>

            <div className="contact-methods">
              <a className="contact-method" href="mailto:support@kuku.com.ng">
                <span className="contact-method-icon" aria-hidden="true">
                  <i className="fas fa-envelope" />
                </span>
                <span className="contact-method-copy">
                  <span>Email support</span>
                  <strong>support@kuku.com.ng</strong>
                </span>
                <i className="fas fa-arrow-up-right-from-square contact-method-arrow" aria-hidden="true" />
              </a>

              <a className="contact-method" href="tel:+2348000000000">
                <span className="contact-method-icon" aria-hidden="true">
                  <i className="fas fa-phone" />
                </span>
                <span className="contact-method-copy">
                  <span>Phone support</span>
                  <strong>+234 800 000 0000</strong>
                  <small>Monday–Friday, 9AM–5PM WAT</small>
                </span>
                <i className="fas fa-arrow-up-right-from-square contact-method-arrow" aria-hidden="true" />
              </a>

              <div className="contact-method contact-method-location">
                <span className="contact-method-icon" aria-hidden="true">
                  <i className="fas fa-location-dot" />
                </span>
                <span className="contact-method-copy">
                  <span>Office location</span>
                  <strong>Abuja, Nigeria</strong>
                </span>
              </div>
            </div>
          </section>
        </div>

        <aside className="contact-development-note">
          <span className="contact-development-icon" aria-hidden="true">
            <i className="fas fa-lightbulb" />
          </span>
          <p>
            <strong>Looking for development support?</strong>
            <span>Use the development cards on your dashboard to send a project request.</span>
          </p>
        </aside>
      </div>

      <ContactUsModal
        isOpen={isModalOpen}
        toggle={() => setIsModalOpen(false)}
        mode="complaint"
        title="Send Complaint"
      />
    </>
  );
};

export default ContactUs;
