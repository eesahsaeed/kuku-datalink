import React from 'react';
import PropTypes from 'prop-types';
import axios from 'axios';
import { Link, NavLink } from 'react-router-dom';
import { getUser, networkTimeout } from '../../../lib/helper';
import { useSocket } from 'contexts/SocketContext';
import { isPrimaryAdminUser } from '../../utils/adminAccess';

const getInitialWalletBalance = (user) => {
  const balance = user?.wallet?.balance ?? user?.walletBalance ?? user?.balance;
  return balance !== undefined && balance !== null && Number.isFinite(Number(balance))
    ? Number(balance)
    : null;
};

const formatWalletBalance = (amount) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

const iconNamesByClass = {
  'fa-house': 'dashboard',
  'fa-wallet': 'wallet',
  'fa-credit-card': 'wallet',
  'fa-user': 'user',
  'fa-headset': 'support',
  'fa-message': 'support',
  'fa-ticket': 'support',
  'fa-gear': 'settings',
  'fa-clock-rotate-left': 'history',
};

export function KukuSidebarIcon({ name, size = 16, className = 'kuku-sidebar-icon' }) {
  const icon = {
    dashboard: (
      <>
        <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.4" />
        <rect x="14" y="3.5" width="6.5" height="6.5" rx="1.4" />
        <rect x="3.5" y="14" width="6.5" height="6.5" rx="1.4" />
        <rect x="14" y="14" width="6.5" height="6.5" rx="1.4" />
      </>
    ),
    wallet: (
      <>
        <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
        <path d="M3.5 9.5h17M7 14h3" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    support: (
      <>
        <path d="M5.5 4.5h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 3v-3h-1a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z" />
        <path d="M8 10h.01M12 10h.01M16 10h.01" />
      </>
    ),
    history: (
      <>
        <path d="M4 8a8 8 0 1 1-1 5" />
        <path d="M3 4v5h5M12 8v4l3 2" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
      </>
    ),
  }[name];

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icon || null}
    </svg>
  );
}

function Sidebar({ routes = [], logo, toggleSidebar, showWallet = true }) {
  const user = getUser();
  const socket = useSocket();
  const userId = String(user?._id || user?.id || '').trim();
  const token = user?.token || '';
  const isAuthenticated = Boolean(user?.isAuthenticated && user?.token);
  const [walletBalance, setWalletBalance] = React.useState(() =>
    getInitialWalletBalance(user)
  );
  const [walletBalanceLoading, setWalletBalanceLoading] = React.useState(false);
  const walletEventVersionRef = React.useRef(0);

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

  React.useEffect(() => {
    if (!showWallet || !isAuthenticated || !token) return undefined;

    let isMounted = true;
    const eventVersionAtRequest = walletEventVersionRef.current;
    setWalletBalanceLoading(true);

    axios
      .get('/api/wallet/me', {
        headers: { Authorization: `Bearer ${token}` },
        timeout: networkTimeout,
      })
      .then((response) => {
        const rawBalance = response?.data?.wallet?.balance;
        const nextBalance = Number(rawBalance);
        if (
          isMounted &&
          eventVersionAtRequest === walletEventVersionRef.current &&
          response?.data?.success &&
          rawBalance !== null &&
          rawBalance !== undefined &&
          Number.isFinite(nextBalance)
        ) {
          setWalletBalance(nextBalance);
        }
      })
      .catch(() => {
        // Wallet details can still be opened from the Wallet page.
      })
      .finally(() => {
        if (isMounted) setWalletBalanceLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, showWallet, token, userId]);

  React.useEffect(() => {
    if (!showWallet || !isAuthenticated || !token || !socket) return undefined;

    const handleWalletUpdated = (data = {}) => {
      const eventUserId = String(data.userId || data.user?._id || data.user?.id || '').trim();
      const amount = Number(data.amount);
      if (
        !userId ||
        !eventUserId ||
        eventUserId !== userId ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) return;

      const status = String(data.status || '').toLowerCase().trim();
      const isSuccess =
        status.includes('success') ||
        status === 'succeeded' ||
        status === 'completed' ||
        data.success === true;
      if (!isSuccess) return;

      const observedBalance = Number(data.newBalance);
      walletEventVersionRef.current += 1;
      setWalletBalance((previousBalance) =>
        data.newBalance != null && Number.isFinite(observedBalance)
          ? observedBalance
          : Number(previousBalance || 0) + amount
      );
      setWalletBalanceLoading(false);
    };

    socket.on('wallet:updated', handleWalletUpdated);
    return () => socket.off('wallet:updated', handleWalletUpdated);
  }, [isAuthenticated, showWallet, socket, token, userId]);

  return (
    <>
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
                    {iconNamesByClass[String(route.icon || '').split(' ').pop()] ? (
                      <KukuSidebarIcon
                        name={iconNamesByClass[String(route.icon || '').split(' ').pop()]}
                      />
                    ) : (
                      <i className={route.icon} aria-hidden="true" />
                    )}
                    <span>{route.rtlName || route.name}</span>
                    {route.badge ? (
                      <span className="kuku-sidebar-link-badge">{route.badge}</span>
                    ) : null}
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
            <strong aria-live="polite">
              {walletBalance !== null
                ? formatWalletBalance(walletBalance)
                : walletBalanceLoading
                  ? 'Loading balance…'
                  : 'Unavailable'}
            </strong>
            <Link
              className="kuku-sidebar-fund"
              to="/wallet"
              aria-label="Fund wallet"
              onClick={closeOnNavigation}
            >
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Fund Wallet</span>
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
