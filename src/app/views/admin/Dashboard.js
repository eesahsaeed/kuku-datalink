import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import {
  Card,
  CardBody,
  CardTitle,
  Button,
  Alert,
  Spinner,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  FormGroup,
  Label,
  Input,
} from 'components/ui/primitives';
import { Bar, Line } from 'react-chartjs-2';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import TransactionPinPrompt from 'components/TransactionPinPrompt/TransactionPinPrompt';
import RecentTransactionsSection from './components/RecentTransactionsSection';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { useSocket } from 'contexts/SocketContext';
import { getUser, networkTimeout } from '../../../lib/helper';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

const formatNGN = (value = 0) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatProviderBalance = (value) =>
  Number.isFinite(Number(value)) ? formatNGN(value) : 'Unavailable';

const LOW_BALANCE_THRESHOLD = 20000;
const MANUAL_FUND_MINIMUM = 1;
const ATLAS_FREE_TIER_MB = 512;
const ROUGH_USER_STORAGE_KB = 7.5;
const ROUGH_TRANSACTION_STORAGE_KB = 4.5;
const buildDefaultDbStorage = () => ({
  atlasFreeTierMb: ATLAS_FREE_TIER_MB,
  totalRecords: 0,
  estimatedUsageMb: 0,
  schemaCounts: {},
});

const formatDateTime = (value) => {
  if (!value) return 'N/A';
  try {
    return new Date(value).toLocaleString('en-NG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return value;
  }
};

const parseCurrencyInput = (value) => {
  const digitsOnly = String(value || '').replace(/[^\d]/g, '');
  return digitsOnly ? Number(digitsOnly) : 0;
};

const toSafeNumber = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

const toMoneyNumber = (value, fallback = 0) => {
  const numeric = toSafeNumber(value, fallback);
  return Math.round((numeric + Number.EPSILON) * 100) / 100;
};

const normalizeRealtimeStatus = (status) => {
  const normalizedStatus = String(status || '').toLowerCase().trim();
  if (!normalizedStatus) return 'success';
  if (normalizedStatus === 'successful' || normalizedStatus === 'completed') {
    return 'success';
  }
  return normalizedStatus;
};

const normalizeTransactionPricing = (pricing = {}, fallbackAmount = 0) => {
  const sourcePricing = pricing && typeof pricing === 'object' ? pricing : {};
  const sellingPrice =
    sourcePricing.sellingPrice ?? sourcePricing.originalPrice ?? fallbackAmount;
  const originalPrice =
    sourcePricing.originalPrice ?? sourcePricing.sellingPrice ?? fallbackAmount;
  const packageOriginalAmount =
    sourcePricing.package_original_amount ??
    sourcePricing.originalPrice ??
    sourcePricing.sellingPrice ??
    fallbackAmount;

  return {
    ...sourcePricing,
    gain: toMoneyNumber(sourcePricing.gain, 0),
    commission: toMoneyNumber(sourcePricing.commission, 0),
    extra: toMoneyNumber(sourcePricing.extra, 0),
    fee: toMoneyNumber(sourcePricing.fee, 0),
    sellingPrice: toMoneyNumber(sellingPrice, fallbackAmount),
    originalPrice: toMoneyNumber(originalPrice, fallbackAmount),
    package_original_amount: toMoneyNumber(packageOriginalAmount, fallbackAmount),
  };
};

const normalizeRealtimeTransaction = (payload = {}) => {
  const fallbackAmount = toMoneyNumber(
    payload.amount ??
      payload.providerAmountPaid ??
      payload.pricing?.sellingPrice ??
      payload.pricing?.originalPrice,
    0
  );
  const normalizedPricing = normalizeTransactionPricing(
    payload.pricing || {},
    fallbackAmount
  );
  const derivedProfit = toMoneyNumber(
    toMoneyNumber(normalizedPricing.gain, 0) +
      toMoneyNumber(normalizedPricing.commission, 0) +
      toMoneyNumber(normalizedPricing.extra, 0),
    0
  );
  const normalizedProfit = toMoneyNumber(
    Number.isFinite(Number(payload.profit)) ? payload.profit : derivedProfit,
    derivedProfit
  );
  const normalizedAmount = toMoneyNumber(
    payload.amount ?? normalizedPricing.sellingPrice ?? fallbackAmount,
    fallbackAmount
  );

  return {
    ...payload,
    status: normalizeRealtimeStatus(payload.status),
    pricing: normalizedPricing,
    amount: normalizedAmount,
    profit: normalizedProfit,
    timestamp: payload.timestamp || payload.createdAt || new Date().toISOString(),
  };
};

const buildTodayProfitBreakdown = (values = {}) => ({
  gain: toMoneyNumber(values.gain, 0),
  fee: toMoneyNumber(values.fee, 0),
  extra: toMoneyNumber(values.extra, 0),
  commission: toMoneyNumber(values.commission, 0),
  profit: toMoneyNumber(values.profit, 0),
});

const incrementTodayProfitBreakdown = (previous = {}, delta = {}) => {
  const normalizedPrevious = buildTodayProfitBreakdown(previous);
  return buildTodayProfitBreakdown({
    gain: normalizedPrevious.gain + toMoneyNumber(delta.gain, 0),
    fee: normalizedPrevious.fee + toMoneyNumber(delta.fee, 0),
    extra: normalizedPrevious.extra + toMoneyNumber(delta.extra, 0),
    commission:
      normalizedPrevious.commission + toMoneyNumber(delta.commission, 0),
    profit: normalizedPrevious.profit + toMoneyNumber(delta.profit, 0),
  });
};

const makeTodayProfitBreakdownChartData = (breakdown = {}) => {
  const normalized = buildTodayProfitBreakdown(breakdown);
  return {
    labels: ['Gain', 'Fee', 'Extra', 'Commission', 'Profit'],
    datasets: [
      {
        label: "Today's Breakdown (NGN)",
        data: [
          normalized.gain,
          normalized.fee,
          normalized.extra,
          normalized.commission,
          normalized.profit,
        ],
        backgroundColor: [
          'rgba(54, 162, 235, 0.75)',
          'rgba(255, 193, 7, 0.75)',
          'rgba(23, 162, 184, 0.75)',
          'rgba(111, 66, 193, 0.75)',
          'rgba(40, 167, 69, 0.75)',
        ],
        borderColor: [
          'rgba(54, 162, 235, 1)',
          'rgba(255, 193, 7, 1)',
          'rgba(23, 162, 184, 1)',
          'rgba(111, 66, 193, 1)',
          'rgba(40, 167, 69, 1)',
        ],
        borderWidth: 1.6,
        borderRadius: 8,
      },
    ],
  };
};

const formatStorage = (valueInMb = 0) => {
  const numericValue = Number(valueInMb || 0);

  if (numericValue >= 1024) {
    return `${(numericValue / 1024).toFixed(2)} GB`;
  }

  if (numericValue >= 100) {
    return `${numericValue.toFixed(0)} MB`;
  }

  return `${numericValue.toFixed(1)} MB`;
};

const estimateAtlasUsageMb = ({
  dbStorage = null,
  totalUsers = 0,
  totalTransactions = 0,
} = {}) => {
  const serverEstimate = Number(dbStorage?.estimatedUsageMb);
  if (Number.isFinite(serverEstimate) && serverEstimate >= 0) {
    return serverEstimate;
  }

  return (
    (Number(totalUsers || 0) * ROUGH_USER_STORAGE_KB +
      Number(totalTransactions || 0) * ROUGH_TRANSACTION_STORAGE_KB) /
    1024
  );
};

const getAtlasUsageTone = (usagePercent = 0) => {
  if (usagePercent >= 85) {
    return {
      color: 'danger',
      label: 'High pressure',
    };
  }

  if (usagePercent >= 60) {
    return {
      color: 'warning',
      label: 'Watch closely',
    };
  }

  return {
    color: 'success',
    label: 'Comfortable',
  };
};

const isSameLagosDay = (left, right = Date.now()) => {
  if (!left) return false;
  return getLagosDateKey(left) === getLagosDateKey(right);
};

const getLagosDateKey = (value) => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Lagos',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(value));

    const year = parts.find((part) => part.type === 'year')?.value || '0000';
    const month = parts.find((part) => part.type === 'month')?.value || '00';
    const day = parts.find((part) => part.type === 'day')?.value || '00';

    return `${year}-${month}-${day}`;
  } catch {
    return String(value || '').split('T')[0];
  }
};

const makeWalletFundingEventChartData = (chart = {}) => ({
  labels: chart.labels || [],
  datasets: [
    {
      label: 'Gross',
      data: chart.gross || [],
      backgroundColor: 'rgba(23, 162, 184, 0.2)',
      borderColor: 'rgba(23, 162, 184, 1)',
      borderWidth: 2.4,
      pointRadius: 2.2,
      pointHoverRadius: 4,
      tension: 0.36,
      cubicInterpolationMode: 'monotone',
      fill: false,
    },
    {
      label: 'Fee',
      data: chart.fees || [],
      backgroundColor: 'rgba(255, 193, 7, 0.2)',
      borderColor: 'rgba(255, 193, 7, 1)',
      borderWidth: 2.4,
      pointRadius: 2.2,
      pointHoverRadius: 4,
      tension: 0.36,
      cubicInterpolationMode: 'monotone',
      fill: false,
    },
    {
      label: 'Net',
      data: chart.net || [],
      backgroundColor: 'rgba(40, 167, 69, 0.2)',
      borderColor: 'rgba(40, 167, 69, 1)',
      borderWidth: 2.4,
      pointRadius: 2.2,
      pointHoverRadius: 4,
      tension: 0.36,
      cubicInterpolationMode: 'monotone',
      fill: false,
    },
  ],
});

const sumMoneySeries = (values = []) =>
  values.reduce((sum, value) => sum + toMoneyNumber(value, 0), 0);

const sumCountSeries = (values = []) =>
  values.reduce((sum, value) => sum + Number(value || 0), 0);

const buildWalletFundingPeriodSummary = (
  chart = {},
  fallback = {}
) => ({
  gross: toMoneyNumber(
    fallback.gross ?? sumMoneySeries(chart.gross || []),
    0
  ),
  fees: toMoneyNumber(
    fallback.fees ?? sumMoneySeries(chart.fees || []),
    0
  ),
  net: toMoneyNumber(
    fallback.net ?? sumMoneySeries(chart.net || []),
    0
  ),
  count: Number.isFinite(Number(fallback.count))
    ? Number(fallback.count)
    : sumCountSeries(chart.counts || []),
});

const incrementWalletFundingPeriodSummary = (previous = {}, delta = {}) =>
  buildWalletFundingPeriodSummary(
    {
      gross: [
        toMoneyNumber(previous.gross, 0) + toMoneyNumber(delta.gross, 0),
      ],
      fees: [toMoneyNumber(previous.fees, 0) + toMoneyNumber(delta.fees, 0)],
      net: [toMoneyNumber(previous.net, 0) + toMoneyNumber(delta.net, 0)],
      counts: [Number(previous.count || 0) + Number(delta.count || 0)],
    },
    {
      gross: toMoneyNumber(previous.gross, 0) + toMoneyNumber(delta.gross, 0),
      fees: toMoneyNumber(previous.fees, 0) + toMoneyNumber(delta.fees, 0),
      net: toMoneyNumber(previous.net, 0) + toMoneyNumber(delta.net, 0),
      count: Number(previous.count || 0) + Number(delta.count || 0),
    }
  );

const applyWalletFundingEventToChartData = (
  previous = {},
  point = {},
  maxLabels = null
) => {
  const baseChart =
    previous?.datasets?.length >= 3
      ? previous
      : makeWalletFundingEventChartData();
  let labels = [...(baseChart.labels || [])];
  let datasets = (baseChart.datasets || []).map((dataset) => ({
    ...dataset,
    data: [...(dataset.data || [])],
  }));

  let index = labels.indexOf(point.label);
  if (index === -1) {
    labels.push(point.label);
    datasets.forEach((dataset) => dataset.data.push(0));
    index = labels.length - 1;
  }

  datasets[0].data[index] = Number(datasets[0].data[index] || 0) + point.gross;
  datasets[1].data[index] = Number(datasets[1].data[index] || 0) + point.fee;
  datasets[2].data[index] = Number(datasets[2].data[index] || 0) + point.net;

  if (maxLabels && labels.length > maxLabels) {
    const startIndex = labels.length - maxLabels;
    labels = labels.slice(startIndex);
    datasets = datasets.map((dataset) => ({
      ...dataset,
      data: (dataset.data || []).slice(startIndex),
    }));
  }

  return {
    labels,
    datasets,
  };
};

const AdminDashboard = () => {
  const socket = useSocket();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [socketStatus, setSocketStatus] = useState({
    connected: false,
    adminRoomJoined: false,
    state: 'disconnected',
    socketId: '',
    lastEvent: '',
    lastEventAt: '',
    error: '',
  });
  const [socketDetailsOpen, setSocketDetailsOpen] = useState(false);
  const [aidaPayBalance, setAidaPayBalance] = useState(null);
  const [aidaPayBalanceError, setAidaPayBalanceError] = useState('');
  const [paystackBalance, setPaystackBalance] = useState(null);
  const [paystackBalanceError, setPaystackBalanceError] = useState('');
  const [directortechBalance, setDirectortechBalance] = useState(null);
  const [directortechBalanceError, setDirectortechBalanceError] =
    useState('');
  const [lowBalanceWarning, setLowBalanceWarning] = useState(false);
  const [fundWalletModalOpen, setFundWalletModalOpen] = useState(false);
  const [fundWalletAmount, setFundWalletAmount] = useState('');
  const [fundWalletSubmitting, setFundWalletSubmitting] = useState(false);
  const [fundWalletOtpModalOpen, setFundWalletOtpModalOpen] = useState(false);
  const [fundWalletOtp, setFundWalletOtp] = useState('');
  const [fundWalletOtpSubmitting, setFundWalletOtpSubmitting] = useState(false);
  const [fundWalletOtpError, setFundWalletOtpError] = useState('');
  const [fundWalletTransferCode, setFundWalletTransferCode] = useState('');
  const [fundWalletTransferReference, setFundWalletTransferReference] =
    useState('');

  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProfit: 0,
    todayProfit: 0,
    totalGain: 0,
    totalCommission: 0,
    totalTransactions: 0,
    totalTransactionsAll: 0,
    dbStorage: buildDefaultDbStorage(),
  });

  const [weeklyProfitData, setWeeklyProfitData] = useState({
    labels: [],
    datasets: [],
  });
  const [todayProfitData, setTodayProfitData] = useState({
    labels: [],
    datasets: [],
  });
  const [todayProfitBreakdown, setTodayProfitBreakdown] = useState(
    buildTodayProfitBreakdown()
  );
  const [recentWebhookLogs, setRecentWebhookLogs] = useState([]);
  const [weeklyProfitSummary, setWeeklyProfitSummary] = useState({
    totalInPeriod: 0,
    totalGainInPeriod: 0,
    totalFeeInPeriod: 0,
    totalExtraInPeriod: 0,
    totalCommissionInPeriod: 0,
  });
  const [profitPeriodTab, setProfitPeriodTab] = useState('today');
  const [walletFundingPeriodTab, setWalletFundingPeriodTab] = useState('today');

  const [walletFundingEventTotals, setWalletFundingEventTotals] = useState({
    totalGross: 0,
    totalFees: 0,
    totalNet: 0,
    totalCount: 0,
    todayGross: 0,
    todayFees: 0,
    todayNet: 0,
    todayCount: 0,
  });
  const [walletFundingEventChartData, setWalletFundingEventChartData] = useState({
    labels: [],
    datasets: [],
  });
  const [walletFundingTodayChartData, setWalletFundingTodayChartData] = useState({
    labels: [],
    datasets: [],
  });
  const [walletFundingTodaySummary, setWalletFundingTodaySummary] = useState(
    buildWalletFundingPeriodSummary()
  );
  const [walletFundingWeeklySummary, setWalletFundingWeeklySummary] = useState(
    buildWalletFundingPeriodSummary()
  );
  const balanceRefreshTimeoutRef = useRef(null);
  const normalizedFundWalletAmount = parseCurrencyInput(fundWalletAmount);
  const formattedFundWalletAmount = normalizedFundWalletAmount
    ? new Intl.NumberFormat('en-NG').format(normalizedFundWalletAmount)
    : '';

  const resetFundWalletOtpState = () => {
    setFundWalletOtpModalOpen(false);
    setFundWalletOtp('');
    setFundWalletOtpSubmitting(false);
    setFundWalletOtpError('');
    setFundWalletTransferCode('');
    setFundWalletTransferReference('');
  };

  useEffect(() => {
    setProfitPeriodTab('today');
    setWalletFundingPeriodTab('today');
  }, []);

  useEffect(() => {
    setTodayProfitData(makeTodayProfitBreakdownChartData(todayProfitBreakdown));
  }, [todayProfitBreakdown]);

  const refreshAidapayBalance = async ({ silent = true } = {}) => {
    try {
      const currentUser = await Promise.resolve(getUser());
      const token = currentUser?.token;
      if (!token) return;

      const response = await axios.get('/api/admin/wallet/balance', {
        headers: { Authorization: `Bearer ${token}` },
        timeout: networkTimeout,
      });

      const nextPaystackBalance = Number.isFinite(
        Number(response?.data?.paystackBalance)
      )
        ? toMoneyNumber(response.data.paystackBalance, 0)
        : null;
      setPaystackBalance(nextPaystackBalance);
      setPaystackBalanceError(response?.data?.paystackBalanceMessage || '');

      if (!response?.data?.success) {
        if (!silent) {
          const message =
            response?.data?.message || 'Unable to load Aidapay wallet balance';
          setAidaPayBalanceError(message);
        }
        return;
      }

      const nextBalance = toMoneyNumber(response.data.balance, 0);
      setAidaPayBalance(nextBalance);
      setLowBalanceWarning(nextBalance < LOW_BALANCE_THRESHOLD);
      setAidaPayBalanceError('');
    } catch (error) {
      console.error(
        '[Admin Dashboard] Failed to refresh Aidapay wallet balance:',
        error
      );

      if (!silent) {
        setAidaPayBalanceError(
          error.response?.data?.message ||
          error.message ||
            'Unable to load Aidapay wallet balance'
        );
      }
      setPaystackBalanceError((prev) =>
        prev || error.response?.data?.message || error.message || ''
      );
    }
  };

  const scheduleAidapayBalanceRefresh = (delayMs = 1200) => {
    if (balanceRefreshTimeoutRef.current) {
      window.clearTimeout(balanceRefreshTimeoutRef.current);
    }

    balanceRefreshTimeoutRef.current = window.setTimeout(() => {
      refreshAidapayBalance({ silent: true });
    }, delayMs);
  };

  const applyRealtimeWalletFundingEventToCharts = (
    payload,
    includeToday = true
  ) => {
    const label = getLagosDateKey(payload.timestamp || Date.now());
    const gross = toMoneyNumber(payload.grossAmount, 0);
    const fee = toMoneyNumber(payload.feeAmount, 0);
    const net = toMoneyNumber(payload.netAmount, 0);
    const point = { label, gross, fee, net };

    setWalletFundingEventChartData((prev) =>
      applyWalletFundingEventToChartData(prev, point, 7)
    );
    setWalletFundingWeeklySummary((prev) =>
      incrementWalletFundingPeriodSummary(prev, {
        gross,
        fees: fee,
        net,
        count: 1,
      })
    );

    if (includeToday) {
      setWalletFundingTodayChartData((prev) =>
        applyWalletFundingEventToChartData(prev, point, 1)
      );
      setWalletFundingTodaySummary((prev) =>
        incrementWalletFundingPeriodSummary(prev, {
          gross,
          fees: fee,
          net,
          count: 1,
        })
      );
    }
  };

  const loadDashboard = async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    setError(null);
    setAidaPayBalanceError('');
    setPaystackBalanceError('');
    setDirectortechBalanceError('');

    try {
      const currentUser = await getUser();
      const token = currentUser?.token;
      const headers = { Authorization: `Bearer ${token}` };

      const requestConfig = { headers, timeout: networkTimeout };
      const results = await Promise.allSettled([
        axios.get('/api/admin/stats', requestConfig),
        axios.get('/api/admin/wallet/balance', requestConfig),
        axios.get('/api/admin/profit/daily?days=7', requestConfig),
        axios.get('/api/admin/profit/daily?days=1', requestConfig),
        axios.get(
          '/api/admin/wallet-funding-events/overview?days=1',
          requestConfig
        ),
        axios.get(
          '/api/admin/wallet-funding-events/overview?days=7',
          requestConfig
        ),
        axios.get('/api/admin/wallet-funding-events/recent?limit=8', requestConfig),
      ]);

      const getRes = (index) =>
        results[index].status === 'fulfilled' ? results[index].value : null;

      const statsRes = getRes(0);
      const balanceRes = getRes(1);
      const weeklyProfitRes = getRes(2);
      const todayProfitRes = getRes(3);
      const walletFundingTodayOverviewRes = getRes(4);
      const walletFundingOverviewRes = getRes(5);
      const walletFundingRecentRes = getRes(6);

      if (statsRes?.data?.success) {
        const data = statsRes.data.data || {};
        setStats({
          totalUsers: Number(data.totalUsers) || 0,
          totalProfit: Number(data.totalProfit) || 0,
          todayProfit: Number(data.todayProfit) || 0,
          totalTransactions: Number(data.totalTransactions) || 0,
          totalTransactionsAll:
            Number(data.totalTransactionsAll ?? data.totalTransactions) || 0,
          totalGain: toMoneyNumber(data.breakdown?.totalGain ?? data.totalGain, 0),
          totalCommission: toMoneyNumber(
            data.breakdown?.totalCommission ?? data.totalCommission,
            0
          ),
          dbStorage: data.dbStorage || buildDefaultDbStorage(),
        });
      }

      if (walletFundingRecentRes?.data) {
        setRecentWebhookLogs(Array.isArray(walletFundingRecentRes.data.data)
          ? walletFundingRecentRes.data.data
          : []);
      }

      if (balanceRes?.data) {
        const nextPaystackBalance = Number.isFinite(
          Number(balanceRes.data.paystackBalance)
        )
          ? toMoneyNumber(balanceRes.data.paystackBalance, 0)
          : null;
        setPaystackBalance(nextPaystackBalance);
        setPaystackBalanceError(balanceRes.data.paystackBalanceMessage || '');
      } else if (results[1].status === 'rejected') {
        setPaystackBalance((prevBalance) =>
          Number.isFinite(Number(prevBalance))
            ? toMoneyNumber(prevBalance, 0)
            : null
        );
        setPaystackBalanceError(
          results[1].reason?.response?.data?.message ||
          results[1].reason?.message ||
            'Unable to load Paystack balance'
        );
      }

      if (balanceRes?.data) {
        const nextDirectortechBalance = Number.isFinite(
          Number(balanceRes.data.directortechBalance)
        )
          ? toMoneyNumber(balanceRes.data.directortechBalance, 0)
          : null;
        setDirectortechBalance(nextDirectortechBalance);
        setDirectortechBalanceError(
          balanceRes.data.directortechBalanceMessage || ''
        );
      } else if (results[1].status === 'rejected') {
        setDirectortechBalance((prevBalance) =>
          Number.isFinite(Number(prevBalance))
            ? toMoneyNumber(prevBalance, 0)
            : null
        );
        setDirectortechBalanceError(
          results[1].reason?.response?.data?.message ||
            results[1].reason?.message ||
            'Unable to load Directortech balance'
        );
      }

      if (balanceRes?.data?.success) {
        const bal = Number(balanceRes.data.balance ?? 0);
        setAidaPayBalance(bal);
        setLowBalanceWarning(bal < LOW_BALANCE_THRESHOLD);
        setAidaPayBalanceError('');
      } else {
        const balanceFailureMessage =
          results[1].status === 'rejected'
            ? results[1].reason?.response?.data?.message ||
              results[1].reason?.message ||
              'Unable to load Aidapay wallet balance'
            : balanceRes?.data?.message ||
              'Unable to load Aidapay wallet balance';

        setAidaPayBalance((prevBalance) => {
          const preservedBalance = Number.isFinite(Number(prevBalance))
            ? toMoneyNumber(prevBalance, 0)
            : null;
          setLowBalanceWarning(
            Number.isFinite(Number(preservedBalance))
              ? Number(preservedBalance) < LOW_BALANCE_THRESHOLD
              : false
          );
          return preservedBalance;
        });
        setAidaPayBalanceError(balanceFailureMessage);
      }

      if (weeklyProfitRes?.data?.success) {
        const {
          labels = [],
          profits = [],
          totalInPeriod = 0,
          totalGainInPeriod = 0,
          totalFeeInPeriod = 0,
          totalExtraInPeriod = 0,
          totalCommissionInPeriod = 0,
        } = weeklyProfitRes.data.data || {};
        setWeeklyProfitData({
          labels,
          datasets: [
            {
              label: 'Daily Profit (NGN)',
              data: profits,
              backgroundColor: 'rgba(54, 162, 235, 0.7)',
              borderColor: 'rgba(54, 162, 235, 1)',
              borderWidth: 2,
              borderRadius: 6,
            },
          ],
        });
        setWeeklyProfitSummary({
          totalInPeriod: toMoneyNumber(totalInPeriod, 0),
          totalGainInPeriod: toMoneyNumber(totalGainInPeriod, 0),
          totalFeeInPeriod: toMoneyNumber(totalFeeInPeriod, 0),
          totalExtraInPeriod: toMoneyNumber(totalExtraInPeriod, 0),
          totalCommissionInPeriod: toMoneyNumber(totalCommissionInPeriod, 0),
        });
      }

      if (todayProfitRes?.data?.success) {
        const {
          profits = [0],
          gains = [0],
          fees = [0],
          extras = [],
          commissions = [],
        } =
          todayProfitRes.data.data || {};
        const normalizedProfit = toMoneyNumber(profits?.[0], 0);
        const normalizedGain = toMoneyNumber(gains?.[0], 0);
        const normalizedFee = toMoneyNumber(fees?.[0], 0);
        const normalizedCommission = toMoneyNumber(commissions?.[0], 0);
        const normalizedExtra = toMoneyNumber(
          extras?.[0],
          0
        );
        setTodayProfitBreakdown({
          gain: normalizedGain,
          fee: normalizedFee,
          extra: normalizedExtra,
          commission: normalizedCommission,
          profit: normalizedProfit,
        });
        setStats((prev) => ({
          ...prev,
          todayProfit: normalizedProfit,
        }));
      }

      if (walletFundingOverviewRes?.data?.success) {
        const data = walletFundingOverviewRes.data.data || {};
        setWalletFundingEventTotals(data.totals || {});
        setWalletFundingEventChartData(
          makeWalletFundingEventChartData(data.chart || {})
        );
        setWalletFundingWeeklySummary(
          buildWalletFundingPeriodSummary(data.chart || {})
        );
      } else if (walletFundingTodayOverviewRes?.data?.success) {
        const data = walletFundingTodayOverviewRes.data.data || {};
        setWalletFundingEventTotals(data.totals || {});
      }

      if (walletFundingTodayOverviewRes?.data?.success) {
        const data = walletFundingTodayOverviewRes.data.data || {};
        setWalletFundingTodayChartData(
          makeWalletFundingEventChartData(data.chart || {})
        );
        setWalletFundingTodaySummary(
          buildWalletFundingPeriodSummary(data.chart || {}, {
            gross: data.totals?.todayGross,
            fees: data.totals?.todayFees,
            net: data.totals?.todayNet,
            count: data.totals?.todayCount,
          })
        );
      }

      const anyFailed = results.some((r) => r.status === 'rejected');
      if (anyFailed) {
        toast.warning(
          'Some admin dashboard data failed to load, showing partial results'
        );
      } else if (isRefresh) {
        toast.success('Dashboard refreshed successfully');
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Critical failure';
      console.error('[ADMIN DASHBOARD ERROR]', err);
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const submitManualFundTransfer = async ({
    otp = '',
    transferCode = '',
  } = {}) => {
    const currentUser = getUser();
    const token = currentUser?.token;
    const amount = normalizedFundWalletAmount;
    const nextTransferCode = String(transferCode || fundWalletTransferCode || '')
      .trim();
    const nextOtp = String(otp || fundWalletOtp || '').trim();

    if (!nextTransferCode && amount < MANUAL_FUND_MINIMUM) {
      toast.error('Enter an amount greater than NGN 0');
      return;
    }

    if (nextTransferCode && nextOtp.length !== 6) {
      setFundWalletOtpError('Enter the 6-digit OTP sent by Paystack.');
      return;
    }

    if (nextTransferCode) {
      setFundWalletOtpSubmitting(true);
    } else {
      setFundWalletSubmitting(true);
    }

    try {
      const response = await axios.post(
        '/api/admin/wallet/fund-manual',
        {
          amount,
          balanceObserved: paystackBalance,
          transferCode: nextTransferCode,
          otp: nextOtp,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: networkTimeout,
        }
      );

      const responseData = response.data || {};
      const transferData = responseData.data || {};

      if (transferData.requiresOtp) {
        setFundWalletTransferCode(transferData.transferCode || '');
        setFundWalletTransferReference(transferData.reference || '');
        setFundWalletOtp('');
        setFundWalletOtpError('');
        setFundWalletOtpModalOpen(true);
        setFundWalletModalOpen(false);
        toast.info(
          transferData.message ||
            'Paystack OTP required. Enter the code sent by Paystack to continue.'
        );
        return;
      }

      if (nextTransferCode) {
        resetFundWalletOtpState();
        setFundWalletAmount('');
      } else {
        setFundWalletAmount('');
        setFundWalletModalOpen(false);
      }

      toast.success(
        responseData?.message || 'Transfer initiated successfully'
      );
      await loadDashboard(true);
    } catch (error) {
      const responseMessage =
        error.response?.data?.message ||
        'Failed to initiate manual wallet funding transfer';

      if (nextTransferCode) {
        setFundWalletOtpError(responseMessage);
      } else {
        toast.error(responseMessage);
      }
    } finally {
      if (nextTransferCode) {
        setFundWalletOtpSubmitting(false);
      } else {
        setFundWalletSubmitting(false);
      }
    }
  };

  useEffect(() => {
    const user = getUser();
    if (!socket || !user?.token) {
      setSocketStatus((prev) => ({
        ...prev,
        connected: false,
        adminRoomJoined: false,
        state: 'missing-token',
        socketId: '',
        error: 'No authenticated socket connection available',
      }));
      return undefined;
    }

    setSocketStatus((prev) => ({
      ...prev,
      connected: socket.connected,
      adminRoomJoined: false,
      state: socket.connected ? 'connected' : 'connecting',
      socketId: socket.id || '',
      error: '',
    }));

    const handleSocketConnect = () => {
      console.log('[Admin Dashboard] Socket connected:', socket.id);
      setSocketStatus((prev) => ({
        ...prev,
        connected: true,
        adminRoomJoined: false,
        state: 'connected',
        socketId: socket.id || '',
        error: '',
      }));
      socket.emit('join-admin-room', 'admin-dashboard');
    };

    const handleSocketDisconnect = (reason) => {
      console.log('[Admin Dashboard] Socket disconnected:', reason);
      setSocketStatus((prev) => ({
        ...prev,
        connected: false,
        adminRoomJoined: false,
        state: 'disconnected',
        socketId: '',
        error: reason || '',
      }));
    };

    const handleSocketConnectError = (connectError) => {
      console.error('[Admin Dashboard] Socket connection error:', connectError);
      setSocketStatus((prev) => ({
        ...prev,
        connected: false,
        adminRoomJoined: false,
        state: 'connect-error',
        error: connectError?.message || 'Socket connection error',
      }));
    };

    const handleSocketAuthError = (payload) => {
      console.error('[Admin Dashboard] Socket auth error:', payload);
      setSocketStatus((prev) => ({
        ...prev,
        connected: false,
        adminRoomJoined: false,
        state: 'auth-error',
        error: payload?.message || 'Socket authentication failed',
      }));
      toast.error(payload?.message || 'Socket authentication failed');
    };

    const handleAdminRoomJoined = (payload) => {
      console.log('[Admin Dashboard] Joined admin room:', payload);
      setSocketStatus((prev) => ({
        ...prev,
        connected: true,
        adminRoomJoined: true,
        state: 'admin-room-joined',
        socketId: socket.id || '',
        error: '',
      }));
      toast.success('Admin realtime channel connected');
    };

    const handleAdminRoomJoinError = (payload) => {
      console.error('[Admin Dashboard] Admin room join error:', payload);
      setSocketStatus((prev) => ({
        ...prev,
        adminRoomJoined: false,
        state: 'admin-room-error',
        error: payload?.message || 'Could not join admin room',
      }));
      toast.error(payload?.message || 'Could not join admin room');
    };

    const handleNewTransaction = (tx) => {
      const normalizedTx = normalizeRealtimeTransaction(tx);
      console.log(
        '[Admin Dashboard] New transaction received via socket:',
        normalizedTx
      );
      setSocketStatus((prev) => ({
        ...prev,
        lastEvent: 'new-transaction',
        lastEventAt: new Date().toISOString(),
      }));
      if (normalizedTx.status !== 'success') {
        return;
      }

      const txProfit = toMoneyNumber(normalizedTx.profit, 0);
      const txAmount = toMoneyNumber(normalizedTx.amount, 0);
      const transactionTimestamp = normalizedTx.timestamp || Date.now();
      const isToday = isSameLagosDay(transactionTimestamp);

      setStats((prev) => ({
        ...prev,
        totalProfit: toMoneyNumber((prev.totalProfit || 0) + txProfit, 0),
        todayProfit: isToday
          ? toMoneyNumber((prev.todayProfit || 0) + txProfit, 0)
          : toMoneyNumber(prev.todayProfit || 0, 0),
        totalTransactions: (prev.totalTransactions || 0) + 1,
        totalTransactionsAll: (prev.totalTransactionsAll || 0) + 1,
      }));

      if (isToday) {
        setTodayProfitBreakdown((prev) =>
          incrementTodayProfitBreakdown(prev, {
            gain: normalizedTx.pricing?.gain,
            fee: normalizedTx.pricing?.fee,
            extra: normalizedTx.pricing?.extra,
            commission: normalizedTx.pricing?.commission,
            profit: txProfit,
          })
        );
      }

      scheduleAidapayBalanceRefresh(1000);

      toast.success(
        `New ${
          normalizedTx.type?.toUpperCase() || 'transaction'
        }: ${formatNGN(txAmount)}`
      );
    };

    const handleWalletBalanceUpdate = ({
      amount,
      direction,
      newBalance,
      source,
    } = {}) => {
      setSocketStatus((prev) => ({
        ...prev,
        lastEvent: 'wallet-balance-update',
        lastEventAt: new Date().toISOString(),
      }));

      // Only provider-wallet events should mutate the Aidapay tracker balance.
      // Ignore user wallet-funding and any unrelated balance sources.
      const normalizedSource = String(source || '')
        .toLowerCase()
        .trim();
      const isAidapayWalletEvent =
        normalizedSource === 'aidapay-wallet' ||
        normalizedSource === 'aidapay' ||
        normalizedSource === 'aidapay_wallet' ||
        (!normalizedSource && direction === 'debit');

      if (!isAidapayWalletEvent) {
        return;
      }

      const deltaAmount = toMoneyNumber(amount, 0);
      setAidaPayBalance((prevBalance) => {
        if (Number.isFinite(Number(newBalance))) {
          const resolvedBalance = toMoneyNumber(newBalance, 0);
          setLowBalanceWarning(resolvedBalance < LOW_BALANCE_THRESHOLD);
          setAidaPayBalanceError('');
          return resolvedBalance;
        }

        if (!Number.isFinite(Number(prevBalance))) {
          return prevBalance;
        }
        const normalizedDirection =
          direction === 'credit' || direction === 'debit'
            ? direction
            : source
            ? null
            : 'debit';
        if (!normalizedDirection) {
          return prevBalance;
        }

        const current = toMoneyNumber(prevBalance, 0);
        const nextBalance =
          normalizedDirection === 'credit'
            ? current + deltaAmount
            : current - deltaAmount;
        const normalizedNextBalance = toMoneyNumber(nextBalance, 0);
        const isLow = normalizedNextBalance < LOW_BALANCE_THRESHOLD;
        setLowBalanceWarning(isLow);
        return normalizedNextBalance;
      });

      scheduleAidapayBalanceRefresh(1200);
    };

    const handleWalletFundingEventReceived = (payload) => {
      console.log(
        '[Admin Dashboard] Wallet funding event received via socket:',
        payload
      );
      setSocketStatus((prev) => ({
        ...prev,
        lastEvent: 'wallet-funding-event-received',
        lastEventAt: new Date().toISOString(),
      }));
      const grossAmount = toMoneyNumber(payload.grossAmount, 0);
      const feeAmount = toMoneyNumber(payload.feeAmount, 0);
      const netAmount = toMoneyNumber(payload.netAmount, 0);
      setRecentWebhookLogs((previous) => [
        {
          ...payload,
          id: payload.id || payload.reference || payload.transactionId || `${Date.now()}`,
          grossAmount,
          feeAmount,
          netAmount,
          processedAt: payload.processedAt || payload.timestamp || new Date().toISOString(),
        },
        ...previous,
      ].slice(0, 8));
      const isTodayFundingEvent = isSameLagosDay(payload.timestamp || Date.now());
      const shouldCountTransaction = Boolean(payload.transactionId);

      setStats((prev) => ({
        ...prev,
        totalTransactions: shouldCountTransaction
          ? Number(prev.totalTransactions || 0) + 1
          : Number(prev.totalTransactions || 0),
        totalTransactionsAll: shouldCountTransaction
          ? Number(prev.totalTransactionsAll || 0) + 1
          : Number(prev.totalTransactionsAll || 0),
      }));

      setWalletFundingEventTotals((prev) => ({
        ...prev,
        totalGross: toMoneyNumber((prev.totalGross || 0) + grossAmount, 0),
        totalFees: toMoneyNumber((prev.totalFees || 0) + feeAmount, 0),
        totalNet: toMoneyNumber((prev.totalNet || 0) + netAmount, 0),
        totalCount: Number(prev.totalCount || 0) + 1,
        todayGross: isTodayFundingEvent
          ? toMoneyNumber((prev.todayGross || 0) + grossAmount, 0)
          : toMoneyNumber(prev.todayGross || 0, 0),
        todayFees: isTodayFundingEvent
          ? toMoneyNumber((prev.todayFees || 0) + feeAmount, 0)
          : toMoneyNumber(prev.todayFees || 0, 0),
        todayNet: isTodayFundingEvent
          ? toMoneyNumber((prev.todayNet || 0) + netAmount, 0)
          : toMoneyNumber(prev.todayNet || 0, 0),
        todayCount: isTodayFundingEvent
          ? Number(prev.todayCount || 0) + 1
          : Number(prev.todayCount || 0),
      }));

      applyRealtimeWalletFundingEventToCharts(
        payload,
        isTodayFundingEvent
      );

      toast.success(
        `Wallet funding event received: ${formatNGN(
          payload.grossAmount
        )} credited for ${payload.customerEmail || 'user'}`
      );
    };

    socket.on('connect', handleSocketConnect);
    socket.on('disconnect', handleSocketDisconnect);
    socket.on('connect_error', handleSocketConnectError);
    socket.on('auth_error', handleSocketAuthError);
    socket.on('room-joined', handleAdminRoomJoined);
    socket.on('room-join-error', handleAdminRoomJoinError);
    socket.on('new-transaction', handleNewTransaction);
    socket.on('wallet-balance-update', handleWalletBalanceUpdate);
    socket.on('wallet-funding-event-received', handleWalletFundingEventReceived);

    if (socket.connected) {
      handleSocketConnect();
    }

    return () => {
      if (balanceRefreshTimeoutRef.current) {
        window.clearTimeout(balanceRefreshTimeoutRef.current);
      }
      socket.off('connect', handleSocketConnect);
      socket.off('disconnect', handleSocketDisconnect);
      socket.off('connect_error', handleSocketConnectError);
      socket.off('auth_error', handleSocketAuthError);
      socket.off('room-joined', handleAdminRoomJoined);
      socket.off('room-join-error', handleAdminRoomJoinError);
      socket.off('new-transaction', handleNewTransaction);
      socket.off('wallet-balance-update', handleWalletBalanceUpdate);
      socket.off('wallet-funding-event-received', handleWalletFundingEventReceived);
    };
  }, [socket]);

  useEffect(() => {
    loadDashboard(false);
    const interval = setInterval(() => loadDashboard(true), 240000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div
        className="d-flex flex-column justify-content-center align-items-center"
        style={{ minHeight: '80vh' }}
      >
        <Spinner color="primary" style={{ width: '4rem', height: '4rem' }} />
        <h4 className="mt-4">Loading Admin Dashboard...</h4>
      </div>
    );
  }

  const estimatedAtlasUsageMb = estimateAtlasUsageMb(stats);
  const atlasFreeTierMb =
    Number(stats.dbStorage?.atlasFreeTierMb) || ATLAS_FREE_TIER_MB;
  const estimatedAtlasUsagePercent = Math.min(
    (estimatedAtlasUsageMb / atlasFreeTierMb) * 100,
    999
  );
  const atlasUsageTone = getAtlasUsageTone(estimatedAtlasUsagePercent);
  const schemaUsageRows = Object.values(stats.dbStorage?.schemaCounts || {}).sort(
    (left, right) => Number(right?.count || 0) - Number(left?.count || 0)
  );

  return (
    <div className="content admin-dashboard-page">
      <header className="admin-command-bar">
        <div className="admin-command-heading">
          <div>
            <span className="admin-command-eyebrow">Kuku Data • Admin</span>
            <h1>Admin Operations</h1>
          </div>
          <div className="admin-socket-wrap">
            <button
              type="button"
              className={'admin-socket-pill ' + (socketStatus.adminRoomJoined ? 'is-live' : socketStatus.connected ? 'is-connected' : 'is-offline')}
              aria-expanded={socketDetailsOpen}
              aria-haspopup="dialog"
              onClick={() => setSocketDetailsOpen((open) => !open)}
            >
              <span className="admin-socket-dot" />
              {socketStatus.adminRoomJoined
                ? 'Live'
                : socketStatus.connected
                  ? 'Connected'
                  : socketStatus.state === 'connecting'
                    ? 'Connecting'
                    : 'Offline'}
              <span className="admin-socket-chevron">{socketDetailsOpen ? '⌃' : '⌄'}</span>
            </button>
            {socketDetailsOpen ? (
              <div className="admin-socket-popover" role="dialog" aria-label="Realtime connection details">
                <div className="admin-popover-title">Realtime connection</div>
                <div><span>Socket ID</span><strong className="text-break">{socketStatus.socketId || 'Not connected'}</strong></div>
                <div><span>Last event</span><strong className="text-break">{socketStatus.lastEvent || 'Waiting for first event'}</strong></div>
                <div><span>Updated</span><strong>{socketStatus.lastEventAt ? formatDateTime(socketStatus.lastEventAt) : '—'}</strong></div>
                {socketStatus.error ? <p className="admin-socket-error">{socketStatus.error}</p> : null}
                <Button
                  color="primary"
                  size="sm"
                  onClick={() => {
                    const started = Boolean(getUser()?.token && socket);
                    if (started && !socket.connected) socket.connect();
                    if (started && socket.connected) {
                      socket.emit('join-admin-room', 'admin-dashboard');
                    }
                    setSocketStatus((prev) => ({
                      ...prev,
                      state: started ? 'connecting' : 'missing-token',
                      error: started ? '' : 'No auth token available for socket connection',
                    }));
                  }}
                >
                  Reconnect
                </Button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="admin-command-actions">
          <Button color="primary" onClick={() => setFundWalletModalOpen(true)}>
            Fund Wallet
          </Button>
          <Button color="secondary" outline onClick={() => loadDashboard(true)}>
            Refresh
          </Button>
          <Button
            color="secondary"
            outline
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('admin:notification-sound-test'));
              }
              toast.success('Notification sound test triggered');
            }}
          >
            Sound Test
          </Button>
        </div>
      </header>

      {Number.isFinite(Number(aidaPayBalance)) && lowBalanceWarning ? (
        <Alert className="admin-low-balance" color="danger">
          <div>
            <strong>Low provider balance</strong>
            <span>Aidapay balance is {formatNGN(aidaPayBalance)}.</span>
          </div>
          <Button color="danger" size="sm" onClick={() => setFundWalletModalOpen(true)}>
            Fund Now
          </Button>
        </Alert>
      ) : null}

      {error ? (
        <Alert color="danger" className="admin-dashboard-error">
          {error}
          <Button color="link" className="float-end" onClick={() => loadDashboard(false)}>
            Retry
          </Button>
        </Alert>
      ) : null}

      <main className="admin-dashboard-sections">
        <section className="admin-kpi-grid" aria-label="Operations summary">
          <Card className="admin-kpi-card">
            <CardBody>
              <div className="admin-kpi-label">Provider Wallets</div>
              <div className="admin-kpi-value">{formatProviderBalance(paystackBalance)}</div>
              <div className="admin-kpi-caption">Paystack primary balance</div>
              <div className="admin-kpi-subline">
                <span>Aidapay</span><strong>{formatProviderBalance(aidaPayBalance)}</strong>
              </div>
              <div className="admin-kpi-subline">
                <span>Directortech</span><strong>{formatProviderBalance(directortechBalance)}</strong>
              </div>
            </CardBody>
          </Card>
          <Card className="admin-kpi-card">
            <CardBody>
              <div className="admin-kpi-label">Total Profit</div>
              <div className="admin-kpi-value">{formatNGN(stats.totalProfit)}</div>
              <div className="admin-kpi-caption">All time</div>
              <div className="admin-kpi-subline">
                <span>Gain</span><strong>{formatNGN(stats.totalGain)}</strong>
              </div>
              <div className="admin-kpi-subline">
                <span>Commission</span><strong>{formatNGN(stats.totalCommission)}</strong>
              </div>
            </CardBody>
          </Card>
          <Card className="admin-kpi-card">
            <CardBody>
              <div className="admin-kpi-label">Today&apos;s Profit</div>
              <div className="admin-kpi-value">{formatNGN(stats.todayProfit)}</div>
              <div className={'admin-kpi-delta ' + (stats.todayProfit - weeklyProfitSummary.totalInPeriod / 7 >= 0 ? 'is-positive' : 'is-negative')}>
                {stats.todayProfit - weeklyProfitSummary.totalInPeriod / 7 >= 0 ? '↑' : '↓'}{' '}
                {formatNGN(Math.abs(stats.todayProfit - weeklyProfitSummary.totalInPeriod / 7))} vs 7-day daily average
              </div>
              <div className="admin-kpi-caption">Lagos calendar day</div>
            </CardBody>
          </Card>
          <Card className="admin-kpi-card">
            <CardBody>
              <div className="admin-kpi-label">Total Users</div>
              <div className="admin-kpi-value">{Number(stats.totalUsers || 0).toLocaleString()}</div>
              <div className="admin-kpi-caption">Registered accounts</div>
              <div className="admin-kpi-subline">
                <span>Successful transactions</span><strong>{Number(stats.totalTransactions || 0).toLocaleString()}</strong>
              </div>
              <div className="admin-kpi-subline">
                <span>All transactions</span><strong>{Number(stats.totalTransactionsAll || 0).toLocaleString()}</strong>
              </div>
            </CardBody>
          </Card>
        </section>

        <section className="admin-analytics-grid" aria-label="Analytics">
          <Card className="admin-dashboard-card admin-profit-card">
            <CardBody>
              <Tabs
                className="kuku-tabs"
                aria-label="Profit overview periods"
                selectedKey={profitPeriodTab}
                onSelectionChange={(key) => setProfitPeriodTab(String(key || 'today'))}
              >
                <div className="admin-panel-heading">
                  <div>
                    <CardTitle tag="h2">Profit Overview</CardTitle>
                    <p>Daily profit and operating breakdown</p>
                  </div>
                  <TabList className="kuku-tab-list">
                    <Tab className="kuku-tab" id="today">Today&apos;s</Tab>
                    <Tab className="kuku-tab" id="last7">Last 7 Days</Tab>
                  </TabList>
                </div>
                <TabPanel className="kuku-tab-panel" id="today">
                  <div className="admin-chart-wrap">
                    <Bar
                      data={todayProfitData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                          x: { grid: { display: false } },
                          y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(148, 163, 184, 0.18)' },
                            ticks: { callback: (value) => formatNGN(value) },
                          },
                        },
                      }}
                    />
                  </div>
                  <div className="admin-summary-pills">
                    <span>Profit <strong>{formatNGN(todayProfitBreakdown.profit)}</strong></span>
                    <span>Gain <strong>{formatNGN(todayProfitBreakdown.gain)}</strong></span>
                    <span>Fee <strong>{formatNGN(todayProfitBreakdown.fee)}</strong></span>
                    <span>Extra <strong>{formatNGN(todayProfitBreakdown.extra)}</strong></span>
                    <span>Commission <strong>{formatNGN(todayProfitBreakdown.commission)}</strong></span>
                  </div>
                </TabPanel>
                <TabPanel className="kuku-tab-panel" id="last7">
                  <div className="admin-chart-wrap">
                    <Bar
                      data={weeklyProfitData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                          x: { grid: { display: false } },
                          y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(148, 163, 184, 0.18)' },
                            ticks: { callback: (value) => formatNGN(value) },
                          },
                        },
                      }}
                    />
                  </div>
                  <div className="admin-summary-pills">
                    <span>Profit <strong>{formatNGN(weeklyProfitSummary.totalInPeriod)}</strong></span>
                    <span>Gain <strong>{formatNGN(weeklyProfitSummary.totalGainInPeriod)}</strong></span>
                    <span>Fee <strong>{formatNGN(weeklyProfitSummary.totalFeeInPeriod)}</strong></span>
                    <span>Extra <strong>{formatNGN(weeklyProfitSummary.totalExtraInPeriod)}</strong></span>
                    <span>Commission <strong>{formatNGN(weeklyProfitSummary.totalCommissionInPeriod)}</strong></span>
                  </div>
                </TabPanel>
              </Tabs>
            </CardBody>
          </Card>

          <Card className="admin-dashboard-card admin-funding-card">
            <CardBody>
              <Tabs
                className="kuku-tabs"
                aria-label="Wallet funding settlement periods"
                selectedKey={walletFundingPeriodTab}
                onSelectionChange={(key) => setWalletFundingPeriodTab(String(key || 'today'))}
              >
                <div className="admin-panel-heading">
                  <div>
                    <CardTitle tag="h2">Wallet Funding Settlement</CardTitle>
                    <p>Provider funding events • {Number(walletFundingEventTotals.totalCount || 0).toLocaleString()} all time</p>
                  </div>
                  <TabList className="kuku-tab-list">
                    <Tab className="kuku-tab" id="today">Today&apos;s</Tab>
                    <Tab className="kuku-tab" id="last7">Last 7 Days</Tab>
                  </TabList>
                </div>
                {[
                  {
                    id: 'today',
                    summary: walletFundingTodaySummary,
                    data: walletFundingTodayChartData,
                    label: 'Today',
                  },
                  {
                    id: 'last7',
                    summary: walletFundingWeeklySummary,
                    data: walletFundingEventChartData,
                    label: '7 days',
                  },
                ].map((period) => (
                  <TabPanel key={period.id} className="kuku-tab-panel" id={period.id}>
                    <div className="admin-funding-snapshot">
                      <div><span>Gross</span><strong>{formatNGN(period.summary.gross)}</strong></div>
                      <div><span>Fees</span><strong>{formatNGN(period.summary.fees)}</strong></div>
                      <div><span>Net</span><strong>{formatNGN(period.summary.net)}</strong></div>
                      <div><span>Count</span><strong>{Number(period.summary.count || 0).toLocaleString()}</strong></div>
                    </div>
                    <div className="admin-chart-wrap admin-funding-chart-wrap">
                      <Line
                        data={period.data}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          interaction: { mode: 'index', intersect: false },
                          plugins: {
                            legend: { display: true, position: 'bottom', labels: { boxWidth: 8, usePointStyle: true } },
                          },
                          scales: {
                            x: { grid: { display: false } },
                            y: {
                              beginAtZero: true,
                              grid: { color: 'rgba(148, 163, 184, 0.18)' },
                              ticks: { callback: (value) => formatNGN(value) },
                            },
                          },
                        }}
                      />
                    </div>
                  </TabPanel>
                ))}
              </Tabs>
            </CardBody>
          </Card>
        </section>

        <section className="admin-activity-section" aria-label="Operations and activity">
          <RecentTransactionsSection webhookLogs={recentWebhookLogs} />
        </section>

        <details className="admin-storage-panel">
          <summary>
            <div>
              <strong>Atlas Storage Reference</strong>
              <span>{formatStorage(estimatedAtlasUsageMb)} estimated of {atlasFreeTierMb} MB M0 • {schemaUsageRows.length} schemas</span>
            </div>
            <span className="admin-storage-toggle" aria-hidden="true">⌄</span>
          </summary>
          <div className="admin-storage-content">
            <div className="admin-storage-overview">
              <div>
                <span>Estimated footprint</span>
                <strong>{formatStorage(estimatedAtlasUsageMb)}</strong>
              </div>
              <div>
                <span>Usage</span>
                <strong>{estimatedAtlasUsagePercent.toFixed(1)}% • {atlasUsageTone.label}</strong>
              </div>
              <div>
                <span>Records</span>
                <strong>{Number(stats.dbStorage?.totalRecords || 0).toLocaleString()}</strong>
              </div>
              <div>
                <span>Transactions</span>
                <strong>{Number(stats.totalTransactions || 0).toLocaleString()} successful / {Number(stats.totalTransactionsAll || 0).toLocaleString()} all</strong>
              </div>
            </div>
            <div className="admin-schema-grid">
              {schemaUsageRows.length ? schemaUsageRows.map((schemaItem) => (
                <div className="admin-schema-chip" key={schemaItem.label}>
                  <span>{schemaItem.label}</span>
                  <strong>{Number(schemaItem.count || 0).toLocaleString()}</strong>
                </div>
              )) : <span className="text-muted">Schema counts are not available.</span>}
            </div>
            <div className="admin-storage-tiers">
              <div><span>1,000 users</span><strong>5–10 MB</strong><small>Profiles only</small></div>
              <div><span>50,000 purchases</span><strong>160–310 MB</strong><small>Usually within M0</small></div>
              <div><span>100,000 purchases</span><strong>320–610 MB</strong><small>Near or beyond M0</small></div>
            </div>
          </div>
        </details>
      </main>
      <Modal
        isOpen={fundWalletModalOpen}
        toggle={() => setFundWalletModalOpen(false)}
        centered
      >
        <ModalHeader toggle={() => setFundWalletModalOpen(false)}>
          Fund Wallet Now
        </ModalHeader>
        <ModalBody>
          <Alert color="light">
            Recipient: <strong>aidapaay isah saidu</strong>
            <br />
            Bank: <strong>access bank</strong>
            <br />
            Account Number: <strong>1962721837</strong>
            <div className="mt-3">
              Paystack Balance:{' '}
              <strong>{formatProviderBalance(paystackBalance)}</strong>
            </div>
            {paystackBalanceError ? (
              <div className="mt-2 text-warning small">
                {paystackBalanceError}
              </div>
            ) : null}
            <div className="mt-2">
              Aidapay Balance: <strong>{formatProviderBalance(aidaPayBalance)}</strong>
            </div>
            {aidaPayBalanceError ? (
              <div className="mt-2 text-warning small">
                {aidaPayBalanceError}
              </div>
            ) : null}
            <div className="mt-2">
              Directortech Balance:{' '}
              <strong>{formatProviderBalance(directortechBalance)}</strong>
            </div>
            {directortechBalanceError ? (
              <div className="mt-2 text-warning small">
                {directortechBalanceError}
              </div>
            ) : null}
            <div className="wallet-fee-note mt-3">
              0% fees on manual funding transfers.
            </div>
          </Alert>
          <FormGroup>
            <Label>Amount</Label>
            <Input
              type="text"
              value={formattedFundWalletAmount}
              onChange={(e) => setFundWalletAmount(e.target.value)}
              placeholder="Enter amount"
            />
            <small className="text-muted">
              Any positive amount can be transferred from your Paystack balance.
            </small>
          </FormGroup>
        </ModalBody>
        <ModalFooter>
          <Button
            color="secondary"
            outline
            onClick={() => setFundWalletModalOpen(false)}
            disabled={fundWalletSubmitting}
          >
            Cancel
          </Button>
          <Button
            color="primary"
            onClick={submitManualFundTransfer}
            disabled={fundWalletSubmitting || normalizedFundWalletAmount < MANUAL_FUND_MINIMUM}
          >
            {fundWalletSubmitting ? <Spinner size="sm" /> : 'Send'}
          </Button>
        </ModalFooter>
      </Modal>

      <TransactionPinPrompt
        isOpen={fundWalletOtpModalOpen}
        onClose={resetFundWalletOtpState}
        onPinChange={(nextOtp) => {
          setFundWalletOtp(nextOtp);
          if (fundWalletOtpError) {
            setFundWalletOtpError('');
          }
        }}
        onConfirm={(enteredOtp) =>
          submitManualFundTransfer({
            otp: enteredOtp,
            transferCode: fundWalletTransferCode,
          })
        }
        loading={fundWalletOtpSubmitting}
        title="Enter Paystack OTP"
        subtitle={`Enter the 6-digit OTP Paystack sent to finalize transfer ${
          fundWalletTransferReference || fundWalletTransferCode || ''
        }.`.trim()}
        errorMessage={fundWalletOtpError}
        confirmLabel="Verify OTP"
        loadingLabel="Verifying..."
        length={6}
      />
    </div>
  );
};

export default AdminDashboard;



