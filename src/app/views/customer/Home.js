import React, { useCallback, useEffect, useState } from 'react';
import classNames from 'classnames';
import { toast } from 'sonner';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

import {
  airtimeProviders,
  buildAuthNavigationTarget,
  getUser,
  setPendingAuthRedirect,
  USER_SESSION_UPDATED_EVENT,
} from '../../../lib/helper';
import TabbedPane from 'components/TabbedPane/TabbedPane';
import Loading from 'components/Loading/Loading';
import DataModal from 'components/DataModal/DataPurchaseModal';
import AirtimeModal from 'components/AirtimeModal/AirtimePurchaseModal';

import MTN from 'NetworkProviders/MTN/MTN';
import GLO from 'NetworkProviders/GLO/GLO';
import AIRTEL from 'NetworkProviders/AIRTEL/AIRTEL';
import NINEMOBILE from 'NetworkProviders/9MOBILE/9MOBILE';

import ElectricitySection from 'components/ElectricitySection/ElectricitySection';
import TvSection from 'components/TvSection/TvSection';
import WebDevelopmentSection from 'components/WebDevelopmentSection/WebDevelopmentSection';
import { useSocket } from '../../contexts/SocketContext';
import {
  readDataPurchaseSelection,
  saveDataPurchaseSelection,
  getDataPlanCode,
} from '../../utils/dataPurchaseJourney';

import "./Home.css";

const NETWORK_PARAM_TO_LABEL = {
  mtn: 'MTN',
  glo: 'GLO',
  airtel: 'AIRTEL',
  '9mobile': 'T2MOBILE',
  t2mobile: 'T2MOBILE',
};

const NETWORK_LABEL_TO_PARAM = {
  MTN: 'mtn',
  GLO: 'glo',
  AIRTEL: 'airtel',
  T2MOBILE: '9mobile',
};

const SUPPORTED_PURCHASE_VIEWS = new Set([
  'data',
  'airtime',
  'tv',
  'utilities',
  'internet',
  'development',
]);

const normalizePurchaseView = (value = '') => {
  const normalizedValue = String(value || '')
    .trim()
    .toLowerCase();

  if (SUPPORTED_PURCHASE_VIEWS.has(normalizedValue)) {
    return normalizedValue;
  }

  return 'data';
};

const getPrimaryPurchaseLabel = (purchaseView = 'data') =>
  normalizePurchaseView(purchaseView) === 'airtime' ? 'Airtime' : 'Data';

const readPurchaseHashParams = (hash = '') => {
  const hashQueryIndex = String(hash).indexOf('?');
  if (!String(hash).startsWith('#purchase') || hashQueryIndex < 0) {
    return new URLSearchParams();
  }

  return new URLSearchParams(String(hash).slice(hashQueryIndex + 1));
};

const writePurchaseHashParams = (params) => {
  const query = params.toString();
  const hash = query ? `#purchase?${query}` : '';
  const url = `${window.location.pathname}${window.location.search}${hash}`;
  window.history.replaceState(window.history.state, '', url);
  return hash;
};

const sanitizeDigits = (value = '') => String(value || '').replace(/\D/g, '');

const formatWalletBalance = (value) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const hasAuthenticatedSession = () => {
  if (typeof window === 'undefined') return false;

  try {
    return ['accessToken', 'access_token', 'authToken', 'token', 'user'].some((key) => {
      const value = window.localStorage.getItem(key);
      return value && !['null', 'undefined', 'false', '{}'].includes(value.trim());
    });
  } catch {
    return false;
  }
};

function Home() {
  const [searchParams] = useSearchParams();
  const [purchaseHash, setPurchaseHash] = useState(() => window.location.hash);
  const navigate = useNavigate();
  const socket = useSocket();
  const [user, setUser] = useState(() => getUser());
  const [walletBalance, setWalletBalance] = useState(null);
  const [rewardPoints, setRewardPoints] = useState(null);
  const initialPurchaseState = React.useMemo(() => {
    const storedSelection = readDataPurchaseSelection();
    const hashParams = readPurchaseHashParams(window.location.hash);
    const readSelectionParam = (key) =>
      hashParams.get(key) || searchParams.get(key) || '';
    const purchaseNetworkParam = String(
      readSelectionParam('purchaseNetwork') || storedSelection.network || ''
    ).toLowerCase();
    const purchaseView = normalizePurchaseView(
      readSelectionParam('purchaseView')
    );

    return {
      purchaseView,
      primaryPurchaseView: getPrimaryPurchaseLabel(purchaseView),
      purchaseNetwork: NETWORK_PARAM_TO_LABEL[purchaseNetworkParam] || '',
      purchaseGroup:
        String(readSelectionParam('purchaseGroup')) ||
        String(storedSelection.duration || ''),
      purchasePlan:
        String(readSelectionParam('purchasePlan')) ||
        String(storedSelection.planCode || ''),
      purchaseModal: String(searchParams.get('purchaseModal') || ''),
      dataPhone: sanitizeDigits(searchParams.get('dataPhone') || ''),
      airtimePhone: sanitizeDigits(searchParams.get('airtimePhone') || ''),
      airtimeAmount: sanitizeDigits(searchParams.get('airtimeAmount') || ''),
    };
  }, []);

  // UI states
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [airtimeOrdata, setAirtimeOrData] = useState(
    initialPurchaseState.primaryPurchaseView
  );
  const [selectedNetwork, setSelectedNetwork] = useState(
    NETWORK_LABEL_TO_PARAM[initialPurchaseState.purchaseNetwork] || 'mtn'
  );
  const [selectedAirtimeNetwork, setSelectedAirtimeNetwork] = useState('MTN');
  const [selectedPlanGroup, setSelectedPlanGroup] = useState(
    initialPurchaseState.purchaseGroup
  );
  const [selectedPlanCode, setSelectedPlanCode] = useState(
    initialPurchaseState.purchasePlan
  );
  const [selectedDataPlan, setSelectedDataPlan] = useState(null);
  const [isDataPurchaseOpen, setIsDataPurchaseOpen] = useState(false);
  const [isAirtimePurchaseOpen, setIsAirtimePurchaseOpen] = useState(false);
  const [airtimeDraft, setAirtimeDraft] = useState({
    phoneNumber: '',
    amount: '',
  });
  const [dataPlans, setDataPlans] = useState({
    mtn: [],
    glo: [],
    airtel: [],
    '9mobile': [],
  });
  const isAuthenticated = hasAuthenticatedSession();
  const firstName = String(user?.fullName || '').trim().split(/\s+/)[0] || 'there';

  const notifySuccess = (message) => toast.success(message);
  const purchaseSearch = searchParams.toString();

  useEffect(() => {
    const syncUser = () => setUser(getUser());
    const syncStoredUser = (event) => {
      if (event.key === 'user') syncUser();
    };

    window.addEventListener(USER_SESSION_UPDATED_EVENT, syncUser);
    window.addEventListener('storage', syncStoredUser);
    return () => {
      window.removeEventListener(USER_SESSION_UPDATED_EVENT, syncUser);
      window.removeEventListener('storage', syncStoredUser);
    };
  }, []);

  useEffect(() => {
    if (!user?.token) {
      setWalletBalance(null);
      setRewardPoints(null);
      return;
    }

    setWalletBalance(null);
    setRewardPoints(null);
    let isCurrent = true;
    const headers = { Authorization: `Bearer ${user.token}` };

    Promise.allSettled([
      axios.get('/api/wallet/me', { headers }),
      axios.get('/api/reward/points', { headers }),
    ]).then(([walletResult, pointsResult]) => {
      if (!isCurrent) return;

      const wallet = walletResult.status === 'fulfilled'
        ? walletResult.value.data?.wallet
        : null;
      const balance = Number(wallet?.balance);
      setWalletBalance(
        walletResult.status === 'fulfilled' &&
          walletResult.value.data?.success &&
          Number.isFinite(balance)
          ? balance
          : null
      );

      const points = Number(
        pointsResult.status === 'fulfilled'
          ? pointsResult.value.data?.data?.points
          : NaN
      );
      setRewardPoints(
        pointsResult.status === 'fulfilled' &&
          pointsResult.value.data?.success &&
          Number.isFinite(points)
          ? points
          : null
      );
    });

    return () => {
      isCurrent = false;
    };
  }, [user?.token]);

  useEffect(() => {
    if (!socket) return undefined;

    const syncWalletBalance = (payload = {}) => {
      const eventUserId = String(
        payload?.userId || payload?.user?._id || payload?.user?.id || ''
      ).trim();
      const currentUserId = String(user?._id || user?.id || '').trim();
      const balance = Number(
        payload?.newBalance ?? payload?.balance ?? payload?.walletBalance
      );
      if (
        eventUserId &&
        currentUserId &&
        eventUserId === currentUserId &&
        Number.isFinite(balance)
      ) {
        setWalletBalance(balance);
      }
    };

    socket.on('wallet:updated', syncWalletBalance);
    socket.on('wallet-balance-update', syncWalletBalance);
    socket.on('new-transaction', syncWalletBalance);
    return () => {
      socket.off('wallet:updated', syncWalletBalance);
      socket.off('wallet-balance-update', syncWalletBalance);
      socket.off('new-transaction', syncWalletBalance);
    };
  }, [socket, user?._id, user?.id]);

  const handleGuestSignup = () => {
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    setPendingAuthRedirect(returnTo);
    navigate(buildAuthNavigationTarget('/signup', returnTo));
  };

  const persistDataSelection = useCallback(
    (selection = {}) => {
      saveDataPurchaseSelection(selection);

      const nextParams = readPurchaseHashParams(purchaseHash);
      nextParams.set('purchaseView', 'data');

      ['purchaseNetwork', 'purchaseGroup', 'purchasePlan'].forEach((key) => {
        const value = selection[
          key === 'purchaseNetwork'
            ? 'network'
            : key === 'purchaseGroup'
            ? 'duration'
            : 'planCode'
        ];
        if (value) {
          nextParams.set(key, value);
        } else {
          nextParams.delete(key);
        }
      });

      setPurchaseHash(writePurchaseHashParams(nextParams));
    },
    [purchaseHash]
  );

  useEffect(() => {
    const hashParams = readPurchaseHashParams(purchaseHash);
    const network = String(
      hashParams.get('purchaseNetwork') || searchParams.get('purchaseNetwork') || ''
    ).trim();
    const duration = String(
      hashParams.get('purchaseGroup') || searchParams.get('purchaseGroup') || ''
    ).trim();
    const planCode = String(
      hashParams.get('purchasePlan') || searchParams.get('purchasePlan') || ''
    ).trim();

    if (!network && !duration && !planCode) return;

    if (network) {
      setSelectedNetwork(
        NETWORK_LABEL_TO_PARAM[NETWORK_PARAM_TO_LABEL[network.toLowerCase()]] ||
          'mtn'
      );
    }
    if (duration) setSelectedPlanGroup(duration);
    if (planCode) setSelectedPlanCode(planCode);
  }, [purchaseHash, purchaseSearch, searchParams]);

  const handleNetworkSelect = useCallback(
    (network) => {
      setSelectedNetwork(network);
      setSelectedPlanGroup('');
      setSelectedPlanCode('');
      persistDataSelection({ network, duration: '', planCode: '' });
    },
    [persistDataSelection]
  );

  const handleDurationSelect = useCallback(
    (duration) => {
      setSelectedPlanGroup(duration);
      setSelectedPlanCode('');
      persistDataSelection({
        network: selectedNetwork,
        duration,
        planCode: '',
      });
    },
    [persistDataSelection, selectedNetwork]
  );

  const handlePlanSelect = useCallback(
    (plan, duration) => {
      const planCode = getDataPlanCode(plan);
      setSelectedPlanGroup(duration);
      setSelectedPlanCode(planCode);
      setSelectedDataPlan(plan);
      setIsDataPurchaseOpen(true);
      persistDataSelection({
        network: selectedNetwork,
        duration,
        planCode,
      });
    },
    [persistDataSelection, selectedNetwork]
  );

  const handlePlanDeselect = useCallback(() => {
    setSelectedPlanCode('');
    setSelectedDataPlan(null);
    setIsDataPurchaseOpen(false);
    persistDataSelection({
      network: selectedNetwork,
      duration: selectedPlanGroup,
      planCode: '',
    });
  }, [persistDataSelection, selectedNetwork, selectedPlanGroup]);

  const closeDataPurchase = useCallback(() => {
    setIsDataPurchaseOpen(false);
  }, []);

  const openAirtimePurchase = useCallback(() => {
    setIsAirtimePurchaseOpen(true);
  }, []);

  const handlePrimaryViewChange = useCallback(
    (view) => {
      const nextView = view === 'Airtime' ? 'airtime' : 'data';
      setAirtimeOrData(view);
      const nextParams = readPurchaseHashParams(purchaseHash);
      nextParams.set('purchaseView', nextView);
      setPurchaseHash(writePurchaseHashParams(nextParams));
    },
    [purchaseHash]
  );

  const closeAirtimePurchase = useCallback(() => {
    setIsAirtimePurchaseOpen(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isCurrent = true;

    axios
      .get('/api/plan/plans', { timeout: 30000, signal: controller.signal })
      .then((response) => {
        if (!isCurrent) return;

        const plansData = response?.data || {};
        const plans = plansData?.plans || plansData?.data?.plans;
        const hasPlanGroups =
          plans &&
          typeof plans === 'object' &&
          Object.values(plans).some(
            (networkPlans) => Array.isArray(networkPlans) && networkPlans.length > 0
          );

        if (plansData.success !== false && hasPlanGroups) {
          setDataPlans(plans);
          setCatalogError('');
        } else {
          setCatalogError('Unable to load data plans. Please try again later.');
        }
      })
      .catch((error) => {
        if (!isCurrent || error?.code === 'ERR_CANCELED') return;

        console.error('[home] Failed to fetch data plans:', error);
        setCatalogError('Unable to load data plans. Please try again later.');
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });

    return () => {
      isCurrent = false;
      controller.abort();
    };
  }, []);

  // Welcome message for new users
  useEffect(() => {
    const newUser = searchParams.get('newUser');
    if (newUser === 'true') {
      setTimeout(() => {
        notifySuccess('Welcome! Your account has been created successfully.');
      }, 1000);

      const newParams = new URLSearchParams(searchParams);
      newParams.delete('newUser');
      setTimeout(() => {
        navigate(
          { search: newParams.toString(), hash: window.location.hash },
          { replace: true }
        );
      }, 5000);
    }
  }, []);

  return (
    <>
      <div className="kuku-home-content">
          {isAuthenticated ? (
            <div className="kuku-mobile-welcome">
              <h2>Hello, {firstName}</h2>
              <div className="kuku-welcome-badges">
                <span className="kuku-wallet-badge">
                  <i className="fas fa-wallet" aria-hidden="true" />
                  <span>Wallet:</span>
                  <strong>
                    {walletBalance === null
                      ? 'Loading…'
                      : formatWalletBalance(walletBalance)}
                  </strong>
                </span>
                <span className="kuku-points-badge" aria-label={`${rewardPoints == null ? 'Unavailable' : rewardPoints.toLocaleString('en-NG')} reward points`}>
                  <i className="fas fa-medal" aria-hidden="true" />
                  <strong>
                    {rewardPoints == null
                      ? '—'
                      : rewardPoints.toLocaleString('en-NG')}
                  </strong>
                  <span>PTS</span>
                </span>
              </div>
            </div>
          ) : null}
          <section className="kuku-home-card kuku-purchase-card" aria-label="Purchase data or airtime">
            {!isAuthenticated ? (
              <button
                type="button"
                className="kuku-guest-promo"
                onClick={handleGuestSignup}
              >
                <span className="kuku-guest-promo-icon">
                  <i className="fas fa-gift" aria-hidden="true" />
                </span>
                <span className="kuku-guest-promo-copy">
                  Sign up to unlock special data discounts &amp; 0% funding fees
                </span>
                <i className="fas fa-chevron-right kuku-guest-promo-arrow" aria-hidden="true" />
              </button>
            ) : null}
            <div className="kuku-purchase-head">
              <div className="kuku-segmented" role="group" aria-label="Choose service">
                <button className={classNames({ active: airtimeOrdata === 'Data' })} onClick={() => handlePrimaryViewChange('Data')}>Data</button>
                <button className={classNames({ active: airtimeOrdata === 'Airtime' })} onClick={() => handlePrimaryViewChange('Airtime')}>Airtime</button>
              </div>
            </div>
            {catalogError ? <div role="alert" className="kuku-airtime-panel">{catalogError}</div> : loading ? (
              <div className="text-center py-4"><Loading /><p className="text-muted mt-3 mb-0">Loading data providers...</p></div>
            ) : (
              <>
                <div className="kuku-network-grid">
                  <div className={classNames('kuku-network-option kuku-network-mtn', { selected: airtimeOrdata === 'Data' ? selectedNetwork === 'mtn' : selectedAirtimeNetwork === 'MTN' })}>
                    <MTN network={airtimeOrdata === 'Data' ? selectedNetwork : selectedAirtimeNetwork.toLowerCase()} handleNetworkChange={() => airtimeOrdata === 'Data' ? handleNetworkSelect('mtn') : setSelectedAirtimeNetwork('MTN')} isLoading={false} />
                    <span className="kuku-network-label">MTN</span>
                    {(airtimeOrdata === 'Data' ? selectedNetwork === 'mtn' : selectedAirtimeNetwork === 'MTN') && <span className="kuku-network-selected-check" aria-label="Selected">✓</span>}
                  </div>
                  <div className={classNames('kuku-network-option kuku-network-glo', { selected: airtimeOrdata === 'Data' ? selectedNetwork === 'glo' : selectedAirtimeNetwork === 'GLO' })}>
                    <GLO network={airtimeOrdata === 'Data' ? selectedNetwork : selectedAirtimeNetwork.toLowerCase()} handleNetworkChange={() => airtimeOrdata === 'Data' ? handleNetworkSelect('glo') : setSelectedAirtimeNetwork('GLO')} isLoading={false} />
                    <span className="kuku-network-label">Glo</span>
                    {(airtimeOrdata === 'Data' ? selectedNetwork === 'glo' : selectedAirtimeNetwork === 'GLO') && <span className="kuku-network-selected-check" aria-label="Selected">✓</span>}
                  </div>
                  <div className={classNames('kuku-network-option kuku-network-airtel', { selected: airtimeOrdata === 'Data' ? selectedNetwork === 'airtel' : selectedAirtimeNetwork === 'AIRTEL' })}>
                    <AIRTEL network={airtimeOrdata === 'Data' ? selectedNetwork : selectedAirtimeNetwork.toLowerCase()} handleNetworkChange={() => airtimeOrdata === 'Data' ? handleNetworkSelect('airtel') : setSelectedAirtimeNetwork('AIRTEL')} isLoading={false} />
                    <span className="kuku-network-label">Airtel</span>
                    {(airtimeOrdata === 'Data' ? selectedNetwork === 'airtel' : selectedAirtimeNetwork === 'AIRTEL') && <span className="kuku-network-selected-check" aria-label="Selected">✓</span>}
                  </div>
                  <div className={classNames('kuku-network-option kuku-network-9mobile', { selected: airtimeOrdata === 'Data' ? selectedNetwork === '9mobile' : selectedAirtimeNetwork === 'T2MOBILE' })}>
                    <NINEMOBILE network={airtimeOrdata === 'Data' ? selectedNetwork : selectedAirtimeNetwork === 'T2MOBILE' ? '9mobile' : selectedAirtimeNetwork.toLowerCase()} handleNetworkChange={() => airtimeOrdata === 'Data' ? handleNetworkSelect('9mobile') : setSelectedAirtimeNetwork('T2MOBILE')} isLoading={false} />
                    <span className="kuku-network-label">9mobile / T2</span>
                    {(airtimeOrdata === 'Data' ? selectedNetwork === '9mobile' : selectedAirtimeNetwork === 'T2MOBILE') && <span className="kuku-network-selected-check" aria-label="Selected">✓</span>}
                  </div>
                </div>
                {airtimeOrdata === 'Data' ? (
                  <>
                    <div className="kuku-plan-catalog">
                      <TabbedPane selectedNetwork={selectedNetwork} dataPlans={dataPlans} airtimeOrdata={airtimeOrdata} selectedTabKey={selectedPlanGroup} selectedPlanCode={selectedPlanCode} onSelectedTabChange={handleDurationSelect} onPlanSelect={handlePlanSelect} onPlanDeselect={handlePlanDeselect} />
                    </div>
                  </>
                ) : (
                  <div className="kuku-airtime-panel">
                    <h3>{airtimeProviders[selectedAirtimeNetwork]?.provider_name} airtime</h3>
                    <p>Choose a provider, then enter the phone number and amount.</p>
                    <button className="kuku-primary-button" onClick={openAirtimePurchase}>Continue with Airtime</button>
                  </div>
                )}
              </>
            )}
          </section>

          {isAuthenticated && <section className="kuku-services-section">
            <h2 className="kuku-section-heading">
              <span className="kuku-desktop-heading">Other Services</span>
              <span className="kuku-mobile-heading">{isAuthenticated ? 'Quick Services' : 'Quick Purchase'}</span>
            </h2>
            <div className="kuku-services-components">
              <TvSection />
              <ElectricitySection />
              <WebDevelopmentSection />
            </div>
          </section>}
          {selectedDataPlan ? <DataModal dataPlan={selectedDataPlan} isOpen={isDataPurchaseOpen} toggleModal={closeDataPurchase} onRequireAuth={(target) => navigate(target)} /> : null}
          <AirtimeModal networkProvider={selectedAirtimeNetwork} isOpen={isAirtimePurchaseOpen} toggleModal={closeAirtimePurchase} draftState={airtimeDraft} onDraftChange={setAirtimeDraft} onRequireAuth={(target) => navigate(target)} />
      </div>
    </>
  );
}

export default Home;
