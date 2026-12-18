import React from 'react';
import {
  Route,
  Routes,
  Navigate,
  Link,
  useLocation,
  matchPath,
} from 'react-router-dom';

import CustomerNavbar from 'components/Navbars/CustomerNavbar.js';
import Footer from 'components/Footer/Footer.js';
import Sidebar from 'components/Sidebar/Sidebar.js';
import routes from 'customerRoutes';
import {
  getUser,
  needsEmailVerification,
  needsTransactionPinSetup,
} from '../../../lib/helper';
import logo from 'assets/img/logo.png';

export default function CustomerLayout() {
  const location = useLocation();
  const mainPanelRef = React.useRef(null);
  const currentUser = getUser();
  const isAuthenticated = Boolean(
    currentUser?.isAuthenticated && currentUser?.token
  );
  const [sidebarOpened, setSidebarOpened] = React.useState(
    document.documentElement.classList.contains('nav-open')
  );

  React.useEffect(() => {
    if (location.hash) return;
    document.documentElement.scrollTop = 0;
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    if (mainPanelRef.current) mainPanelRef.current.scrollTop = 0;
  }, [location]);

  const toggleSidebar = () => {
    document.documentElement.classList.toggle('nav-open');
    setSidebarOpened((previous) => !previous);
  };

  const getRoutes = (routeList) =>
    routeList.map((route, key) => {
      let element = route.component;

      if (route.requiresAuth) {
        if (!currentUser?.isAuthenticated) {
          element = <Navigate to="/signin" replace />;
        } else if (needsEmailVerification(currentUser)) {
          element = <Navigate to="/confirm-account" replace />;
        } else if (needsTransactionPinSetup(currentUser)) {
          element = <Navigate to="/setup-pin" replace />;
        }
      }

      return <Route path={route.path} element={element} key={key} />;
    });

  const getBrandText = (path) => {
    const normalizedPath =
      path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
    const routeEntries = routes.map((route) => {
      const fullPath = `${route.layout || ''}${route.path || ''}` || '/';
      return {
        ...route,
        fullPath:
          fullPath.length > 1 && fullPath.endsWith('/')
            ? fullPath.slice(0, -1)
            : fullPath,
      };
    });

    const exactMatch = routeEntries.find((route) =>
      matchPath({ path: route.fullPath || '/', end: true }, normalizedPath)
    );
    if (exactMatch?.name) return exactMatch.name;

    const partialMatch = routeEntries
      .filter((route) => route.fullPath !== '/')
      .sort((a, b) => b.fullPath.length - a.fullPath.length)
      .find((route) =>
        matchPath({ path: route.fullPath, end: false }, normalizedPath)
      );

    return partialMatch?.name || 'Dashboard';
  };

  const pageTitle = getBrandText(location.pathname);
  const isMobileNavActive = (section) => {
    if (section === 'home') return location.pathname === '/';
    if (section === 'wallet') {
      return location.pathname === '/wallet' && location.hash !== '#wallet-activity';
    }
    if (section === 'history') {
      return location.pathname === '/wallet' && location.hash === '#wallet-activity';
    }
    if (section === 'support') {
      return location.pathname === '/support' || location.pathname.startsWith('/ticket/');
    }
    return location.pathname === '/profile';
  };

  return (
    <div className="kuku-layout-shell">
      {isAuthenticated ? (
        <Sidebar
          routes={routes}
          logo={{ innerLink: '/', text: 'Kuku Data', imgSrc: logo }}
          toggleSidebar={toggleSidebar}
        />
      ) : null}
      <div className="kuku-main-panel">
        <CustomerNavbar
          brandText={pageTitle}
          breadcrumb={`Home / ${pageTitle}`}
          toggleSidebar={isAuthenticated ? toggleSidebar : undefined}
          sidebarOpened={sidebarOpened}
        />
        <main className="kuku-layout-content" ref={mainPanelRef}>
          <Routes>
            {getRoutes(routes)}
            <Route path="*" element={<Navigate to="/error" replace />} />
          </Routes>
          {location.pathname === '/admin/maps' ? null : <Footer />}
        </main>
      </div>
      {isAuthenticated ? (
        <>
          <style>{`
            .kuku-mobile-bottom-nav{display:none}
            @media(max-width:700px){
              .kuku-layout-content{padding-bottom:96px}
              .kuku-mobile-bottom-nav{position:fixed;right:0;bottom:0;left:0;z-index:30;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));padding:7px 8px calc(7px + env(safe-area-inset-bottom));border-top:1px solid #e2e8f0;background:rgba(255,255,255,.97);box-shadow:0 -5px 18px rgba(15,23,42,.07);backdrop-filter:blur(12px)}
              .kuku-mobile-bottom-nav a{display:flex;min-width:0;min-height:48px;flex-direction:column;align-items:center;justify-content:center;gap:4px;border-radius:8px;color:#718096;text-decoration:none;font-size:9px;font-weight:650;line-height:1.1;-webkit-tap-highlight-color:transparent}
              .kuku-mobile-bottom-nav a i{font-size:16px;line-height:1}
              .kuku-mobile-bottom-nav a.active{color:#1d4ed8}
            }
          `}</style>
          <nav className="kuku-mobile-bottom-nav" aria-label="Primary navigation">
            {[
              { key: 'home', label: 'Home', to: '/', icon: 'fas fa-house' },
              { key: 'wallet', label: 'Wallet', to: '/wallet', icon: 'fas fa-wallet' },
              {
                key: 'history',
                label: 'History',
                to: '/wallet#wallet-activity',
                icon: 'fas fa-clock-rotate-left',
              },
              { key: 'support', label: 'Support', to: '/support', icon: 'fas fa-headset' },
              { key: 'account', label: 'Account', to: '/profile', icon: 'fas fa-user' },
            ].map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={isMobileNavActive(item.key) ? 'active' : ''}
                aria-current={isMobileNavActive(item.key) ? 'page' : undefined}
              >
                <i className={item.icon} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </>
      ) : null}
    </div>
  );
}
