import React from 'react';
import classNames from 'classnames';
import { useNavigate } from 'react-router-dom';
import {
  Button as AriaButton,
  MenuTrigger,
  Popover,
  Separator,
} from 'react-aria-components';
import { KukuTooltipTrigger } from 'components/ui/Tooltip';

import {
  Badge,
  Modal,
  ModalBody,
  ModalHeader,
  Spinner,
} from 'components/ui/primitives';
import { getUser, signout } from '../../../lib/helper';
import useNavbarNotifications from '../../hooks/useNavbarNotifications';

function AdminNavbar(props) {
  const navigate = useNavigate();
  const user = getUser();
  const pageTitle = props.brandText || 'Dashboard';
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = React.useState(false);
  const [selectedNotification, setSelectedNotification] = React.useState(null);
  const [expandedSections, setExpandedSections] = React.useState({
    complain: true,
    contact_request: true,
  });
  const {
    notifications,
    unreadCount,
    notificationsLoading,
    fetchNotifications,
    markNotificationRead,
    markNotificationsPreviewed,
  } = useNavbarNotifications(user, {
    limit: 12,
    enabled: Boolean(user?.token),
    adminInboxOnly: true,
  });

  React.useEffect(() => {
    if (!isNotificationMenuOpen || !notifications.length) return;

    const unreadVisibleNotifications = notifications.filter(
      (notification) => !notification.isRead
    );

    if (!unreadVisibleNotifications.length) return;

    void markNotificationsPreviewed(unreadVisibleNotifications);
  }, [isNotificationMenuOpen, markNotificationsPreviewed, notifications]);

  const initials =
    user?.fullName
      ?.split(' ')
      .map((part) => part.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AD';

  const formatNotificationTime = (dateString) => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleNotificationOpen = async (notification) => {
    if (!notification) return;

    if (!notification.isRead) {
      await markNotificationRead(notification);
    }

    const actionUrl = notification?.actionUrl || '';
    if (actionUrl.startsWith('/')) {
      navigate(actionUrl);
      return;
    }

    setSelectedNotification(notification);
  };

  const inferNotificationSection = React.useCallback((notification) => {
    const inboxType = notification?.meta?.adminInboxType;
    if (inboxType === 'contact_request') return 'contact_request';
    if (inboxType === 'complain') return 'complain';
    if (notification?.meta?.contactRequestId) return 'contact_request';
    if (notification?.meta?.ticketId) return 'complain';
    if (
      typeof notification?.notificationGroupKey === 'string' &&
      notification.notificationGroupKey.startsWith('contact-request:')
    ) {
      return 'contact_request';
    }
    return 'complain';
  }, []);

  const groupedNotifications = React.useMemo(() => {
    const sections = {
      complain: [],
      contact_request: [],
    };

    notifications.forEach((notification) => {
      const section = inferNotificationSection(notification);
      sections[section].push(notification);
    });

    return [
      {
        key: 'complain',
        title: 'Complains',
        subtitle: 'Support tickets and replies',
        items: sections.complain,
      },
      {
        key: 'contact_request',
        title: 'Contact Us',
        subtitle: 'Development and enquiry requests',
        items: sections.contact_request,
      },
    ];
  }, [inferNotificationSection, notifications]);

  const toggleSection = (sectionKey) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  };

  const sectionUnreadCount = (items = []) =>
    items.reduce((total, item) => total + (item.isRead ? 0 : 1), 0);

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
        .kuku-navbar-title{margin:0;color:#172238;font-size:18px;font-weight:750;line-height:1.2}
        .kuku-navbar-breadcrumb{margin-top:4px;color:#78849a;font-size:11px}
        .kuku-navbar-actions{display:flex;align-items:center;gap:12px;margin-left:auto}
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
        @media(max-width:991px){.kuku-layout-content{padding:20px}.kuku-layout-navbar{min-height:72px;padding:10px 20px}.kuku-navbar-menu{display:inline-flex}}
        @media(max-width:600px){.kuku-layout-navbar{min-height:64px;padding:9px 14px}.kuku-layout-content{padding:14px 14px 24px}.kuku-navbar-title{font-size:15px}.kuku-navbar-breadcrumb{font-size:10px}.kuku-navbar-actions{gap:7px}.kuku-layout-navbar .navbar-action-trigger{min-height:34px}.kuku-layout-navbar .navbar-name-avatar{flex:0 0 32px;width:32px;height:32px}}
      `}</style>
      <header className="kuku-layout-navbar">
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
          <div>
            <h1 className="kuku-navbar-title">{pageTitle}</h1>
            <div className="kuku-navbar-breadcrumb">
              {props.breadcrumb || `Admin / ${pageTitle}`}
            </div>
          </div>
        </div>

        <div className="kuku-navbar-actions">
            <KukuTooltipTrigger content="Admin notifications" placement="bottom">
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
                  aria-label="Open admin notifications"
                >
                  <i className="tim-icons icon-bell-55 large-bell" />
                  {unreadCount > 0 ? (
                    <Badge color="danger" pill className="navbar-unread-badge">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </Badge>
                  ) : null}
                </AriaButton>
                <Popover placement="bottom end" offset={12} className="navbar-menu-popover">
                  <div className="navbar-menu-panel navbar-notification-panel">
                    <div className="navbar-menu-header">
                      <div>
                        <strong>Support Inbox</strong>
                        <span>Complains and Contact Us requests only</span>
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
                        {groupedNotifications.map((section) => (
                          <div
                            key={section.key}
                            className={classNames('navbar-notification-group', {
                              'navbar-notification-group-read':
                                sectionUnreadCount(section.items) === 0,
                            })}
                          >
                            <button
                              type="button"
                              className="navbar-notification-group-trigger"
                              title={`${section.title} notifications`}
                              onClick={() => toggleSection(section.key)}
                            >
                              <div className="navbar-notification-copy">
                                <div className="navbar-notification-title-row">
                                  <strong>{section.title}</strong>
                                  {sectionUnreadCount(section.items) > 0 ? (
                                    <span className="navbar-status-dot" />
                                  ) : null}
                                </div>
                                <span>{section.subtitle}</span>
                              </div>
                              <div className="navbar-notification-group-meta">
                                <span className="navbar-notification-group-count">
                                  {section.items.length}
                                </span>
                                <i
                                  className={classNames(
                                    'fas fa-chevron-down navbar-notification-group-chevron',
                                    {
                                      'navbar-notification-group-chevron-open':
                                        expandedSections[section.key],
                                    }
                                  )}
                                />
                              </div>
                            </button>
                            {expandedSections[section.key] ? (
                              <div className="navbar-notification-group-items">
                                {section.items.length > 0 ? (
                                  section.items.map((item) => (
                                  <button
                                    key={item._id}
                                    type="button"
                                    title={item.title || 'Notification'}
                                    className={classNames(
                                      'navbar-notification-item navbar-notification-child',
                                      {
                                        'navbar-notification-item-read': item.isRead,
                                      }
                                    )}
                                    onClick={() => handleNotificationOpen(item)}
                                  >
                                    <div className="navbar-notification-copy">
                                      <div className="navbar-notification-title-row">
                                        <strong>{item.title}</strong>
                                        {!item.isRead ? (
                                          <span className="navbar-status-dot" />
                                        ) : null}
                                      </div>
                                      <span>{item.message}</span>
                                    </div>
                                    <small className="navbar-notification-meta">
                                      {formatNotificationTime(item.createdAt)}
                                    </small>
                                  </button>
                                  ))
                                ) : (
                                  <div className="navbar-menu-state navbar-menu-state-compact">
                                    <span>No {section.title.toLowerCase()} yet</span>
                                  </div>
                                )}
                              </div>
                            ) : null}
                          </div>
                        ))}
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

            <KukuTooltipTrigger content="Admin account menu" placement="bottom">
              <MenuTrigger>
                <AriaButton
                  className="navbar-action-trigger navbar-avatar-container"
                  aria-label="Open admin account menu"
                >
                  <div className="navbar-name-avatar">{initials}</div>
                  <i className="fas fa-chevron-down navbar-menu-chevron" />
                </AriaButton>
                <Popover placement="bottom end" offset={12} className="navbar-menu-popover">
                  <div className="navbar-menu-panel navbar-account-panel">
                    <div className="navbar-menu-header">
                      <div>
                        <strong>{user?.fullName || 'Admin account'}</strong>
                        <span>{user?.emailAddress || 'Manage your admin tools'}</span>
                      </div>
                    </div>
                    <div className="navbar-menu-links">
                      <button
                        type="button"
                        className="navbar-menu-button"
                        title="Dashboard"
                        onClick={() => navigate('/admin/dashboard')}
                      >
                        <i className="tim-icons icon-chart-pie-36" />
                        <span>Dashboard</span>
                      </button>
                      <button
                        type="button"
                        className="navbar-menu-button"
                        title="Plans"
                        onClick={() => navigate('/admin/plans')}
                      >
                        <i className="tim-icons icon-chart-bar-32" />
                        <span>Plans</span>
                      </button>
                      <button
                        type="button"
                        className="navbar-menu-button"
                        title="Complains"
                        onClick={() => navigate('/admin/complains')}
                      >
                        <i className="tim-icons icon-bell-55" />
                        <span>Complains</span>
                      </button>
                      <Separator className="navbar-menu-separator" />
                      <button
                        type="button"
                        className="navbar-menu-button navbar-menu-button-danger"
                        title="Log out"
                        onClick={signout}
                      >
                        <i className="fas fa-arrow-right-from-bracket" />
                        <span>Log out</span>
                      </button>
                    </div>
                  </div>
                </Popover>
              </MenuTrigger>
            </KukuTooltipTrigger>
        </div>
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
          {selectedNotification?.createdAt ? (
            <small className="text-muted d-block">
              {formatNotificationTime(selectedNotification.createdAt)}
            </small>
          ) : null}
          {selectedNotification?.meta?.reference ? (
            <small className="text-muted d-block mt-2">
              Reference: {selectedNotification.meta.reference}
            </small>
          ) : null}
        </ModalBody>
      </Modal>
    </>
  );
}

export default AdminNavbar;
