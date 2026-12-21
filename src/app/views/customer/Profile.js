import React, { useState, useEffect, useRef } from 'react';
import { format, isValid } from 'date-fns';
import {
  Container,
  Card,
  CardBody,
  Button,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Form,
  FormGroup,
  Label,
  Input,
  FormFeedback,
} from 'components/ui/primitives';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { CopyToClipboard } from 'react-copy-to-clipboard';
import {
  getUser,
  networkTimeout,
  normalizePhoneInputValue,
  signin,
  signout,
} from '../../../lib/helper';
import PinBoxes from '../../components/PinBoxes/PinBoxes';

import Loading from 'components/Loading/Loading';

const EditProfileModal = ({ isOpen, toggle, user, onUpdate }) => {
  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    phoneNumber: user?.phoneNumber || '',
    emailAddress: user?.emailAddress || '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (user) {
      setFormData({
        fullName: user.fullName || '',
        phoneNumber: user.phoneNumber || '',
        emailAddress: user.emailAddress || '',
      });
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'phoneNumber' ? normalizePhoneInputValue(value) : value,
    }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required';
    if (!formData.emailAddress.trim())
      newErrors.emailAddress = 'Email is required';
    if (formData.emailAddress && !/\S+@\S+\.\S+/.test(formData.emailAddress)) {
      newErrors.emailAddress = 'Invalid email format';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const loadingToast = toast.loading('Updating your profile...');
    setIsLoading(true);

    try {
      const token = user?.token || getUser()?.token;
      const response = await axios.put(
        `/api/authentication/update-profile`,
        formData,
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: networkTimeout,
        }
      );

      if (response.data.user) {
        const updatedWithToken = { ...(response.data.user || {}), token };
        onUpdate(updatedWithToken);

        toast.update(loadingToast, {
          render: 'Profile updated successfully!',
          type: 'success',
          isLoading: false,
        });

        toggle();
      }
    } catch (err) {
      toast.update(loadingToast, {
        render: err.response?.data?.message || 'Failed to update profile',
        type: 'error',
        isLoading: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} toggle={toggle} centered>
      <ModalHeader toggle={toggle} className="border-0">
        Edit Profile
      </ModalHeader>
      <Form onSubmit={handleSubmit}>
        <ModalBody>
          <FormGroup>
            <Label for="fullName">Full Name</Label>
            <Input
              type="text"
              name="fullName"
              id="fullName"
              value={formData.fullName}
              onChange={handleChange}
              invalid={!!errors.fullName}
              disabled={isLoading}
            />
            {errors.fullName && <FormFeedback>{errors.fullName}</FormFeedback>}
          </FormGroup>

          <FormGroup>
            <Label for="emailAddress">Email Address</Label>
            <Input
              type="email"
              name="emailAddress"
              id="emailAddress"
              value={formData.emailAddress}
              onChange={handleChange}
              invalid={!!errors.emailAddress}
              disabled={true}
            />
            {errors.emailAddress && (
              <FormFeedback>{errors.emailAddress}</FormFeedback>
            )}
          </FormGroup>

          <FormGroup>
            <Label for="phoneNumber">Phone Number</Label>
            <Input
              type="tel"
              name="phoneNumber"
              id="phoneNumber"
              value={formData.phoneNumber}
              onChange={handleChange}
              placeholder="e.g. 0803XXX1234"
              disabled={isLoading}
            />
          </FormGroup>
        </ModalBody>
        <ModalFooter className="border-0">
          <Button color="secondary" onClick={toggle} disabled={isLoading}>
            Cancel
          </Button>
          <Button color="primary" type="submit" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </ModalFooter>
      </Form>
    </Modal>
  );
};

const ChangePinModal = ({ isOpen, toggle, user, onUpdate }) => {
  const currentPinRef = useRef(null);
  const newPinRef = useRef(null);
  const confirmNewPinRef = useRef(null);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
    }
  }, [isOpen]);

  const handleSubmit = async (completedConfirmPin = confirmNewPin) => {
    if (
      currentPin.length !== 4 ||
      newPin.length !== 4 ||
      completedConfirmPin.length !== 4
    ) {
      toast.error('Enter all PIN fields with 4 digits each');
      return;
    }

    if (newPin !== completedConfirmPin) {
      toast.error('New PIN and confirm PIN do not match');
      return;
    }

    setIsLoading(true);
    try {
      const token = user?.token || getUser()?.token;
      const response = await axios.post(
        '/api/authentication/change-pin',
        {
          currentPin,
          newPin,
          confirmNewPin: completedConfirmPin,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: networkTimeout,
        }
      );

      if (response.data?.user) {
        onUpdate({
          ...(response.data.user || {}),
          token,
          hasTransactionPin: true,
        });
      }

      toast.success(
        response.data?.message || 'Transaction PIN changed successfully'
      );
      toggle();
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Could not change transaction PIN'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} toggle={toggle} centered>
      <ModalHeader toggle={toggle} className="border-0">
        Change Transaction PIN
      </ModalHeader>
      <ModalBody>
        <div className="mb-4 text-center">
          <div className="mb-2 fw-bold">Current PIN</div>
          <PinBoxes
            ref={currentPinRef}
            value={currentPin}
            onChange={setCurrentPin}
            disabled={isLoading}
            onComplete={() => newPinRef.current?.focus()}
          />
        </div>

        <div className="mb-4 text-center">
          <div className="mb-2 fw-bold">New PIN</div>
          <PinBoxes
            ref={newPinRef}
            value={newPin}
            onChange={setNewPin}
            disabled={isLoading}
            onComplete={() => confirmNewPinRef.current?.focus()}
          />
        </div>

        <div className="text-center">
          <div className="mb-2 fw-bold">Confirm New PIN</div>
          <PinBoxes
            ref={confirmNewPinRef}
            value={confirmNewPin}
            onChange={setConfirmNewPin}
            disabled={isLoading}
            onComplete={handleSubmit}
          />
        </div>
      </ModalBody>
      <ModalFooter className="border-0">
        <Button color="secondary" onClick={toggle} disabled={isLoading}>
          Cancel
        </Button>
        <Button color="primary" onClick={handleSubmit} disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Update PIN'}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

const Profile = () => {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [changePinModalOpen, setChangePinModalOpen] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [walletBalance, setWalletBalance] = useState(null);
  const [rewardPoints, setRewardPoints] = useState(null);

  useEffect(() => {
    const user = getUser();
    if (!user) {
      navigate('/signin');
      return;
    }
    const { fullName } = user;
    document.title = `Profile - ${fullName}`;
    setCurrentUser(user);
    const cachedBalance = Number(user?.wallet?.balance ?? user?.walletBalance);
    if (Number.isFinite(cachedBalance)) setWalletBalance(cachedBalance);

    // Fetch latest user data
    axios
    .get(`/api/authentication/me`, {
      headers: { Authorization: `Bearer ${user.token}` },
      timeout: networkTimeout,
    })
    .then((res) => {
      if (res.data.success) {
        const merged = { ...user, ...res.data.user };
        setCurrentUser(merged);
      }
    })
    .catch((err) => console.error('Failed to fetch user details:', err))
    .finally(() => setLoading(false));

    axios
      .get('/api/wallet/me', {
        headers: { Authorization: 'Bearer ' + user.token },
        timeout: networkTimeout,
      })
      .then((res) => {
        const balance = Number(res.data?.wallet?.balance);
        if (res.data?.success && Number.isFinite(balance)) {
          setWalletBalance(balance);
        }
      })
      .catch(() => {});

    axios
      .get('/api/reward/points', {
        headers: { Authorization: `Bearer ${user.token}` },
        timeout: networkTimeout,
      })
      .then((res) => {
        const points = Number(res.data?.data?.points);
        if (res.data?.success && Number.isFinite(points)) setRewardPoints(points);
      })
      .catch(() => {});
  }, [navigate]);

  const formatMemberSince = (createdAt) => {
    if (!createdAt) return 'Not available';
    const date = new Date(createdAt);
    return isValid(date) ? format(date, 'MMMM yyyy') : 'Not available';
  };

  const formatWalletBalance = (amount) =>
    new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));

  const userRoles = Array.isArray(currentUser?.roles)
    ? currentUser.roles
    : currentUser?.role
      ? [currentUser.role]
      : [];
  const profileRole = userRoles.includes('admin') || currentUser?.adminDashboardAccess
    ? 'Administrator'
    : userRoles.includes('staff')
      ? 'Staff'
      : 'Customer';

  const hasVirtualAccount = currentUser?.virtualAccount?.virtual_account_number;
  const virtualAccountBankName =
    currentUser?.virtualAccount?.bank_name || 'Paystack Bank Partner';

  const showCopiedField = (field) => {
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const retryVirtualAccountProvision = async () => {
    try {
      const token = currentUser?.token || getUser()?.token;
      const response = await axios.get('/api/wallet/virtual-account', {
        headers: { Authorization: `Bearer ${token}` },
        timeout: networkTimeout,
      });

      if (response.data?.success) {
        const merged = {
          ...(currentUser || {}),
          virtualAccount: response.data.data,
        };
        setCurrentUser(merged);
        signin(merged);
        toast.success('Virtual account is ready');
      } else if (response.data?.pending) {
        toast.warning(
          response.data.message || 'Provisioning is still in progress'
        );
      }
    } catch (error) {
      const pending = error.response?.data?.pending;
      toast[pending ? 'warning' : 'error'](
        error.response?.data?.message ||
        'Could not provision virtual account right now'
      );
    }
  };

  if (loading) {
    return (
      <div className="content">
        <div style={{ position: 'relative', marginTop: '20%' }}>
          <Loading />
        </div>
      </div>
    );
  }

  return (
    <Container className="profile-page">
      <div className="profile-dashboard-grid">
        <Card className="profile-dashboard-hero">
          <div className="profile-dashboard-identity">
            <div className="profile-dashboard-avatar">
              <div>{currentUser?.fullName?.charAt(0)?.toUpperCase() || '?'}</div>
            </div>
            <div className="profile-dashboard-hero-copy">
              <div className="profile-dashboard-name-row">
                <h2>{currentUser?.fullName || 'User'}</h2>
                {currentUser?.emailVerified && (
                  <svg
                    className="profile-dashboard-verified-badge"
                    viewBox="0 0 24 24"
                    fill="none"
                    role="img"
                    aria-label="Verified account"
                    focusable="false"
                  >
                    <path d="M3.85 8.62a4 4 0 0 1 4.77-4.77 4 4 0 0 1 6.76 0 4 4 0 0 1 4.77 4.77 4 4 0 0 1 0 6.76 4 4 0 0 1-4.77 4.77 4 4 0 0 1-6.76 0 4 4 0 0 1-4.77-4.77 4 4 0 0 1 0-6.76Z" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                )}
              </div>
              <p>{currentUser?.emailAddress || '—'}</p>
              <div className="profile-dashboard-pills">
                <span className={currentUser?.blocked ? 'profile-state-pill is-blocked' : 'profile-state-pill is-active'}>
                  <i className="fas fa-circle" aria-hidden="true" />
                  {currentUser?.blocked ? 'Blocked Account' : 'Active Account'}
                </span>
                <span className="profile-role-pill">{profileRole}</span>
              </div>
            </div>
            <Button
              className="profile-edit-button"
              aria-label="Edit profile"
              onClick={() => setEditModalOpen(true)}
            >
              <i className="fas fa-pen" aria-hidden="true" />
              <span>Edit Profile</span>
            </Button>
          </div>

          <div className="profile-card-body profile-dashboard-details" style={{backgroundColor: "white"}}>
            <div className="profile-dashboard-details-heading">
              <div className="profile-dashboard-details-heading-copy">
                <h3>Profile details</h3>
                <p>Manage account credentials, role, and status</p>
              </div>
              <span className="profile-details-tag">Account information</span>
            </div>
            <dl className="profile-details-grid">
              <div className="profile-details-group">
                <div className="profile-detail-item">
                  <div className="profile-detail-topline">
                    <dt><i className="far fa-envelope" aria-hidden="true" /> Email Address</dt>
                    {/*{currentUser?.emailVerified ? (*/}
                    {/*  <span className="profile-detail-verified">*/}
                    {/*    <i className="fas fa-check-circle" aria-hidden="true" /> Verified*/}
                    {/*  </span>*/}
                    {/*) : null}*/}
                  </div>
                  <dd>
                    <span>{currentUser?.emailAddress || '—'}</span>
                    {currentUser?.emailAddress ? (
                      <CopyToClipboard
                        text={currentUser.emailAddress}
                        onCopy={() => showCopiedField('email')}
                      >
                        <button type="button" className="profile-detail-copy" aria-label="Copy email address">
                          <i className={copiedField === 'email' ? 'fas fa-check' : 'far fa-copy'} aria-hidden="true" />
                        </button>
                      </CopyToClipboard>
                    ) : null}
                  </dd>
                </div>
                <div className="profile-detail-item">
                  <div className="profile-detail-topline">
                    <dt><i className="fas fa-phone" aria-hidden="true" /> Phone Number</dt>
                  </div>
                  <dd>
                    <span>{currentUser?.phoneNumber || 'Not added yet'}</span>
                    {currentUser?.phoneNumber ? (
                      <CopyToClipboard
                        text={currentUser.phoneNumber}
                        onCopy={() => showCopiedField('phone')}
                      >
                        <button type="button" className="profile-detail-copy" aria-label="Copy phone number">
                          <i className={copiedField === 'phone' ? 'fas fa-check' : 'far fa-copy'} aria-hidden="true" />
                        </button>
                      </CopyToClipboard>
                    ) : null}
                  </dd>
                </div>
                <div className="profile-detail-item">
                  <div className="profile-detail-topline">
                    <dt><i className="fas fa-user-shield" aria-hidden="true" /> Role</dt>
                  </div>
                  <dd>
                    <span>{profileRole}</span>
                    {profileRole === 'Administrator' ? (
                      <span className="profile-detail-privilege">Admin Privileges</span>
                    ) : null}
                  </dd>
                </div>
              </div>
              <div className="profile-details-divider" aria-hidden="true" />
              <div className="profile-details-group">
                <div className="profile-detail-item">
                  <div className="profile-detail-topline">
                    <dt><i className="far fa-check-circle" aria-hidden="true" /> Account Status</dt>
                  </div>
                  <dd className={currentUser?.blocked ? 'profile-detail-status is-blocked' : 'profile-detail-status is-active'}>
                    <i className="fas fa-circle" aria-hidden="true" />
                    {currentUser?.blocked ? 'Blocked' : 'Active'}
                  </dd>
                </div>
                <div className="profile-detail-item">
                  <div className="profile-detail-topline">
                    <dt><i className="far fa-calendar" aria-hidden="true" /> Member Since</dt>
                  </div>
                  <dd>
                    <span>{formatMemberSince(currentUser?.createdAt)}</span>
                    {!currentUser?.createdAt ? <i className="fas fa-info-circle profile-member-since-info" aria-label="Join date unavailable" /> : null}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </Card>

        <Card className="profile-dashboard-account">
          <div className="profile-card-body">
            <div className="profile-account-heading">
              <i className="fas fa-landmark" aria-hidden="true" />
              <h2>Wallet &amp; Virtual Account</h2>
              {hasVirtualAccount ? (
                <span className="profile-account-status">
                  <i className="fas fa-circle" aria-hidden="true" /> Active
                </span>
              ) : null}
            </div>
            <div className="profile-account-overview">
              <div className="profile-account-metric profile-wallet-metric">
                <span><i className="fas fa-wallet" aria-hidden="true" /> Wallet balance</span>
                <strong>{walletBalance === null ? '—' : formatWalletBalance(walletBalance)}</strong>
              </div>
              <div className="profile-account-metric profile-points-metric">
                <span><i className="fas fa-award" aria-hidden="true" /> Reward points</span>
                <strong>{rewardPoints === null ? '—' : rewardPoints.toLocaleString('en-NG')}</strong>
              </div>
            </div>
            {hasVirtualAccount ? (
              <>
                <div className="profile-account-number profile-bank-details">
                  <div className="profile-bank-top-row">
                    <div className="profile-bank-detail-cell">
                      <span className="profile-bank-detail-label"><i className="fas fa-building" aria-hidden="true" /> Bank</span>
                      <strong>{virtualAccountBankName}</strong>
                    </div>
                    <CopyToClipboard
                      text={currentUser.virtualAccount.virtual_account_number}
                      onCopy={() => showCopiedField('number')}
                    >
                    <button type="button" className="profile-bank-detail-cell profile-bank-account-number" aria-label="Copy account number">
                      <span className="profile-bank-detail-label">
                        <i className="far fa-id-card" aria-hidden="true" /> Account No.
                        <i className={copiedField === 'number' ? 'fas fa-check' : 'far fa-copy'} aria-hidden="true" />
                      </span>
                      <strong>{currentUser.virtualAccount.virtual_account_number}</strong>
                    </button>
                    </CopyToClipboard>
                  </div>
                  <div className="profile-bank-details-divider" />
                  <CopyToClipboard
                    text={currentUser?.virtualAccount?.account_name || currentUser?.fullName || 'Kuku Data'}
                    onCopy={() => showCopiedField('name')}
                  >
                  <button type="button" className="profile-bank-account-name" aria-label="Copy account name">
                    <div>
                      <span className="profile-bank-detail-label"><i className="far fa-id-badge" aria-hidden="true" /> Account Name</span>
                      <strong>{currentUser?.virtualAccount?.account_name || currentUser?.fullName || 'Kuku Data'}</strong>
                    </div>
                    <span className="profile-copy-account">
                      <i className={copiedField === 'name' ? 'fas fa-check' : 'far fa-copy'} aria-hidden="true" />
                      {copiedField === 'name' ? 'Copied' : 'Copy'}
                    </span>
                  </button>
                  </CopyToClipboard>
                </div>
                <div className="profile-account-benefits">
                  <span>0% Transfer Fee</span>
                  <span>Instant Settlement</span>
                  <span>Auto-Confirmed</span>
                </div>
                <div className="profile-account-notice">
                  <i className="fas fa-check" aria-hidden="true" />
                  <span>Transfer with 0% fees. Your wallet updates automatically after payment confirmation.</span>
                </div>
              </>
            ) : (
              <div className="profile-account-empty">
                <p>No personal virtual account yet. Retry provisioning to prepare your funding account.</p>
                <Button className="profile-copy-account" onClick={retryVirtualAccountProvision}>
                  Retry Provisioning
                </Button>
              </div>
            )}
          </div>
        </Card>

        <Card className="profile-dashboard-actions">
          <div className="profile-card-body">
            <div className="profile-section-heading">
              <i className="fas fa-shield-alt" aria-hidden="true" />
              <div>
                <h2 className="profile-section-title">Security &amp; Quick Actions</h2>
                <p>Manage security settings &amp; account access</p>
              </div>
            </div>
            <div className="profile-quick-actions">
              {currentUser.authType === 'email' && (
                <Button
                  className="profile-quick-action-btn profile-action-password"
                  onClick={() => navigate('/forgot-password')}
                >
                  <span className="profile-action-icon profile-icon-password">
                    <i className="fas fa-lock" aria-hidden="true" />
                  </span>
                  <span className="profile-quick-action-copy">
                    <strong>Reset Password</strong>
                    <small>Update your account login password</small>
                  </span>
                  <i className="fas fa-chevron-right" aria-hidden="true" />
                </Button>
              )}
              <Button
                className="profile-quick-action-btn profile-action-pin"
                onClick={() => setChangePinModalOpen(true)}
              >
                <span className="profile-action-icon profile-icon-pin">
                  <i className="fas fa-key" aria-hidden="true" />
                </span>
                <span className="profile-quick-action-copy">
                  <strong>Change Transaction PIN</strong>
                  <small>Update your 4-digit transfer PIN</small>
                </span>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </Button>
              <Button
                className="profile-quick-action-btn profile-action-forgot"
                onClick={() => navigate('/forgot-pin')}
              >
                <span className="profile-action-icon profile-icon-forgot">
                  <i className="fas fa-lock" aria-hidden="true" />
                </span>
                <span className="profile-quick-action-copy">
                  <strong>Forgot Transaction PIN</strong>
                  <small>Recover or reset your forgotten PIN</small>
                </span>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </Button>
              {/*<div*/}
              {/*  className="profile-quick-action-btn profile-action-biometric"*/}
              {/*  role="group"*/}
              {/*  aria-disabled="true"*/}
              {/*  aria-label="Fingerprint Purchase is available in the mobile app"*/}
              {/*  title="Fingerprint purchase is available in the Kuku Data mobile app"*/}
              {/*>*/}
              {/*  <span className="profile-action-icon profile-icon-biometric">*/}
              {/*    <i className="fas fa-fingerprint" aria-hidden="true" />*/}
              {/*  </span>*/}
              {/*  <span className="profile-quick-action-copy">*/}
              {/*    <strong>Fingerprint Purchase</strong>*/}
              {/*    <small>Authenticate using biometric ID in the mobile app</small>*/}
              {/*  </span>*/}
              {/*  <span className="profile-bio-switch" aria-hidden="true"><span /></span>*/}
              {/*</div>*/}
              <Button
                className="profile-quick-action-btn profile-action-logout"
                onClick={signout}
              >
                <i className="fas fa-sign-out-alt" aria-hidden="true" />
                <span>Log Out</span>
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Modals */}
      {currentUser && (
        <>
          <EditProfileModal
            isOpen={editModalOpen}
            toggle={() => setEditModalOpen(false)}
            user={currentUser}
            onUpdate={(updatedUser) => {
              setCurrentUser((prev) => {
                const merged = { ...(prev || {}), ...(updatedUser || {}) };
                try {
                  signin(merged);
                } catch (err) {
                  console.error('Failed to update local session:', err);
                }
                return merged;
              });
            }}
          />
          <ChangePinModal
            isOpen={changePinModalOpen}
            toggle={() => setChangePinModalOpen(false)}
            user={currentUser}
            onUpdate={(updatedUser) => {
              setCurrentUser((prev) => {
                const merged = { ...(prev || {}), ...(updatedUser || {}) };
                try {
                  signin(merged);
                } catch (err) {
                  console.error('Failed to update local session:', err);
                }
                return merged;
              });
            }}
          />
        </>
      )}
    </Container>
  );
};

export default Profile;
