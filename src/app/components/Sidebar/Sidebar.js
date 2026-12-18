import React from 'react';
import PropTypes from 'prop-types';
import { Link, NavLink } from 'react-router-dom';
import { getUser } from '../../../lib/helper';
import { isPrimaryAdminUser } from '../../utils/adminAccess';

function Sidebar({ routes = [], logo, toggleSidebar, showWallet = true }) {
  const user = getUser();
  const isAuthenticated = Boolean(user?.isAuthenticated && user?.token);

  const visibleRoutes = routes.filter((route) => {
    if (route.redirect || route.showInSidebar === false) return false;
    if (route.requiresPrimaryAdmin && !isPrimaryAdminUser(user)) return false;
    return !route.requiresAuth || isAuthenticated;
  });

  const closeOnNavigation = () => {
    if (
      typeof document !== 'undefined' &&
      document.documentElement.classList.contains('nav-open')
    ) {
      toggleSidebar?.();
    }
  };

  return (
    <>
      <style>{`
        .kuku-layout-sidebar{position:sticky;top:0;z-index:20;display:flex;flex:0 0 236px;flex-direction:column;width:236px;height:100vh;min-height:100vh;padding:24px 14px 16px;overflow-y:auto;background:linear-gradient(180deg,#111f3d 0%,#0d1932 100%);color:#fff;transition:transform .2s ease}
        .kuku-sidebar-brand{display:flex;align-items:center;gap:10px;margin:0 6px 30px;color:#fff;text-decoration:none;font-size:14px;font-weight:800;letter-spacing:.04em}
        .kuku-sidebar-brand-mark{display:grid;width:30px;height:30px;flex:0 0 30px;place-items:center;overflow:hidden;border-radius:50%;background:linear-gradient(135deg,#57b8ff,#463bd2)}
        .kuku-sidebar-brand-mark img{width:100%;height:100%;object-fit:cover}
        .kuku-sidebar-brand-text span{color:#71a8ff}
        .kuku-sidebar-nav{display:grid;gap:5px;margin:0;padding:0;list-style:none}
        .kuku-sidebar-link{display:flex;align-items:center;gap:12px;min-height:42px;padding:10px 12px;border-radius:9px;color:#c4ccdb;text-decoration:none;font-size:13px;transition:background .15s ease,color .15s ease}
        .kuku-sidebar-link:hover,.kuku-sidebar-link.active{background:#233c70;color:#fff}
        .kuku-sidebar-link i{width:16px;text-align:center;font-size:14px}
        .kuku-sidebar-spacer{flex:1 0 18px}
        .kuku-sidebar-wallet{margin:16px 0 12px;padding:13px 11px;border:1px solid #304466;border-radius:10px;background:#182b50;color:#bdc9db;font-size:11px}
        .kuku-sidebar-wallet strong{display:block;margin:5px 0 11px;color:#fff;font-size:17px;letter-spacing:-.02em}
        .kuku-sidebar-fund{display:block;width:100%;padding:8px 10px;border:1px solid #405d91;border-radius:7px;background:#213d70;color:#fff;text-align:center;text-decoration:none;font-size:11px;font-weight:700}
        .kuku-sidebar-fund:hover{background:#2b4c86;color:#fff}
        .kuku-sidebar-support{padding:12px;border:1px solid #2d4265;border-radius:9px;color:#b6c2d6;font-size:10px;line-height:1.65}
        .kuku-sidebar-support strong{display:block;color:#fff;font-size:11px}
        .kuku-sidebar-support a{color:#bfd2ff;text-decoration:none}
        .kuku-sidebar-backdrop{display:none}
        @media(max-width:991px){.kuku-layout-sidebar{position:fixed;left:0;top:0;height:100dvh;min-height:100dvh;transform:translateX(-102%)}html.nav-open .kuku-layout-sidebar{transform:translateX(0)}.kuku-sidebar-backdrop{position:fixed;inset:0;z-index:19;display:none;border:0;background:rgba(8,17,34,.42)}html.nav-open .kuku-sidebar-backdrop{display:block}}
      `}</style>
      <button
        type="button"
        className="kuku-sidebar-backdrop"
        aria-label="Close navigation menu"
        onClick={closeOnNavigation}
      />
      <aside className="kuku-layout-sidebar" aria-label="Main sidebar">
        <Link to="/" className="kuku-sidebar-brand" onClick={closeOnNavigation}>
          <span className="kuku-sidebar-brand-mark">
            {logo?.imgSrc ? <img src={logo.imgSrc} alt="" /> : '◉'}
          </span>
          <span className="kuku-sidebar-brand-text">
            KUKU <span>DATA</span>
          </span>
        </Link>

        <nav aria-label="Main navigation">
          <ul className="kuku-sidebar-nav">
            {visibleRoutes.map((route, index) => {
              const routePath = `${route.layout || ''}${route.path || ''}` || '/';
              return (
                <li key={`${routePath}-${index}`}>
                  <NavLink
                    to={routePath}
                    end
                    className={({ isActive }) =>
                      `kuku-sidebar-link${isActive ? ' active' : ''}`
                    }
                    onClick={closeOnNavigation}
                  >
                    <i className={route.icon} aria-hidden="true" />
                    <span>{route.rtlName || route.name}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="kuku-sidebar-spacer" />
        {showWallet && isAuthenticated ? (
          <section className="kuku-sidebar-wallet" aria-label="Wallet balance">
            <span>Wallet Balance</span>
            <strong>₦12,450.00</strong>
            <Link
              className="kuku-sidebar-fund"
              to="/wallet"
              onClick={closeOnNavigation}
            >
              + Fund Wallet
            </Link>
          </section>
        ) : null}
        <footer className="kuku-sidebar-support">
          <strong>Need help? Contact Support</strong>
          <a href="mailto:support@kuku.com.ng">support@kuku.com.ng</a>
          <div>© 2026 Kuku</div>
        </footer>
      </aside>
    </>
  );
}

Sidebar.propTypes = {
  routes: PropTypes.arrayOf(PropTypes.object),
  logo: PropTypes.shape({
    innerLink: PropTypes.string,
    outterLink: PropTypes.string,
    text: PropTypes.node,
    imgSrc: PropTypes.string,
  }),
  toggleSidebar: PropTypes.func,
  showWallet: PropTypes.bool,
};

export default Sidebar;
