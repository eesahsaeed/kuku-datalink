import React from 'react';
import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="kuku-content-footer">
      <div className="kuku-content-footer__inner">
        <nav aria-label="Footer links">
          <Link to="/about-us">About Us</Link>
          <Link to="/contact-us">Contact Us</Link>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms-of-service">Terms of Service</Link>
        </nav>
        <span className="kuku-content-footer__copyright">
          © {new Date().getFullYear()} Kuku Data. All rights reserved.
        </span>
      </div>
    </footer>
  );
}

export default Footer;
