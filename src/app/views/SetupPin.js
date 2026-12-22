import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import {
  buildAuthNavigationTarget,
  getAuthReturnTo,
  getUser,
  networkTimeout,
  resolvePostAuthRedirect,
  updateUser,
} from '../../lib/helper';
import { Button, Card, CardBody, Container } from 'components/ui/primitives';
import AuthErrorCard from 'components/AuthErrorCard';
import PinInput from '../components/PinInput/PinInput';
import './SetupPin.css';

const PIN_LENGTH = 4;

const SecurePinField = forwardRef(function SecurePinField(
  { label, value, onChange, onComplete, disabled, autoFocus = false },
  ref
) {
  const fieldRef = useRef(null);
  const lastCompletedValueRef = useRef('');
  const normalizedValue = String(value || '')
    .replace(/\D/g, '')
    .slice(0, PIN_LENGTH);

  useImperativeHandle(
    ref,
    () => ({
      focus() {
        fieldRef.current?.querySelector('input')?.focus();
      },
    }),
    []
  );

  useEffect(() => {
    if (normalizedValue.length < PIN_LENGTH) {
      lastCompletedValueRef.current = '';
    }
  }, [normalizedValue]);

  const handleChange = (nextValue) => {
    const next = String(nextValue || '')
      .replace(/\D/g, '')
      .slice(0, PIN_LENGTH);
    onChange?.(next);

    if (next.length === PIN_LENGTH) {
      if (next !== lastCompletedValueRef.current) {
        lastCompletedValueRef.current = next;
        onComplete?.(next);
      }
      return;
    }

    lastCompletedValueRef.current = '';
  };

  return (
    <div ref={fieldRef} className="setup-pin-field">
      <div className="setup-pin-field__label">{label}</div>
      <PinInput
        ariaLabel={label}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        value={normalizedValue}
        onChange={handleChange}
        secure
      />
    </div>
  );
});

function SetupPin() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = getUser();
  const returnTo = getAuthReturnTo(location.search);
  const pinRef = useRef(null);
  const confirmPinRef = useRef(null);
  const mismatchTimerRef = useRef(null);
  const submittingRef = useRef(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const reportError = (message) => {
    setAuthError(message);
    toast.error(message);
  };

  useEffect(() => {
    if (currentUser?.isAuthenticated && currentUser?.token) {
      return;
    }

    navigate(buildAuthNavigationTarget('/signin', returnTo), {
      replace: true,
    });
  }, [currentUser?.isAuthenticated, currentUser?.token, navigate, returnTo]);

  useEffect(
    () => () => {
      if (mismatchTimerRef.current) {
        clearTimeout(mismatchTimerRef.current);
      }
    },
    []
  );

  const authHeaders = useMemo(() => {
    if (!currentUser?.token) return {};
    return { Authorization: `Bearer ${currentUser.token}` };
  }, [currentUser?.token]);

  const clearMismatch = () => {
    setAuthError('');
    if (mismatchTimerRef.current) {
      clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
  };

  const restartPinEntry = () => {
    const message = 'PINs do not match. Please start over.';
    setAuthError(message);
    toast.error(message);
    setPin('');
    setConfirmPin('');
    setLoading(false);
    submittingRef.current = false;

    if (mismatchTimerRef.current) {
      clearTimeout(mismatchTimerRef.current);
    }
    mismatchTimerRef.current = setTimeout(() => {
      setAuthError('');
      mismatchTimerRef.current = null;
    }, 2600);

    setTimeout(() => pinRef.current?.focus(), 0);
  };

  const handlePinChange = (nextPin) => {
    setPin(nextPin);
    if (authError) clearMismatch();
  };

  const handleConfirmPinChange = (nextPin) => {
    setConfirmPin(nextPin);
    if (authError) clearMismatch();
  };

  const submitPin = async (completedConfirmPin = confirmPin) => {
    if (submittingRef.current) return;

    if (pin.length !== PIN_LENGTH || completedConfirmPin.length !== PIN_LENGTH) {
      reportError('Enter your 4-digit PIN and confirm it');
      return;
    }

    if (pin !== completedConfirmPin) {
      restartPinEntry();
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const response = await axios.post(
        '/api/authentication/set-pin',
        {
          pin,
          confirmPin: completedConfirmPin,
        },
        {
          headers: authHeaders,
          timeout: networkTimeout,
        }
      );

      const nextUser =
        updateUser({
          ...(response.data?.user || {}),
          hasTransactionPin: true,
          pinSetupRequired: false,
        }) || getUser();
      toast.success(response.data?.message || 'PIN set successfully');

      navigate(resolvePostAuthRedirect(nextUser, returnTo), { replace: true });
    } catch (error) {
      const statusCode = Number(error.response?.status || 0);
      const errorMessage = error.response?.data?.message || 'Could not set PIN';

      if (
        statusCode === 401 &&
        /token|authoriz|access denied/i.test(errorMessage)
      ) {
        reportError('Your session has expired. Please sign in again.');
        localStorage.removeItem('user');
        navigate(buildAuthNavigationTarget('/signin', returnTo), {
          replace: true,
        });
        return;
      }

      reportError(errorMessage);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell setup-pin-shell">
      <Container fluid className="setup-pin-container">
        <Card className="auth-card auth-pin-card setup-pin-card">
          <div className="setup-pin-card__topbar">
            <button
              type="button"
              className="setup-pin-back"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <span aria-hidden="true">←</span>
            </button>
            <div className="setup-pin-progress" aria-label="Step 2 of 2">
              <span>Step 2 of 2</span>
              <span className="setup-pin-progress__track" aria-hidden="true">
                <span />
              </span>
            </div>
          </div>

          <CardBody className="setup-pin-card__body">
            <header className="setup-pin-heading">
              <div className="setup-pin-hero" aria-hidden="true">
                <svg viewBox="0 0 48 48" focusable="false">
                  <path
                    d="M24 4.5 39 10v11.4c0 10-6.3 17.1-15 22.1C15.3 38.5 9 31.4 9 21.4V10l15-5.5Z"
                    fill="currentColor"
                  />
                  <circle cx="24" cy="20" r="4" fill="#fff" />
                  <path d="M22.2 23h3.6l1.1 8h-5.8l1.1-8Z" fill="#fff" />
                </svg>
                <span className="setup-pin-sparkle setup-pin-sparkle--one">✦</span>
                <span className="setup-pin-sparkle setup-pin-sparkle--two">✦</span>
              </div>
              <h1>Set up Security PIN</h1>
              <p>
                Create a 4-digit PIN to secure your transactions and account.
              </p>
            </header>

            <AuthErrorCard message={authError} />

            <div className="setup-pin-fields">
              <SecurePinField
                ref={pinRef}
                label="Enter PIN"
                value={pin}
                onChange={handlePinChange}
                onComplete={() => confirmPinRef.current?.focus()}
                disabled={loading}
                autoFocus
              />
              <SecurePinField
                ref={confirmPinRef}
                label="Confirm PIN"
                value={confirmPin}
                onChange={handleConfirmPinChange}
                onComplete={submitPin}
                disabled={loading}
              />
            </div>

            <p className="setup-pin-note">
              Please enter your 4-digit PIN. Never share your PIN with anyone.
            </p>

            <Button
              color="primary"
              className="setup-pin-submit"
              onClick={() => submitPin()}
              disabled={
                loading ||
                pin.length !== PIN_LENGTH ||
                confirmPin.length !== PIN_LENGTH
              }
            >
              {loading ? 'Saving...' : 'Save PIN'}
            </Button>
          </CardBody>
        </Card>
      </Container>
    </div>
  );
}

export default SetupPin;
