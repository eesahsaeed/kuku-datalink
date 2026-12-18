import React from 'react';
import {
  Route,
  Routes,
  Navigate,
  useLocation,
  matchPath,
} from 'react-router-dom';

import AdminNavbar from 'components/Navbars/AdminNavbar.js';
import Footer from 'components/Footer/Footer.js';
import Sidebar from 'components/Sidebar/Sidebar.js';
import routes from 'adminRoutes';
import {
  getUser,
  needsEmailVerification,
  needsTransactionPinSetup,
} from '../../../lib/helper';
import useAdminRealtimeSound from '../../hooks/useAdminRealtimeSound';
import {
  hasAdminDashboardAccess,
  isPrimaryAdminUser,
} from '../../utils/adminAccess';
import logo from 'assets/img/logo.png';

export default function Admin() {
  const location = useLocation();
  const mainPanelRef = React.useRef(null);
  const currentUser = getUser();
  const [sidebarOpened, setSidebarOpened] = React.useState(
    document.documentElement.classList.contains('nav-open')
  );

  useAdminRealtimeSound(currentUser);

  React.useEffect(() => {
    document.documentElement.scrollTop = 0;
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    if (mainPanelRef.current) mainPanelRef.current.scrollTop = 0;
  }, [location]);

  const toggleSidebar = () => {
    document.documentElement.classList.toggle('nav-open');
    setSidebarOpened((previous) => !previous);
  };

  let adminAccessRedirect = '';
  if (!currentUser?.isAuthenticated) {
    adminAccessRedirect = '/signin';
  } else if (!hasAdminDashboardAccess(currentUser)) {
    adminAccessRedirect = '/';
  } else if (needsEmailVerification(currentUser)) {
    adminAccessRedirect = '/confirm-account';
  } else if (needsTransactionPinSetup(currentUser)) {
    adminAccessRedirect = '/setup-pin';
  }

  const getRoutes = (routeList) =>
    routeList.map((route, key) => {
      if (route.layout !== '/admin') return null;

      let element = route.component;
      if (route.requiresPrimaryAdmin && !isPrimaryAdminUser(currentUser)) {
        element = <Navigate to="/admin/dashboard" replace />;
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
      .sort((a, b) => b.fullPath.length - a.fullPath.length)
      .find((route) =>
        matchPath({ path: route.fullPath, end: false }, normalizedPath)
      );

    return partialMatch?.name || 'Dashboard';
  };

  if (adminAccessRedirect) {
    return <Navigate to={adminAccessRedirect} replace />;
  }

  const pageTitle = getBrandText(location.pathname);

  return (
    <div className="kuku-layout-shell">
      <Sidebar
        routes={routes}
        logo={{ innerLink: '/', text: 'Kuku Data', imgSrc: logo }}
        toggleSidebar={toggleSidebar}
        showWallet={false}
      />
      <div className="kuku-main-panel">
        <AdminNavbar
          brandText={pageTitle}
          breadcrumb={`Admin / ${pageTitle}`}
          toggleSidebar={toggleSidebar}
          sidebarOpened={sidebarOpened}
        />
        <main className="kuku-layout-content" ref={mainPanelRef}>
          <Routes>
            {getRoutes(routes)}
            <Route
              path="/"
              element={<Navigate to="/admin/dashboard" replace />}
            />
          </Routes>
          {location.pathname === '/admin/maps' ? null : <Footer />}
        </main>
      </div>
    </div>
  );
}
