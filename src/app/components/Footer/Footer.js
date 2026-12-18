import React from 'react';
import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="kuku-content-footer">
      <style>{`
        .kuku-content-footer{margin-top:24px;overflow:hidden;border:1px solid #e2e8f0;border-radius:14px;background:#fff;box-shadow:0 8px 24px rgba(15,23,42,.04);color:#64748b;font-size:12px}
        .kuku-content-footer__inner{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px 22px}
        .kuku-content-footer__meta{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
        .kuku-content-footer__copyright{color:#64748b;font-variant-numeric:tabular-nums}
        .kuku-content-footer__support{display:inline-flex;align-items:center;gap:7px;padding:6px 10px;border:1px solid #d1fae5;border-radius:999px;background:#f0fdf4;color:#15803d;text-decoration:none;white-space:nowrap}
        .kuku-content-footer__support-dot{width:7px;height:7px;border-radius:50%;background:#22c55e}
        .kuku-content-footer nav{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px 16px}
        .kuku-content-footer nav a{color:#64748b;text-decoration:none;white-space:nowrap;transition:color .15s ease}
        .kuku-content-footer nav a:hover,.kuku-content-footer__support:hover{color:#1d4ed8}
        @media(max-width:760px){.kuku-content-footer__inner{align-items:flex-start;flex-direction:column;gap:14px;padding:17px 18px}.kuku-content-footer nav{justify-content:flex-start;gap:10px 14px}}
        @media(max-width:600px){.kuku-content-footer{margin-top:18px}.kuku-content-footer__inner{padding:16px}.kuku-content-footer__meta{gap:10px;font-size:11px}}
      `}</style>
      <div className="kuku-content-footer__inner">
        <div className="kuku-content-footer__meta">
          <span className="kuku-content-footer__copyright">
            © {new Date().getFullYear()} Kuku Data · All rights reserved.
          </span>
          <Link className="kuku-content-footer__support" to="/support">
            <span className="kuku-content-footer__support-dot" aria-hidden="true" />
            Contact Support
          </Link>
        </div>
        <nav aria-label="Footer links">
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms-of-service">Terms of Service</Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
