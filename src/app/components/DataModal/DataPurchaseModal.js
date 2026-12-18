import React, { useState, useEffect } from 'react';
import {
  Button,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Alert,
  Spinner,
  FormGroup,
} from 'components/ui/primitives';
import NaturalComboBox from 'components/NaturalComboBox/NaturalComboBox';
import axios from 'axios';
import CelebrationConfetti from 'components/CelebrationConfetti/CelebrationConfetti';
import WalletBalanceCard from 'constants/WalletBalanceCard'; // adjust path

import {
  clearPendingAuthRedirect,
  getUser,
  isValidNigerianMobileNumber,
  networkTimeout,
  formatToNaira,
  normalizeNigerianPhoneNumber,
  normalizePhoneInputValue,
  getDataPlanPricingMeta,
} from '../../../lib/helper';
import { useSocket } from '../../contexts/SocketContext';
import { useNavigate } from 'react-router-dom';
import { getFriendlyPurchaseErrorMessage } from '../../utils/purchaseErrors';
import { validateAidapayRecipient } from '../../utils/aidapayValidation';
import Loading from 'components/Loading/Loading';
import { TransactionPinFields } from '../TransactionPinPrompt/TransactionPinPrompt';
import {
  dispatchPhoneBeneficiariesUpdated,
  normalizePhoneBeneficiaries,
  prioritizeBeneficiariesByUserPhone,
  PHONE_BENEFICIARIES_UPDATED_EVENT,
} from '../../utils/beneficiaryEvents';
import {
  readCachedBeneficiaries,
  readCachedWalletBalance,
  writeCachedBeneficiaries,
  writeCachedWalletBalance,
} from '../../utils/purchaseUiCache';
import {
  clearDataPurchaseDraft,
  readDataPurchaseDraft,
  saveDataPurchaseDraft,
} from '../../utils/dataPurchaseJourney';

function getDisabledStyle(disabled) {
  if (!disabled) return {};

  return {
    opacity: 0.5,
    pointerEvents: 'none',
    cursor: 'not-allowed',
    animation: 'none !important',
    transition: 'none !important',
    '& *': {
      animation: 'none !important',
      transition: 'none !important',
    },
  };
}

function resolveDataProviderBranding(providerCode = '') {
  const normalizedProviderCode = String(providerCode || '')
  .trim()
  .toLowerCase();

  if (normalizedProviderCode.includes('mtn')) {
    return { label: 'MTN', logoUrl: '/img/mtn-logo.jpg' };
  }
  if (normalizedProviderCode.includes('airtel')) {
    return { label: 'Airtel', logoUrl: '/img/airtel-logo.png' };
  }
  if (normalizedProviderCode.includes('glo')) {
    return { label: 'Glo', logoUrl: '/img/glo-logo.png' };
  }
  if (
    normalizedProviderCode.includes('9mobile') ||
    normalizedProviderCode.includes('t2mobile') ||
    normalizedProviderCode.includes('etisalat')
  ) {
    return { label: '9mobile', logoUrl: '/img/t2mobile.png' };
  }
  return { label: '', logoUrl: '' };
}

function is9mobileProviderCode(providerCode = '') {
  const normalizedProviderCode = String(providerCode || '')
  .trim()
  .toLowerCase();
  return (
    normalizedProviderCode.includes('9mobile') ||
    normalizedProviderCode.includes('t2mobile') ||
    normalizedProviderCode.includes('etisalat')
  );
}

function toFiniteNumber(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return null;
  return numericValue;
}

function resolvePackageInfo(dataPlan = {}) {
  const packageCode = String(
    dataPlan?.package_api_code || dataPlan?.package_code || ''
  ).trim();
  const packageFromDetails = packageCode
    ? getDataPlanPricingMeta(packageCode)
    : null;

  const amount = toFiniteNumber(
    dataPlan?.sellingPrice ??
    dataPlan?.price ??
    packageFromDetails?.sellingPrice ??
    packageFromDetails?.price ??
    dataPlan?.package_amount ??
    dataPlan?.package_original_amount ??
    packageFromDetails?.package_original_amount ??
    packageFromDetails?.originalPrice ??
    dataPlan?.amount ??
    dataPlan?.rawPrice
  );

  if (amount != null && amount > 0) {
    return {
      amount,
      packageName:
        packageFromDetails?.package_name ||
        dataPlan?.package_name ||
        packageCode ||
        'Data plan',
    };
  }
  return null;
}

function formatDataPlanDisplayName(packageName = '') {
  return String(packageName || '')
  .replace(/\bwhatsapp\b/gi, 'WhatsApp')
  .replace(/\byoutube\b/gi, 'YouTube')
  .replace(/\btiktok\b/gi, 'TikTok')
  .replace(/\bfacebook\b/gi, 'Facebook')
  .replace(/\binstagram\b/gi, 'Instagram')
  .replace(/\s+/g, ' ')
  .trim();
}

const PLAN_BADGES = [
  { matches: /\b(?:awuf|awoof|awof)\b/, label: 'AWUF Data', bg: '#FEF3C7', border: '#FCD34D', text: '#92400E' },
  { matches: /\b(?:whats\s*app|wa)\b/, label: 'WhatsApp', bg: '#DCFCE7', border: '#86EFAC', text: '#166534' },
  { matches: /\b(?:you\s*tube|yt)\b/, label: 'YouTube', bg: '#FEE2E2', border: '#FECACA', text: '#991B1B' },
  { matches: /\b(?:face\s*book|fb)\b/, label: 'Facebook', bg: '#DBEAFE', border: '#93C5FD', text: '#1E40AF' },
  { matches: /\b(?:instagram|insta|ig)\b/, label: 'Instagram', bg: '#FCE7F3', border: '#F9A8D4', text: '#9D174D' },
  { matches: /\b(?:tiktok|tik\s+tok|tt)\b/, label: 'TikTok', bg: '#F3E8FF', border: '#D8B4FE', text: '#6B21A8' },
  { matches: /\b(?:social media|social plan|social only|social bundle|social data)\b/, label: 'Social Only', bg: '#E0E7FF', border: '#A5B4FC', text: '#3730A3' },
  { matches: /\b(?:all night|night bonus|ngt|nite|night)\b/, label: 'Night Plan', bg: '#E0F2FE', border: '#7DD3FC', text: '#075985' },
  { matches: /\b(?:d[-./\s]*t|data\s+transfer|transfer\s+data)\b/, label: 'Data Transfer', bg: '#E0F2FE', border: '#7DD3FC', text: '#075985' },
];

function resolvePlanBadges(plan = {}) {
  const planDetails =
    typeof plan === 'string'
      ? plan
      : [
        plan?.package_name,
        plan?.name,
        plan?.package_api_code,
        plan?.packageCode,
        plan?.package_code,
        plan?.planCode,
        plan?.provider_code,
        plan?.network,
      ]
      .filter(Boolean)
      .join(' ');
  const name = formatDataPlanDisplayName(planDetails).toLowerCase();

  return PLAN_BADGES.filter(
    ({ matches, excludes }) => matches.test(name) && !excludes?.test(name)
  ).map(({ matches, excludes, ...badge }) => badge);
}

function isWalletEventForUser(payload = {}, user) {
  const eventUserId = String(
    payload?.userId || payload?.user?._id || payload?.user?.id || ''
  ).trim();
  const currentUserId = String(user?._id || user?.id || '').trim();
  return Boolean(eventUserId && currentUserId && eventUserId === currentUserId);
}

function buildUsageWarning(appLabels = [], label = 'App-limited plan') {
  const appSummary =
    appLabels.length > 0 ? appLabels.join(', ') : 'selected apps';
  return {
    tone: 'warning',
    label,
    message: `This bundle is for ${appSummary} only. Regular browsing, downloads, streaming, and most other apps will not work with this plan.`,
  };
}

function resolveDataPlanUsageNotice(packageName = '') {
  const normalizedName = formatDataPlanDisplayName(packageName);
  const loweredName = normalizedName.toLowerCase();
  const limitedApps = [];

  if (loweredName.includes('whatsapp')) limitedApps.push('WhatsApp');
  if (loweredName.includes('facebook')) limitedApps.push('Facebook');
  if (loweredName.includes('youtube')) limitedApps.push('YouTube');
  if (loweredName.includes('instagram')) limitedApps.push('Instagram');
  if (loweredName.includes('tiktok')) limitedApps.push('TikTok');

  if (limitedApps.length === 1) {
    return buildUsageWarning(limitedApps, `${limitedApps[0]} only`);
  }
  if (limitedApps.length > 1) {
    return buildUsageWarning(limitedApps, `${limitedApps.join(' / ')} only`);
  }
  if (
    loweredName.includes('social media') ||
    loweredName.includes('social plan')
  ) {
    return {
      tone: 'warning',
      label: 'Social media only',
      message:
        'This bundle is for social media apps only. General browsing, large downloads, streaming, and most non-social apps will not work with this plan.',
    };
  }
  if (
    loweredName.includes('all night') ||
    loweredName.includes('night bonus')
  ) {
    return {
      tone: 'info',
      label: 'Includes a night-only bonus',
      message:
        'Part of this plan may be reserved for night use only, so daytime usage can be lower than the full advertised bundle.',
    };
  }
  if (
    loweredName.includes('awuf') ||
    loweredName.includes('awoof') ||
    loweredName.includes('awof')
  ) {
    return {
      tone: 'warning',
      label: 'Activation Notice',
      message:
        "This MTN AWUF bundle may not activate if the recipient's line has outstanding charges, unpaid subscriptions, or other carrier restrictions. To reduce the risk of failed activation, please confirm the recipient's line is active and has no outstanding balances before purchasing.",
    };
  }
  return null;
}

function createPurchaseReference() {
  return [
    'DATA',
    Date.now(),
    Math.random().toString(36).slice(2, 8).toUpperCase(),
  ].join('-');
}

function DataModal({
                     dataPlan,
                     isOpen,
                     toggleModal,
                     draftState,
                     onDraftChange,
                     onRequireAuth,
                     onPurchaseSuccess,
                   }) {
  const navigate = useNavigate();
  const [modal, setModal] = useState(Boolean(isOpen));
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [phoneNumber, setPhoneNumber] = useState(() =>
    normalizePhoneInputValue(
      draftState?.phoneNumber ||
      readDataPurchaseDraft(dataPlan).phoneNumber ||
      ''
    )
  );
  const [recipientName, setRecipientName] = useState('Unknown');
  const [phoneError, setPhoneError] = useState('');
  const [phoneValidationState, setPhoneValidationState] = useState({
    loading: false,
    verified: false,
    label: '',
  });

  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);

  const [walletBalance, setWalletBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(true);
  const [rewardPoints, setRewardPoints] = useState(null);
  const [usePoints, setUsePoints] = useState(false);

  const [beneficiaries, setBeneficiaries] = useState([]);
  const [beneficiariesLoading, setBeneficiariesLoading] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [pinPromptError, setPinPromptError] = useState('');
  const pinFieldsRef = React.useRef(null);
  const phoneValidationRequestRef = React.useRef(0);
  const purchaseReferenceRef = React.useRef('');
  const resultRef = React.useRef(null);
  const socket = useSocket();

  const providerBranding = React.useMemo(
    () =>
      resolveDataProviderBranding(
        dataPlan?.provider_code ||
        dataPlan?.provider_name ||
        dataPlan?.network
      ),
    [dataPlan?.network, dataPlan?.provider_code, dataPlan?.provider_name]
  );

  const resolvedPackageInfo = React.useMemo(
    () => resolvePackageInfo(dataPlan),
    [dataPlan]
  );

  const displayPackageName = React.useMemo(
    () =>
      formatDataPlanDisplayName(
        resolvedPackageInfo?.packageName ||
        dataPlan?.package_name ||
        'Data plan'
      ),
    [dataPlan?.package_name, resolvedPackageInfo?.packageName]
  );

  const usageNotice = React.useMemo(() => {
    const notice = resolveDataPlanUsageNotice(displayPackageName);
    return notice?.label === 'Activation Notice' ? null : notice;
  }, [displayPackageName]);

  const planBadges = React.useMemo(
    () => resolvePlanBadges(dataPlan || displayPackageName),
    [dataPlan, displayPackageName]
  );

  const isAuthenticated = Boolean(getUser()?.token);
  const isPlanUnavailable = false;

  const toggle = () => {
    const nextOpen = !modal;
    setModal(nextOpen);
    toggleModal?.();
    if (!nextOpen) resetForm();
  };

  const resetForm = () => {
    phoneValidationRequestRef.current += 1;
    setPhoneNumber('');
    setPhoneError('');
    setPhoneValidationState({
      loading: false,
      verified: false,
      label: '',
    });
    setResult(null);
    setProcessing(false);
    setConfirmOpen(false);
    setShowPinPrompt(false);
    setShowConfetti(false);
    setPinPromptError('');
    resultRef.current = null;
    purchaseReferenceRef.current = '';
    clearDataPurchaseDraft(dataPlan);
    onDraftChange?.({ phoneNumber: '' });
  };

  const isIncorrectPinError = (errorMessage = '', statusCode = 0) => {
    const normalizedMessage = String(errorMessage || '').toLowerCase();
    return (
      statusCode === 403 &&
      normalizedMessage.includes('incorrect transaction pin')
    );
  };

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    if (!socket) return undefined;

    const updateWalletFromRealtime = (payload = {}) => {
      const currentUser = getUser();
      if (!isWalletEventForUser(payload, currentUser)) return;
      if (
        payload?.newBalance != null &&
        Number.isFinite(Number(payload.newBalance))
      ) {
        const nextBalance = Number(payload.newBalance);
        setWalletBalance(nextBalance);
        if (currentUser?.token) {
          writeCachedWalletBalance(currentUser.token, nextBalance);
        }
      }
    };

    const handleRealtimeTransaction = (payload = {}) => {
      const currentUser = getUser();
      if (!isWalletEventForUser(payload, currentUser)) return;

      const currentReference = String(purchaseReferenceRef.current || '').trim();
      const eventReference = String(
        payload?.reference ||
        payload?.providerReference ||
        payload?.providerTransactionHash ||
        ''
      ).trim();

      updateWalletFromRealtime(payload);
      if (
        !currentReference ||
        !eventReference ||
        currentReference !== eventReference
      ) {
        return;
      }

      const status = String(
        payload?.status || payload?.providerStatus || ''
      )
      .trim()
      .toLowerCase();
      const isProcessing = ['processing', 'pending'].includes(status);
      const isSuccess = [
        'success',
        'successful',
        'processed',
        'completed',
        'approved',
      ].includes(status);
      const isFailed = [
        'failed',
        'failure',
        'refund',
        'refunded',
        'reversed',
        'reversal',
        'chargeback',
      ].includes(status);

      const nextMessage =
        payload?.message ||
        (isSuccess
          ? `${displayPackageName} delivered to ${normalizeNigerianPhoneNumber(
            phoneNumber
          )}`
          : isFailed
            ? `${displayPackageName} could not be completed.`
            : `${displayPackageName} is processing`);

      const currentResult = resultRef.current;
      const nextResult = {
        ...(currentResult || {}),
        reference: eventReference,
        success: isSuccess,
        processing: isProcessing,
        status,
        message: nextMessage,
      };
      resultRef.current = nextResult;
      setResult(nextResult);

      if (isSuccess && !currentResult?.success) {
        onPurchaseSuccess?.();
        setShowConfetti(true);
      }
    };

    socket.on('wallet:updated', updateWalletFromRealtime);
    socket.on('wallet-balance-update', updateWalletFromRealtime);
    socket.on('new-transaction', handleRealtimeTransaction);

    return () => {
      socket.off('wallet:updated', updateWalletFromRealtime);
      socket.off('wallet-balance-update', updateWalletFromRealtime);
      socket.off('new-transaction', handleRealtimeTransaction);
    };
  }, [displayPackageName, onPurchaseSuccess, phoneNumber, socket]);

  const fetchRewardPoints = async () => {
    const user = getUser();
    if (!user?.token) {
      setRewardPoints(0);
      return;
    }
    try {
      const res = await axios.get('/api/reward/points', {
        headers: { Authorization: `Bearer ${user.token}` },
        timeout: networkTimeout,
      });
      const points = Number(res.data?.data?.points);
      setRewardPoints(Number.isFinite(points) ? points : 0);
    } catch {
      setRewardPoints(0);
    }
  };

  useEffect(() => {
    if (modal) {
      fetchWalletBalance();
      fetchBeneficiaries();
      fetchRewardPoints();
    }
  }, [modal]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleBeneficiarySync = () => fetchBeneficiaries();
    window.addEventListener(
      PHONE_BENEFICIARIES_UPDATED_EVENT,
      handleBeneficiarySync
    );
    return () => {
      window.removeEventListener(
        PHONE_BENEFICIARIES_UPDATED_EVENT,
        handleBeneficiarySync
      );
    };
  }, []);

  useEffect(() => {
    if (typeof isOpen === 'boolean') {
      setModal(isOpen);
      if (!isOpen) resetForm();
    }
  }, [isOpen]);

  useEffect(() => {
    phoneValidationRequestRef.current += 1;
    purchaseReferenceRef.current = '';
    resultRef.current = null;
    setResult(null);
    setShowConfetti(false);
    setPhoneError('');
    setPhoneValidationState({
      loading: false,
      verified: false,
      label: '',
    });
  }, [
    dataPlan?.provider_code,
    dataPlan?.package_api_code,
    dataPlan?.package_code,
  ]);

  useEffect(() => {
    const nextPhone = normalizePhoneInputValue(
      draftState?.phoneNumber ||
      readDataPurchaseDraft(dataPlan).phoneNumber ||
      ''
    );
    if (nextPhone !== phoneNumber) {
      setPhoneNumber(nextPhone);
      if (nextPhone.length >= 10) {
        void validatePhone(nextPhone);
      } else {
        setPhoneError('');
        setPhoneValidationState({
          loading: false,
          verified: false,
          label: '',
        });
      }
    }
  }, [
    dataPlan?.package_api_code,
    dataPlan?.package_code,
    draftState?.phoneNumber,
  ]);

  const updatePhoneNumber = (value) => {
    const nextPhone = normalizePhoneInputValue(value || '');
    phoneValidationRequestRef.current += 1;
    setPhoneNumber(nextPhone);
    setPhoneError('');
    setPhoneValidationState({
      loading: false,
      verified: false,
      label: '',
    });
    saveDataPurchaseDraft(dataPlan, { phoneNumber: nextPhone });
    onDraftChange?.({ phoneNumber: nextPhone });
  };

  const fetchWalletBalance = async ({ force = false } = {}) => {
    const user = getUser();
    if (!user?.token) {
      setWalletBalance('Login required');
      setBalanceLoading(false);
      return;
    }

    const cachedWalletBalance = force
      ? undefined
      : readCachedWalletBalance(user.token);

    if (typeof cachedWalletBalance !== 'undefined') {
      setWalletBalance(cachedWalletBalance);
      setBalanceLoading(false);
      return;
    }

    setBalanceLoading(true);
    try {
      const res = await axios.get('/api/wallet/me', {
        headers: { Authorization: `Bearer ${user.token}` },
        timeout: networkTimeout,
      });
      if (res.data?.success && res.data.wallet?.balance != null) {
        const nextWalletBalance = Number(res.data.wallet.balance);
        writeCachedWalletBalance(user.token, nextWalletBalance);
        setWalletBalance(nextWalletBalance);
      } else {
        setWalletBalance('Unavailable');
      }
    } catch {
      setWalletBalance('Error');
    } finally {
      setBalanceLoading(false);
    }
  };

  const fetchBeneficiaries = async ({ force = false } = {}) => {
    const user = getUser();
    if (!user?.token) return;

    const cachedBeneficiaries = force
      ? undefined
      : readCachedBeneficiaries(user.token);

    if (Array.isArray(cachedBeneficiaries)) {
      setBeneficiaries(cachedBeneficiaries);
      setBeneficiariesLoading(false);
      return;
    }

    setBeneficiariesLoading(true);
    try {
      const res = await axios.get('/api/wallet/beneficiaries', {
        headers: { Authorization: `Bearer ${user.token}` },
        timeout: networkTimeout,
      });
      if (res.data?.success) {
        const normalizedBeneficiaries = normalizePhoneBeneficiaries(
          res.data.beneficiaries || []
        );
        const prioritizedBeneficiaries = prioritizeBeneficiariesByUserPhone(
          normalizedBeneficiaries,
          user.phoneNumber || user.phone_number || '',
          user.fullName || ''
        );
        writeCachedBeneficiaries(user.token, prioritizedBeneficiaries);
        setBeneficiaries(prioritizedBeneficiaries);
      }
    } catch (err) {
      console.error('Failed to load beneficiaries:', err);
    } finally {
      setBeneficiariesLoading(false);
    }
  };

  const validatePhone = async (number) => {
    const cleaned = normalizeNigerianPhoneNumber(number);

    if (!cleaned || !isValidNigerianMobileNumber(cleaned)) {
      setPhoneError(
        'Enter a valid Nigerian mobile number. You can use 080..., 803..., or 234803....'
      );
      setPhoneValidationState({
        loading: false,
        verified: false,
        label: '',
      });
      return false;
    }

    const providerCode = String(dataPlan?.provider_code || '').trim();
    if (!providerCode) {
      setPhoneError(
        'Unable to verify this phone number for the selected plan right now.'
      );
      setPhoneValidationState({
        loading: false,
        verified: false,
        label: '',
      });
      return false;
    }

    const requestId = ++phoneValidationRequestRef.current;
    setPhoneError('');
    setPhoneValidationState({
      loading: true,
      verified: false,
      label: '',
    });

    let verification;
    try {
      verification = await validateAidapayRecipient(providerCode, cleaned);
    } catch {
      if (requestId === phoneValidationRequestRef.current) {
        setPhoneError('Unable to verify this phone number right now.');
        setPhoneValidationState({
          loading: false,
          verified: false,
          label: '',
        });
      }
      return false;
    }

    if (requestId !== phoneValidationRequestRef.current) return false;

    if (!verification?.success || verification?.verified === false) {
      setPhoneError(
        verification?.message ||
        'Enter a valid Nigerian mobile number for this plan.'
      );
      setPhoneValidationState({
        loading: false,
        verified: false,
        label: '',
      });
      return false;
    }

    setPhoneError('');
    setPhoneValidationState({
      loading: false,
      verified: true,
      label: '',
    });
    return true;
  };

  const initiatePurchase = async () => {
    const user = getUser();
    if (!user?.token) {
      onRequireAuth?.('/signin');
      return;
    }

    if (isPlanUnavailable) {
      setResult({
        success: false,
        message:
          'This plan is unavailable right now. Please choose another available plan.',
      });
      return;
    }

    if (typeof walletBalance === 'number' && payableAmount > walletBalance) {
      return;
    }

    if (!(await validatePhone(phoneNumber))) return;
    purchaseReferenceRef.current = createPurchaseReference();
    setResult(null);
    setConfirmOpen(true);
  };

  const requestPinAndPay = () => {
    setPinPromptError('');
    setShowPinPrompt(true);
    setConfirmOpen(false);
  };

  const confirmAndPay = async (transactionPin) => {
    if (isPlanUnavailable) {
      setShowPinPrompt(false);
      setResult({
        success: false,
        message:
          'This plan is unavailable right now. Please choose another available plan.',
      });
      return false;
    }

    if (!(await validatePhone(phoneNumber))) {
      setShowPinPrompt(false);
      return false;
    }

    setProcessing(true);
    setResult(null);
    setPinPromptError('');

    const user = getUser();
    if (!user?.token) {
      setShowPinPrompt(false);
      setResult({ success: false, message: 'Please log in' });
      setProcessing(false);
      return false;
    }

    const packageInfo = resolvedPackageInfo;
    if (!packageInfo) {
      setResult({ success: false, message: 'Invalid plan pricing' });
      setProcessing(false);
      return false;
    }

    const amount = Number(packageInfo.amount);
    const selectedPackageName =
      packageInfo.packageName || dataPlan?.package_name || 'Data plan';
    const normalizedPhoneNumber = normalizeNigerianPhoneNumber(phoneNumber);
    const idempotencyKey =
      purchaseReferenceRef.current || createPurchaseReference();
    purchaseReferenceRef.current = idempotencyKey;

    const endpoint = is9mobileProviderCode(dataPlan?.provider_code)
      ? '/api/9mobile/purchase-data'
      : '/api/purchase/purchase-data';

    if (typeof walletBalance === 'number' && amount > walletBalance) {
      setShowPinPrompt(false);
      setConfirmOpen(false);
      setResult({
        success: false,
        message: `Insufficient balance. Need ${formatToNaira(
          amount - walletBalance
        )} more.`,
      });
      setProcessing(false);
      return false;
    }

    try {
      const payload = {
        phone_number: normalizedPhoneNumber,
        recipient_name: recipientName || 'Unknown',
        provider_code: dataPlan.provider_code,
        package_code: dataPlan.package_api_code || dataPlan.package_code,
        amount,
        transactionPin,
        reference: idempotencyKey,
        idempotency_key: idempotencyKey,
        package_name: selectedPackageName,
      };

      const res = await axios.post(endpoint, payload, {
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
          'x-idempotency-key': idempotencyKey,
        },
        timeout: networkTimeout,
      });

      if (res.data.success) {
        const responseStatus = String(res.data.status || '')
        .trim()
        .toLowerCase();
        const isProcessing =
          responseStatus === 'processing' || responseStatus === 'pending';
        const isFinalSuccess = !isProcessing;

        clearPendingAuthRedirect();
        setShowPinPrompt(false);
        setPinPromptError('');
        setResult({
          success: isFinalSuccess,
          processing: isProcessing,
          status: responseStatus || (isProcessing ? 'processing' : 'success'),
          reference: res.data.reference || idempotencyKey,
          transactionId: res.data.transactionId || '',
          message: isProcessing
            ? res.data.message || `${displayPackageName} is processing`
            : `${displayPackageName} delivered to ${normalizedPhoneNumber}`,
          newBalance: res.data.newBalance,
        });

        if (isFinalSuccess) {
          onPurchaseSuccess?.();
          setShowConfetti(true);
        }

        fetchWalletBalance({ force: true });
        fetchBeneficiaries({ force: true });
        fetchRewardPoints();
        dispatchPhoneBeneficiariesUpdated();
      } else {
        const responseMessage = res.data.message || 'Failed';
        if (isIncorrectPinError(responseMessage, 403)) {
          purchaseReferenceRef.current = '';
          setPinPromptError(responseMessage);
          return false;
        }
        setShowPinPrompt(false);
        setResult({
          success: false,
          processing: false,
          status: 'failed',
          reference: idempotencyKey,
          message: responseMessage,
        });
      }
    } catch (err) {
      let msg = getFriendlyPurchaseErrorMessage(err);
      if (err.response?.status === 401) msg = 'Session expired';

      if (isIncorrectPinError(msg, err.response?.status)) {
        purchaseReferenceRef.current = '';
        setPinPromptError(msg);
        return false;
      }

      if (
        err.response?.status === 403 &&
        /set your transaction pin/i.test(String(msg))
      ) {
        purchaseReferenceRef.current = '';
        setShowPinPrompt(false);
        onRequireAuth?.('/setup-pin');
        return false;
      }

      setShowPinPrompt(false);
      setResult({
        success: false,
        processing: false,
        status: 'failed',
        reference: idempotencyKey,
        message: msg,
      });
      return false;
    } finally {
      setProcessing(false);
    }

    return true;
  };

  const displayPrice = Number(resolvedPackageInfo?.amount || 0);
  const estimatedPointsValue = Math.min(
    Number(rewardPoints) || 0,
    displayPrice
  );
  const payableAmount = displayPrice - (usePoints ? estimatedPointsValue : 0);
  const isInsufficientBalance =
    typeof walletBalance === 'number' && payableAmount > walletBalance;

  const isFormValid =
    Boolean(normalizeNigerianPhoneNumber(phoneNumber)) &&
    !phoneError &&
    !phoneValidationState.loading &&
    phoneValidationState.verified &&
    !processing &&
    !balanceLoading &&
    !beneficiariesLoading;

  const handleRetry = () => {
    setShowPinPrompt(false);
    setConfirmOpen(false);
    resetForm();
    fetchWalletBalance({ force: true });
    fetchBeneficiaries({ force: true });
    fetchRewardPoints();
  };

  const handlePinStepBack = () => {
    if (processing) return;
    setPinPromptError('');
    setShowPinPrompt(false);
  };

  const handleWalletRefresh = () => {
    fetchWalletBalance({ force: true });
    fetchRewardPoints();
  };

  return (
    <div>
      {typeof isOpen !== 'boolean' ? (
        <Button color="info" size="lg" className="w-75" onClick={toggle}>
          Buy Data Now
        </Button>
      ) : null}

      <Modal
        isOpen={modal}
        toggle={toggle}
        centered
        size="lg"
        backdrop="static"
        className="service-purchase-modal"
        modalClassName="service-purchase-modal-shell"
        overlayClassName="ra-modal-overlay-flat"
      >
        {processing && <Loading />}

        <ModalHeader toggle={toggle}>
          <div className="purchase-modal-header">
            {providerBranding.logoUrl ? (
              <img
                src={providerBranding.logoUrl}
                alt="Data logo"
                className="purchase-modal-header-logo"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            ) : null}
            <span className="purchase-modal-header-title">
              {showPinPrompt && !result
                ? 'Enter Transaction PIN'
                : result
                  ? result.processing
                    ? 'Purchase Processing'
                    : result.success
                      ? 'Purchase Successful'
                      : 'Purchase Failed'
                  : `Buy ${displayPackageName}`}
            </span>
          </div>
        </ModalHeader>

        <ModalBody
          className="service-purchase-modal-body"
          disableCustomScrollbar
        >
          <style>{`@media (max-width: 575.98px) {
            .service-purchase-response { font-size: 0.875rem; }
          }`}</style>
          <CelebrationConfetti
            active={showConfetti && result?.success && !result?.processing}
            onComplete={() => setShowConfetti(false)}
          />

          {result ? (
            <Alert
              color={
                result.processing
                  ? 'warning'
                  : result.success
                    ? 'success'
                    : 'danger'
              }
              className="service-purchase-response"
            >
              {result.message}
            </Alert>
          ) : showPinPrompt ? (
            <div className="p-3">
              <h5 className="mb-3 text-center fw-bold">
                Enter Transaction PIN
              </h5>
              <TransactionPinFields
                ref={pinFieldsRef}
                onConfirm={confirmAndPay}
                loading={processing}
                subtitle="Enter your 4-digit transaction PIN to complete this data purchase."
                errorMessage={pinPromptError}
                autoFocus={showPinPrompt}
                active={showPinPrompt}
              />
            </div>
          ) : (
            <>
              <WalletBalanceCard
                walletBalance={walletBalance}
                balanceLoading={balanceLoading}
                rewardPoints={rewardPoints}
                onRefresh={handleWalletRefresh}
              />

              <div className="service-purchase-order-card mt-3">
                <div className="service-purchase-summary mt-3">
                  <div className="d-flex align-items-start justify-content-between gap-2">
                    <div>
                      <small className="text-muted d-block">
                        Selected Plan
                        {providerBranding.label
                          ? ` · ${providerBranding.label}`
                          : ''}
                      </small>
                      <strong>{displayPackageName}</strong>
                    </div>
                    {providerBranding.logoUrl ? (
                      <img
                        src={providerBranding.logoUrl}
                        alt={`${providerBranding.label} logo`}
                        className="purchase-modal-header-logo"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : null}
                  </div>

                  {planBadges.length > 0 ? (
                    <div
                      className="d-flex flex-wrap"
                      style={{ columnGap: '0.5rem', rowGap: '0.5rem' }}
                      aria-label="Plan features"
                    >
                      {planBadges.map((badge) => (
                        <span
                          key={badge.label}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '0.2rem 0.55rem',
                            border: `1px solid ${badge.border}`,
                            borderRadius: '999px',
                            backgroundColor: badge.bg,
                            color: badge.text,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                          }}
                        >
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="service-purchase-summary-row">
                    <span>Plan amount</span>
                    <strong>{formatToNaira(displayPrice)}</strong>
                  </div>
                </div>

                <label
                  className={`service-purchase-points-option mt-3${
                    usePoints ? ' is-selected' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={usePoints}
                    onChange={(event) => setUsePoints(event.target.checked)}
                    aria-label="Use Kuku Points"
                  />
                  <span
                    className="service-purchase-points-icon"
                    aria-hidden="true"
                  >
                    {usePoints ? '★' : '☆'}
                  </span>
                  <span className="service-purchase-points-copy">
                    <strong>Use Kuku Points</strong>
                    <small>
                      Available:{' '}
                      {rewardPoints === null
                        ? '—'
                        : `${rewardPoints.toLocaleString('en-NG')} pts`}{' '}
                      (Save {formatToNaira(estimatedPointsValue)})
                    </small>
                  </span>
                  <span
                    className="service-purchase-points-switch"
                    aria-hidden="true"
                  >
                    <span />
                  </span>
                </label>

                <div className="service-purchase-summary mt-3">
                  {usePoints && (
                    <div className="service-purchase-summary-row">
                      <span>Points discount</span>
                      <strong className="service-purchase-summary-discount">
                        −{formatToNaira(estimatedPointsValue)}
                      </strong>
                    </div>
                  )}
                  <div className="service-purchase-summary-row service-purchase-summary-total">
                    <strong>Total Payable</strong>
                    <strong
                      className={
                        isInsufficientBalance
                          ? 'service-purchase-summary-insufficient'
                          : ''
                      }
                    >
                      {formatToNaira(payableAmount)}
                    </strong>
                  </div>
                </div>

                <FormGroup className="service-purchase-form-group mb-0">
                  <NaturalComboBox
                    id="phone-typeahead"
                    label="Phone Number"
                    hideLabel
                    placeholder="080xxxxxxxx"
                    popoverPlacement="top"
                    prefix={
                      <i className="fas fa-phone" aria-hidden="true" />
                    }
                    inputValue={phoneNumber}
                    onInputChange={(text) => {
                      const cleaned = normalizePhoneInputValue(text);
                      setRecipientName('Unknown');
                      updatePhoneNumber(cleaned);
                      if (isValidNigerianMobileNumber(cleaned)) {
                        void validatePhone(cleaned);
                      } else {
                        phoneValidationRequestRef.current += 1;
                        setPhoneError('');
                        setPhoneValidationState({
                          loading: false,
                          verified: false,
                          label: '',
                        });
                      }
                    }}
                    items={beneficiaries}
                    getKey={(item) => item.phoneNumber || item.label}
                    getLabel={(item) => item.phoneNumber || item.label}
                    getDescription={(item) =>
                      item.name ||
                      (item.network ? item.network.toUpperCase() : '')
                    }
                    onSelectionChange={(item) => {
                      const value = normalizePhoneInputValue(
                        item.phoneNumber || item.label || ''
                      );
                      setRecipientName(
                        String(item.name || '').trim() || 'Unknown'
                      );
                      updatePhoneNumber(value);
                      void validatePhone(value);
                    }}
                    maxLength={18}
                    emptyState="No saved beneficiaries match this number"
                    suffix={
                      phoneValidationState.loading ? (
                        <span className="phone-verify-status">
                          <Spinner size="sm" /> Verifying
                        </span>
                      ) : phoneValidationState.verified ? (
                        <span className="phone-verify-status is-verified">
                          <i className="fas fa-check-circle" /> Verified
                        </span>
                      ) : (
                        <Button
                          type="button"
                          className={`phone-verify-suffix${
                            phoneError ? ' is-retry' : ''
                          }`}
                          disabled={
                            processing ||
                            !isValidNigerianMobileNumber(phoneNumber)
                          }
                          onClick={() => void validatePhone(phoneNumber)}
                          aria-label={
                            phoneError
                              ? 'Retry phone verification'
                              : 'Verify phone'
                          }
                        >
                          <i
                            className={`fas ${
                              phoneError ? 'fa-redo' : ''
                            }`}
                            aria-hidden="true"
                          />{' '}
                          {phoneError ? 'Retry' : 'Verify'}
                        </Button>
                      )
                    }
                  />
                  {phoneError ? (
                    <small className="text-danger">{phoneError}</small>
                  ) : null}
                </FormGroup>
              </div>

              {usageNotice && (
                <Alert
                  color={
                    usageNotice.tone === 'warning' ? 'warning' : 'info'
                  }
                  className="mt-3 mb-0"
                >
                  <strong>{usageNotice.label}</strong>
                  <div className="small mt-2">{usageNotice.message}</div>
                </Alert>
              )}

              {walletBalance === null && !balanceLoading && (
                <Alert color="warning" className="mt-3 mb-0">
                  Wallet balance is unavailable. Refresh your balance before
                  continuing.
                </Alert>
              )}
              {isPlanUnavailable && (
                <Alert color="danger" className="mt-3 mb-0">
                  plan unavailable
                </Alert>
              )}
            </>
          )}
        </ModalBody>

        <ModalFooter className="service-purchase-modal-footer justify-content-between flex-wrap gap-2">
          {!result && !showPinPrompt && !isAuthenticated && (
            <div className="modal-login-guard bg-danger text-white">
              <span className="modal-login-guard-message">
                Please login to continue this purchase.
              </span>
              <Button
                color="light"
                size="sm"
                className="modal-login-guard-button"
                onClick={() => onRequireAuth?.('/signin')}
              >
                Login
              </Button>
            </div>
          )}

          {result && (
            <Button
              color="secondary"
              onClick={handleRetry}
              disabled={processing}
            >
              Buy Again
            </Button>
          )}

          {!result && showPinPrompt && (
            <>
              <Button
                color="primary"
                onClick={() => pinFieldsRef.current?.submit()}
                disabled={processing}
              >
                {processing ? 'Verifying...' : 'Continue'}
              </Button>
              <Button
                color="secondary"
                onClick={handlePinStepBack}
                disabled={processing}
              >
                Back
              </Button>
            </>
          )}

          {!result && !showPinPrompt && (
            <Button
              color="primary"
              onClick={initiatePurchase}
              className="data-purchase-confirm-button"
              style={getDisabledStyle(
                !isFormValid ||
                isPlanUnavailable ||
                isInsufficientBalance ||
                typeof walletBalance !== 'number'
              )}
              disabled={
                !isFormValid ||
                isPlanUnavailable ||
                isInsufficientBalance ||
                typeof walletBalance !== 'number'
              }
            >
              Confirm & Pay · {formatToNaira(payableAmount)}
            </Button>
          )}

          {!result && !showPinPrompt && (
            <span className="service-purchase-secured-copy">
              <i className="tim-icons icon-lock-circle mr-1" /> Secured by
              Kuku Pay · Instant automated delivery
            </span>
          )}

          <Button color="secondary" onClick={toggle}>
            {result ? 'Done' : 'Cancel'}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal isOpen={confirmOpen} centered size="sm" fade={false}>
        <ModalHeader>Confirm Purchase</ModalHeader>
        <ModalBody>
          Buy <strong>{displayPackageName}</strong> for{' '}
          <strong>{formatToNaira(payableAmount)}</strong> to{' '}
          <strong>{normalizeNigerianPhoneNumber(phoneNumber)}</strong>?
          {usageNotice && (
            <Alert
              color={usageNotice.tone === 'warning' ? 'warning' : 'info'}
              className="mt-3 mb-0"
            >
              <strong>{usageNotice.label}</strong>
              <div className="small mt-2">{usageNotice.message}</div>
            </Alert>
          )}
          {isInsufficientBalance && (
            <Alert color="danger" className="mt-3 mb-0">
              Insufficient balance. You need{' '}
              {formatToNaira(payableAmount - Number(walletBalance || 0))}{' '}
              more.
            </Alert>
          )}
        </ModalBody>
        <ModalFooter>
          <Button
            color="primary"
            onClick={requestPinAndPay}
            disabled={
              isInsufficientBalance ||
              processing ||
              typeof walletBalance !== 'number'
            }
          >
            {processing ? <Spinner size="sm"> </Spinner> : 'Pay Now'}
          </Button>
          <Button color="secondary" onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

export default DataModal;
