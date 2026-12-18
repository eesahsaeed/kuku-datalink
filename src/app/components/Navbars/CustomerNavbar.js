import React from 'react';
import PropTypes from 'prop-types';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import classNames from 'classnames';
import {
  Button as AriaButton,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
} from 'react-aria-components';
import { KukuTooltipTrigger } from 'components/ui/Tooltip';
import logo from 'assets/img/logo.png';

import {
  Badge,
  Button,
  Modal,
  ModalBody,
  ModalHeader,
  Spinner,
} from 'components/ui/primitives';
import {
  buildAuthNavigationTarget,
  getUser,
  setPendingAuthRedirect,
  signout,
} from '../../../lib/helper';
import useNavbarNotifications from '../../hooks/useNavbarNotifications';
import { hasAdminDashboardAccess } from '../../utils/adminAccess';

const normalizeNotificationTarget = (actionUrl = '', ticketId = '') => {
  const normalizedActionUrl = String(actionUrl || '').trim();

  if (normalizedActionUrl.startsWith('/transactions')) {
    return normalizedActionUrl.replace('/transactions', '/wallet');
  }

  if (normalizedActionUrl.startsWith('/')) {
    return normalizedActionUrl;
  }

  if (ticketId) {
    return `/ticket/${ticketId}`;
  }

  return null;
};

function CustomerNavbar(props) {
  const user = getUser();
  const isAuthenticated = Boolean(user?.isAuthenticated && user?.token);
  const canAccessAdmin = hasAdminDashboardAccess(user);
  const navigate = useNavigate();
  const location = useLocation();
  const pageTitle = props.brandText || 'Dashboard';
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] =
    React.useState(false);
  const [isGuestMenuOpen, setIsGuestMenuOpen] = React.useState(false);
  const [selectedNotification, setSelectedNotification] = React.useState(null);
  const {
    notifications,
    unreadCount,
    notificationsLoading,
    fetchNotifications,
    markNotificationRead,
    markNotificationsPreviewed,
  } = useNavbarNotifications(user, {
    limit: 5,
    enabled: isAuthenticated,
  });

  React.useEffect(() => {
    if (!isNotificationMenuOpen || !notifications.length) return;

    const unreadVisibleNotifications = notifications.filter(
      (notification) => !notification.isRead
    );

    if (!unreadVisibleNotifications.length) return;

    void markNotificationsPreviewed(unreadVisibleNotifications);
  }, [isNotificationMenuOpen, markNotificationsPreviewed, notifications]);

  const handleNotificationOpen = async (notification) => {
    const actionUrl = notification?.actionUrl || '';
    const parsedParams = new URLSearchParams(
      actionUrl.includes('?') ? actionUrl.split('?')[1] : ''
    );
    const ticketId =
      notification?.meta?.ticketId ||
      parsedParams.get('ticketId') ||
      parsedParams.get('ticket');
    const targetPath = normalizeNotificationTarget(actionUrl, ticketId);

    if (!notification.isRead && user?.token) {
      await markNotificationRead(notification);
    }

    if (targetPath) {
      navigate(targetPath);
      return;
    }

    setSelectedNotification(notification);
  };

  const formatNotificationTime = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getContinuationTarget = () => {
    const returnTo = `${location.pathname}${location.search || ''}`;
    setPendingAuthRedirect(returnTo);
    return returnTo;
  };

  return (
    <>
      <style>{`
        .kuku-layout-shell{display:flex;min-height:100vh;background:#f4f7fb;color:#172238;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
        .kuku-layout-shell,.kuku-layout-shell *{box-sizing:border-box}
        .kuku-main-panel{display:flex;flex:1;flex-direction:column;min-width:0;min-height:100vh}
        .kuku-layout-content{flex:1;min-width:0;padding:24px 28px 28px}
        .kuku-layout-navbar{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:82px;padding:12px 28px;border-bottom:1px solid #e2e7ef;background:#fff}
        .kuku-navbar-heading{display:flex;align-items:center;gap:12px;min-width:0}
        .kuku-navbar-menu{display:none;align-items:center;justify-content:center;width:36px;height:36px;border:1px solid #e0e6ef;border-radius:8px;background:#fff;color:#34445f;font-size:17px}
        .kuku-guest-menu-trigger,.kuku-guest-brand{display:none}
        .kuku-guest-brand{align-items:center;gap:8px;color:#172238;text-decoration:none;font-size:12px;font-weight:800;letter-spacing:.03em;white-space:nowrap}
        .kuku-guest-brand-mark{display:grid;width:25px;height:25px;place-items:center;overflow:hidden;border-radius:50%;background:linear-gradient(135deg,#57b8ff,#463bd2)}
        .kuku-guest-brand-mark img{width:100%;height:100%;object-fit:cover}
        .kuku-guest-brand-text span{color:#2563eb}
        .kuku-guest-menu-panel{position:absolute;top:calc(100% + 5px);left:12px;z-index:12;display:grid;min-width:180px;gap:2px;padding:7px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;box-shadow:0 12px 28px rgba(15,23,42,.14)}
        .kuku-guest-menu-panel a{padding:9px 10px;border-radius:7px;color:#334155;text-decoration:none;font-size:12px;font-weight:600}
        .kuku-guest-menu-panel a:hover{background:#eff6ff;color:#1d4ed8}
        .kuku-navbar-title{margin:0;color:#172238;font-size:18px;font-weight:750;line-height:1.2}
        .kuku-navbar-breadcrumb{margin-top:4px;color:#78849a;font-size:11px}
        .kuku-navbar-actions{display:flex;align-items:center;gap:12px;margin-left:auto}
        .customer-navbar-profile-cluster{display:flex;align-items:center;gap:12px}
        .kuku-layout-navbar .navbar-action-trigger{position:relative;display:flex;align-items:center;justify-content:center;min-width:40px;min-height:40px;border:0;border-radius:12px;background:transparent;color:#334155;box-shadow:none;transition:color .16s ease,transform .16s ease}
        .kuku-layout-navbar .navbar-action-trigger:hover{transform:translateY(-1px);border:0;background:transparent;color:#1d4ed8;box-shadow:none}
        .kuku-layout-navbar .navbar-action-trigger:focus-visible{outline:2px solid rgba(37,99,235,.6);outline-offset:2px;border:0;background:transparent;box-shadow:none}
        .kuku-layout-navbar .navbar-action-trigger[aria-expanded="true"]{border:0;background:transparent;color:#1d4ed8;box-shadow:none}
        .kuku-layout-navbar .navbar-notification-trigger{width:40px;height:40px;padding:0;font-size:17px}
        .kuku-layout-navbar .navbar-notification-trigger .large-bell{color:#334155!important;font-size:17px!important}
        .kuku-layout-navbar .navbar-avatar-container{flex:0 0 auto;gap:8px;padding:3px 9px 3px 4px;overflow:visible;border-radius:999px;-webkit-tap-highlight-color:transparent}
        .kuku-layout-navbar .navbar-avatar-container,.kuku-layout-navbar .navbar-avatar-container:hover,.kuku-layout-navbar .navbar-avatar-container:active,.kuku-layout-navbar .navbar-avatar-container[aria-expanded="true"]{border:0!important;background:transparent!important;box-shadow:none!important}
        .kuku-layout-navbar .navbar-name-avatar{display:grid;flex:0 0 34px;width:34px;height:34px;aspect-ratio:1;margin:0;place-items:center;overflow:hidden;border:2px solid #fff;border-radius:50%!important;background:#dbeafe!important;background-clip:padding-box;color:#1e3a8a;font-size:12px;font-weight:800;box-shadow:0 0 0 1px #b7c8de,0 2px 5px rgba(15,23,42,.16)}
        .kuku-layout-navbar .navbar-avatar-container:focus-visible{outline:none;outline-offset:0}
        .kuku-layout-navbar .navbar-avatar-container:focus-visible .navbar-name-avatar{box-shadow:0 0 0 3px rgba(37,99,235,.24),0 2px 5px rgba(15,23,42,.16)}
        .kuku-layout-navbar .navbar-menu-chevron{color:#64748b;font-size:10px}
        .kuku-layout-navbar .customer-navbar-cta{display:inline-flex;align-items:center;gap:7px;min-height:36px;border-radius:8px;padding:8px 13px;font-size:12px;font-weight:700}
        .kuku-layout-navbar .customer-navbar-cta-secondary{border:1px solid #d5deeb;background:#fff;color:#1c2b46}
        .kuku-layout-navbar .customer-navbar-cta-primary{border:1px solid #2458dc;background:#2458dc;color:#fff}
        @media(max-width:991px){.kuku-layout-content{padding:20px}.kuku-layout-navbar{min-height:72px;padding:10px 20px}.kuku-navbar-menu{display:inline-flex}}
        @media(max-width:600px){.kuku-layout-navbar{min-height:58px;padding:8px 14px}.kuku-layout-content{padding:14px 14px 24px}.kuku-navbar-heading{gap:8px}.kuku-navbar-title{font-size:13px;letter-spacing:.04em;text-transform:uppercase}.kuku-navbar-breadcrumb{display:none}.kuku-navbar-actions{gap:7px}.customer-navbar-profile-cluster{gap:7px}.customer-navbar-profile-cluster .navbar-avatar-container{display:none}.kuku-layout-navbar .customer-navbar-cta{padding:8px 9px;font-size:11px}.kuku-layout-navbar .customer-navbar-cta i{display:none}.kuku-layout-navbar .navbar-action-trigger{min-height:34px}.kuku-layout-navbar .navbar-name-avatar{flex:0 0 32px;width:32px;height:32px}.kuku-layout-navbar-guest{gap:6px}.kuku-layout-navbar-guest .kuku-navbar-menu{display:inline-flex;width:32px;height:32px;flex:0 0 32px}.kuku-layout-navbar-guest .kuku-navbar-page-heading{display:none}.kuku-layout-navbar-guest .kuku-guest-menu-trigger{display:inline-flex}.kuku-layout-navbar-guest .kuku-guest-brand{display:inline-flex}.kuku-layout-navbar-guest .kuku-navbar-actions{gap:6px}.kuku-layout-navbar-guest .customer-navbar-cta{min-height:33px;padding:7px 8px;font-size:10px}}
      `}</style>
      <header
        className={classNames('kuku-layout-navbar', {
          'kuku-layout-navbar-guest': !isAuthenticated,
        })}
      >
        <div className="kuku-navbar-heading">
          {props.toggleSidebar ? (
            <button
              type="button"
              className="kuku-navbar-menu"
              aria-label="Toggle navigation menu"
              aria-expanded={props.sidebarOpened}
              onClick={props.toggleSidebar}
            >
              <i className="fas fa-bars" aria-hidden="true" />
            </button>
          ) : null}
          {!isAuthenticated ? (
            <button
              type="button"
              className="kuku-navbar-menu kuku-guest-menu-trigger"
              aria-label="Toggle navigation menu"
              aria-expanded={isGuestMenuOpen}
              onClick={() => setIsGuestMenuOpen((previous) => !previous)}
            >
              <i className="fas fa-bars" aria-hidden="true" />
            </button>
          ) : null}
          <div className="kuku-navbar-page-heading">
            <h1 className="kuku-navbar-title">{pageTitle}</h1>
            <div className="kuku-navbar-breadcrumb">
              {props.breadcrumb || `Home / ${pageTitle}`}
            </div>
          </div>
          {!isAuthenticated ? (
            <Link className="kuku-guest-brand" to="/" aria-label="Kuku Data home">
              <span className="kuku-guest-brand-mark">
                <img src={logo} alt="" />
              </span>
              <span className="kuku-guest-brand-text">
                KUKU <span>DATA</span>
              </span>
            </Link>
          ) : null}
        </div>

        <div className="kuku-navbar-actions">
            {!isAuthenticated ? (
              <>
                <KukuTooltipTrigger content="Sign in" placement="bottom">
                  <Button
                    className="customer-navbar-cta customer-navbar-cta-secondary"
                    onClick={() =>
                      navigate(
                        buildAuthNavigationTarget(
                          '/signin',
                          getContinuationTarget()
                        )
                      )
                    }
                  >
                    <i className="fas fa-right-to-bracket" />
                    Sign In
                  </Button>
                </KukuTooltipTrigger>
                <KukuTooltipTrigger content="Sign up" placement="bottom">
                  <Button
                    className="customer-navbar-cta customer-navbar-cta-primary"
                    onClick={() =>
                      navigate(
                        buildAuthNavigationTarget(
                          '/signup',
                          getContinuationTarget()
                        )
                      )
                    }
                  >
                    <i className="fas fa-user-plus" />
                    Sign Up
                  </Button>
                </KukuTooltipTrigger>
              </>
            ) : (
              <div className="customer-navbar-profile-cluster">
                <KukuTooltipTrigger content="Notifications" placement="bottom">
                  <MenuTrigger
                    onOpenChange={(isOpen) => {
                      setIsNotificationMenuOpen(isOpen);
                      if (isOpen) {
                        void fetchNotifications({
                          force: notifications.length === 0,
                        });
                      }
                    }}
                  >
                    <AriaButton
                      className="navbar-action-trigger navbar-notification-trigger"
                      aria-label="Open notifications"
                    >
                      <i className="tim-icons icon-bell-55 large-bell" />
                      {unreadCount > 0 && (
                        <Badge
                          color="danger"
                          pill
                          className="navbar-unread-badge"
                        >
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </Badge>
                      )}
                    </AriaButton>
                    <Popover
                      placement="bottom end"
                      offset={12}
                      className="navbar-menu-popover"
                    >
                      <div className="navbar-menu-panel navbar-notification-panel">
                        <div className="navbar-menu-header">
                          <div>
                            <strong>Notifications</strong>
                            <span>Stay on top of new activity</span>
                          </div>
                          {unreadCount > 0 ? (
                            <Badge color="info">{unreadCount} unread</Badge>
                          ) : null}
                        </div>

                        {notificationsLoading ? (
                          <div className="navbar-menu-state">
                            <Spinner size="sm" color="primary" />
                            <span>Loading notifications...</span>
                          </div>
                        ) : notifications.length > 0 ? (
                          <div className="navbar-notification-scroll">
                            <Menu
                              className="navbar-notification-list"
                              onAction={(key) => {
                                const notification = notifications.find(
                                  (item) => item._id === key
                                );
                                if (notification) {
                                  handleNotificationOpen(notification);
                                }
                              }}
                            >
                              {notifications.map((notification) => (
                                <MenuItem
                                  key={notification._id}
                                  id={notification._id}
                                  title={notification.title || 'Notification'}
                                  className={classNames(
                                    'navbar-notification-item',
                                    {
                                      'navbar-notification-item-read':
                                        notification.isRead,
                                    }
                                  )}
                                  textValue={`${notification.title} ${
                                    notification.message || ''
                                  }`}
                                >
                                  <div className="navbar-notification-copy">
                                    <div className="navbar-notification-title-row">
                                      <strong>{notification.title}</strong>
                                      {!notification.isRead ? (
                                        <span className="navbar-status-dot" />
                                      ) : null}
                                    </div>
                                    <span>{notification.message}</span>
                                  </div>
                                  <small className="navbar-notification-meta">
                                    {notification.groupedCount > 1 ? (
                                      <span className="navbar-notification-thread-count">
                                        {notification.groupedCount} in thread
                                      </span>
                                    ) : null}
                                    {formatNotificationTime(
                                      notification.createdAt
                                    )}
                                  </small>
                                </MenuItem>
                              ))}
                            </Menu>
                          </div>
                        ) : (
                          <div className="navbar-menu-state">
                            <i className="tim-icons icon-check-2" />
                            <span>No new notifications</span>
                          </div>
                        )}
                      </div>
                    </Popover>
                  </MenuTrigger>
                </KukuTooltipTrigger>

                <KukuTooltipTrigger content="Account menu" placement="bottom">
                  <MenuTrigger>
                    <AriaButton
                      className="navbar-action-trigger navbar-avatar-container"
                      aria-label="Open account menu"
                    >
                      <div className="navbar-name-avatar">
                        {user?.fullName?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <i className="fas fa-chevron-down navbar-menu-chevron" />
                    </AriaButton>
                    <Popover
                      placement="bottom end"
                      offset={12}
                      className="navbar-menu-popover"
                    >
                      <div className="navbar-menu-panel navbar-account-panel">
                        <div className="navbar-menu-header">
                          <div>
                            <strong>{user?.fullName || 'Account'}</strong>
                            <span>
                              {user?.emailAddress || 'Manage your profile'}
                            </span>
                          </div>
                        </div>
                        <Menu className="navbar-menu-links">
                          <MenuItem
                            id="profile"
                            className="navbar-menu-button"
                            title="Profile"
                            onAction={() => navigate('/profile')}
                            textValue="Profile"
                          >
                            <i className="fas fa-user-circle" />
                            <span>Profile</span>
                          </MenuItem>
                          <MenuItem
                            id="about"
                            className="navbar-menu-button"
                            title="About Us"
                            onAction={() => navigate('/about-us')}
                            textValue="About Us"
                          >
                            <i className="fas fa-circle-info" />
                            <span>About Us</span>
                          </MenuItem>
                          <MenuItem
                            id="contact"
                            className="navbar-menu-button"
                            title="Contact Us"
                            onAction={() => navigate('/contact-us')}
                            textValue="Contact Us"
                          >
                            <i className="fas fa-headset" />
                            <span>Contact Us</span>
                          </MenuItem>
                          <MenuItem
                            id="support"
                            className="navbar-menu-button"
                            title="Support"
                            onAction={() => navigate('/support')}
                            textValue="Support"
                          >
                            <i className="fas fa-comments" />
                            <span>Support</span>
                          </MenuItem>
                          {canAccessAdmin ? (
                            <MenuItem
                              id="admin-dashboard"
                              className="navbar-menu-button"
                              title="Admin Dashboard"
                              onAction={() => navigate('/admin/dashboard')}
                              textValue="Admin Dashboard"
                            >
                              <i className="tim-icons icon-chart-pie-36" />
                              <span>Admin Dashboard</span>
                            </MenuItem>
                          ) : null}
                          <Separator className="navbar-menu-separator" />
                          <MenuItem
                            id="logout"
                            className="navbar-menu-button navbar-menu-button-danger"
                            title="Log out"
                            onAction={signout}
                            textValue="Log out"
                          >
                            <i className="fas fa-arrow-right-from-bracket" />
                            <span>Log out</span>
                          </MenuItem>
                        </Menu>
                      </div>
                    </Popover>
                  </MenuTrigger>
                </KukuTooltipTrigger>
              </div>
            )}
        </div>
        {!isAuthenticated && isGuestMenuOpen ? (
          <nav className="kuku-guest-menu-panel" aria-label="Guest navigation">
            <Link to="/" onClick={() => setIsGuestMenuOpen(false)}>
              Dashboard
            </Link>
            <Link to="/contact-us" onClick={() => setIsGuestMenuOpen(false)}>
              Contact Support
            </Link>
            <Link to="/privacy-policy" onClick={() => setIsGuestMenuOpen(false)}>
              Privacy Policy
            </Link>
          </nav>
        ) : null}
      </header>

      <Modal
        isOpen={Boolean(selectedNotification)}
        toggle={() => setSelectedNotification(null)}
      >
        <ModalHeader toggle={() => setSelectedNotification(null)}>
          {selectedNotification?.title || 'Notification'}
        </ModalHeader>
        <ModalBody>
          <p>{selectedNotification?.message}</p>
          {selectedNotification?.createdAt && (
            <small className="text-muted d-block">
              {formatNotificationTime(selectedNotification.createdAt)}
            </small>
          )}
        </ModalBody>
      </Modal>
    </>
  );
}

export default CustomerNavbar;

CustomerNavbar.propTypes = {
  sidebarOpened: PropTypes.bool,
  toggleSidebar: PropTypes.func,
  brandText: PropTypes.string,
  breadcrumb: PropTypes.string,
};
