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
import Sidebar, { KukuSidebarIcon } from 'components/Sidebar/Sidebar.js';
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

    return partialMatch?.name || 'Home';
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
    <div
      className={`kuku-layout-shell${
        isAuthenticated ? ' kuku-layout-shell-authenticated' : ''
      }`}
    >
      {isAuthenticated ? (
        <Sidebar
          routes={routes}
          logo={{ innerLink: '/', text: 'Kuku Data', imgSrc: logo }}
          toggleSidebar={toggleSidebar}
          showWallet
        />
      ) : null}
      <div className="kuku-main-panel">
        <CustomerNavbar
          brandText={pageTitle}
          breadcrumb={pageTitle === 'Home' ? 'Home' : `Home / ${pageTitle}`}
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
          <nav className="kuku-mobile-bottom-nav" aria-label="Customer primary navigation">
            {[
              { key: 'home', label: 'Home', to: '/', icon: 'dashboard' },
              { key: 'wallet', label: 'Wallet', to: '/wallet', icon: 'wallet' },
              {
                key: 'history',
                label: 'History',
                to: '/wallet#wallet-activity',
                icon: 'history',
              },
              { key: 'support', label: 'Support', to: '/support', icon: 'support' },
              { key: 'account', label: 'Account', to: '/profile', icon: 'user' },
            ].map((item) => (
              <Link
                key={item.key}
                to={item.to}
                className={isMobileNavActive(item.key) ? 'active' : ''}
                aria-current={isMobileNavActive(item.key) ? 'page' : undefined}
              >
                <KukuSidebarIcon name={item.icon} size={17} />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </>
      ) : null}
    </div>
  );
}
