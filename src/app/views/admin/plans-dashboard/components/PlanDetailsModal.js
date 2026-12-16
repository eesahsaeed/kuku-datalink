import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';

import {
  Alert,
  Button,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Modal,
  Row,
  Spinner,
  AmountInput,
} from 'components/ui/primitives';
import {
  aidapayMargins,
  calculateMargins,
  ddsMargins,
  getUrl,
  getUser,
  networkTimeout,
} from '../../../../../lib/helper';
import { getPlanCode, getPlanName } from '../utils/plans';

const INITIAL_FORM_STATE = {
  id: '',
  package_api_code: '',
  name: '',
  network: 'mtn',
  category: 'Data',
  durationGroup: '30 Days',
  originalPrice: 0,
  sellingPrice: 0,
  charges: 0,
  fee: 0,
  gain: 0,
  source: 'configured',
  isNew: true,
  exclude: false,
};

const MODAL_LOCAL_STYLES = `
  .plan-editor-scope,
  .plan-editor-scope * {
    box-shadow: none !important;
  }
  .plan-editor-scope .plan-styled-field {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    box-sizing: border-box;
    border: 1px solid #e2e8f0 !important;
    border-radius: 0.5rem !important;
    padding: 0.5rem 0.75rem !important;
    font-size: 0.9rem !important;
    line-height: 1.35 !important;
    color: #0f172a !important;
    background-color: #ffffff !important;
    opacity: 1 !important;
    -webkit-text-fill-color: #0f172a !important;
  }
  .plan-editor-scope .plan-styled-field:focus {
    outline: none !important;
    border-color: #cbd5e1 !important;
  }
  .plan-editor-scope .plan-styled-field:disabled,
  .plan-editor-scope .plan-styled-field[disabled] {
    color: #334155 !important;
    -webkit-text-fill-color: #334155 !important;
    background-color: #f8fafc !important;
    border-color: #e2e8f0 !important;
    opacity: 1 !important;
    cursor: not-allowed;
  }
  .plan-editor-scope .plan-styled-field.has-leading-icon {
    padding-left: 2.25rem !important;
  }
  .plan-editor-scope .plan-styled-field.has-lock-icon {
    padding-right: 2.25rem !important;
  }

  .plan-editor-scope .plan-amount-field,
  .plan-editor-scope .plan-amount-field input,
  .plan-editor-scope .plan-amount-field .form-control,
  .plan-editor-scope .plan-amount-field .input-group {
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    box-sizing: border-box !important;
  }
  .plan-editor-scope .plan-amount-field input,
  .plan-editor-scope .plan-amount-field .form-control {
    width: 100% !important;
    border: 1px solid #e2e8f0 !important;
    border-radius: 0.5rem !important;
    padding: 0.5rem 0.75rem !important;
    font-size: 0.92rem !important;
    line-height: 1.35 !important;
  }
`;

function TrashIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function CloseIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

function SaveIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

function CheckIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function LockIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function NetworkBadge({ network }) {
  const normalized = String(network || 'mtn').toLowerCase();
  const styles = {
    mtn: { bg: '#ffcc00', color: '#111827', label: 'MTN' },
    glo: { bg: '#16a34a', color: '#ffffff', label: 'GLO' },
    airtel: { bg: '#dc2626', color: '#ffffff', label: 'AIRTEL' },
    '9mobile': { bg: '#15803d', color: '#ffffff', label: '9MB' },
  };
  const badge = styles[normalized] || {
    bg: '#e5e7eb',
    color: '#111827',
    label: normalized.slice(0, 3).toUpperCase(),
  };

  return (
    <span
      className="d-inline-flex align-items-center justify-content-center rounded-circle fw-bold flex-shrink-0"
      style={{
        width: '20px',
        height: '20px',
        fontSize: '0.52rem',
        backgroundColor: badge.bg,
        color: badge.color,
        letterSpacing: '-0.02em',
      }}
      aria-hidden="true"
    >
      {badge.label.slice(0, 3)}
    </span>
  );
}

function StyledAmountField({ style = {}, ...props }) {
  return (
    <div className="plan-amount-field w-100" style={{ minWidth: 0 }}>
      <AmountInput
        {...props}
        style={{
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          boxSizing: 'border-box',
          ...style,
        }}
      />
    </div>
  );
}

function StyledTextField({
                           label,
                           hint,
                           className = '',
                           inputClassName = '',
                           disabled = false,
                           showLock = false,
                           leadingIcon = null,
                           ...inputProps
                         }) {
  const hasLock = Boolean(showLock && disabled);
  const hasLeading = Boolean(leadingIcon);

  return (
    <FormGroup className={`mb-0 ${className}`} style={{ minWidth: 0 }}>
      {label ? (
        <Label className="fw-semibold small text-dark mb-1 d-block">
          {label}
        </Label>
      ) : null}

      <div
        className="position-relative d-flex align-items-center w-100"
        style={{ minWidth: 0 }}
      >
        {hasLeading ? (
          <span
            className="position-absolute d-inline-flex align-items-center"
            style={{
              left: '0.7rem',
              zIndex: 2,
              pointerEvents: 'none',
            }}
          >
            {leadingIcon}
          </span>
        ) : null}

        <Input
          {...inputProps}
          disabled={disabled}
          className={`plan-styled-field ${
            hasLeading ? 'has-leading-icon' : ''
          } ${hasLock ? 'has-lock-icon' : ''} ${inputClassName}`}
        />

        {hasLock ? (
          <span
            className="position-absolute d-inline-flex align-items-center"
            style={{
              right: '0.7rem',
              zIndex: 2,
              color: '#475569',
              pointerEvents: 'none',
            }}
            aria-hidden="true"
          >
            <LockIcon size={15} />
          </span>
        ) : null}
      </div>

      {hint ? (
        <div className="text-muted mt-1" style={{ fontSize: '0.75rem' }}>
          {hint}
        </div>
      ) : null}
    </FormGroup>
  );
}

function AestheticCheckboxTile({
                                 name,
                                 checked,
                                 onChange,
                                 disabled,
                                 title,
                                 description,
                               }) {
  const isExcludeFlag = name === 'exclude';
  const activeColor = isExcludeFlag ? '#dc2626' : '#198754';
  const activeStyle = checked
    ? {
      backgroundColor: isExcludeFlag ? 'rgba(220, 38, 38, 0.06)' : 'rgba(25, 135, 84, 0.05)',
      borderColor: isExcludeFlag ? 'rgba(220, 38, 38, 0.42)' : 'rgba(25, 135, 84, 0.35)',
    }
    : {
      backgroundColor: isExcludeFlag ? '#f0fdf4' : '#ffffff',
      borderColor: isExcludeFlag ? '#bbf7d0' : '#e2e8f0',
    };

  return (
    <label
      htmlFor={`plan-flag-${name}`}
      className="d-flex align-items-start justify-content-between rounded-3 border p-3 w-100 h-100 m-0"
      style={{
        boxSizing: 'border-box',
        maxWidth: '100%',
        minWidth: 0,
        overflow: 'hidden',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.65 : 1,
        transition: 'background-color 0.15s ease, border-color 0.15s ease',
        ...activeStyle,
      }}
    >
      <div
        className="d-flex align-items-start flex-grow-1"
        style={{ gap: '0.65rem', minWidth: 0, overflow: 'hidden' }}
      >
        <span
          className="position-relative d-inline-flex align-items-center justify-content-center flex-shrink-0"
          style={{
            width: '18px',
            height: '18px',
            marginTop: '0.15rem',
            borderRadius: '4px',
            border: checked ? `1px solid ${activeColor}` : `1px solid ${isExcludeFlag ? '#86efac' : '#cbd5e1'}`,
            backgroundColor: checked ? activeColor : '#ffffff',
            color: '#ffffff',
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
          }}
        >
          <input
            id={`plan-flag-${name}`}
            type="checkbox"
            name={name}
            checked={checked}
            onChange={onChange}
            disabled={disabled}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              margin: 0,
              opacity: 0,
              cursor: disabled ? 'not-allowed' : 'pointer',
            }}
          />
          {checked ? <CheckIcon size={12} /> : null}
        </span>

        <div style={{ minWidth: 0, flex: '1 1 auto', overflowWrap: 'anywhere' }}>
          <div
            className={`fw-semibold small ${
              checked ? (isExcludeFlag ? 'text-danger' : 'text-success') : (isExcludeFlag ? 'text-success' : 'text-dark')
            }`}
          >
            {title}
          </div>
          {description ? (
            <div
              className="text-muted mt-0.5"
              style={{ fontSize: '0.76rem', lineHeight: 1.35 }}
            >
              {description}
            </div>
          ) : null}
        </div>
      </div>

      <span
        className={`badge rounded-pill flex-shrink-0 ms-2 ${
          checked ? (isExcludeFlag ? 'bg-danger text-white' : 'bg-success text-white') : (isExcludeFlag ? 'bg-success text-white' : 'bg-light text-muted border')
        }`}
        style={{
          fontSize: '0.68rem',
          padding: '0.28rem 0.55rem',
          borderColor: checked ? activeColor : (isExcludeFlag ? '#86efac' : '#e2e8f0'),
        }}
      >
        {checked
          ? isExcludeFlag ? 'Excluded' : 'New plan'
          : isExcludeFlag ? 'Included' : 'Off'}
      </span>
    </label>
  );
}

/**
 * Component 1: Renders the inner modal form content with editable inputs & CRUD handlers
 */
export function PlanDetailsContent({
                                     plan,
                                     close = () => {},
                                     onPlanSaved,
                                     onPlanDeleted,
                                     isCreateMode = false,
                                   }) {
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [hasManualSellingPrice, setHasManualSellingPrice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const originalPrice = Number(formData.originalPrice || 0);
  const computedSellingPrice = (() => {
    try {
      const calculated = Number(calculateMargins(formData));
      return Number.isFinite(calculated) ? calculated : 0;
    } catch (_error) {
      return Number(formData.sellingPrice || 0);
    }
  })();

  const activeSellingPrice = hasManualSellingPrice
    ? Number(formData.sellingPrice || 0)
    : computedSellingPrice;

  const sellingPriceColor =
    activeSellingPrice > originalPrice
      ? '#198754'
      : activeSellingPrice < originalPrice
        ? '#dc3545'
        : '#374151';

  useEffect(() => {
    if (plan && !isCreateMode) {
      const planCode = getPlanCode(plan);
      const rawOriginal = Number(
        plan?.package_original_amount ?? plan?.originalPrice ?? 0
      );
      const safeOriginal = Number.isFinite(rawOriginal) ? rawOriginal : 0;
      const calculatedMargins =
        safeOriginal > 0
          ? String(plan?.source || '')
          .trim()
          .toLowerCase() === 'aidapay'
            ? aidapayMargins(safeOriginal)
            : ddsMargins(safeOriginal)
          : { charges: 0, fee: 0, gain: 0 };

      const initialSelling = Number(plan?.sellingPrice || 0);

      setFormData({
        id: planCode,
        package_api_code: String(
          plan?.package_api_code || plan?.package_code || planCode
        ).trim(),
        name: getPlanName(plan),
        network: plan?.network || plan?.provider_code || 'mtn',
        category: plan?.category || 'Other',
        durationGroup:
          plan?.durationGroup || plan?.duration_group || 'Standard',
        originalPrice: safeOriginal,
        sellingPrice: initialSelling,
        charges: Number(plan?.charges ?? calculatedMargins.charges ?? 0),
        fee: Number(plan?.fee ?? calculatedMargins.fee ?? 0),
        gain: Number(plan?.gain ?? calculatedMargins.gain ?? 0),
        source: plan?.source || 'configured',
        isNew: Boolean(plan?.isNew),
        exclude: Boolean(plan?.exclude),
      });
      setHasManualSellingPrice(initialSelling > 0);
    } else {
      setFormData(INITIAL_FORM_STATE);
      setHasManualSellingPrice(false);
    }

    setConfirmDelete(false);
    setErrorMessage('');
  }, [plan, isCreateMode]);

  useEffect(() => {
    if (!hasManualSellingPrice) {
      setFormData((prev) =>
        prev.sellingPrice === computedSellingPrice
          ? prev
          : { ...prev, sellingPrice: computedSellingPrice }
      );
    }
  }, [computedSellingPrice, hasManualSellingPrice]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'sellingPrice') {
      setHasManualSellingPrice(true);
    }
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const getAuthToken = () => {
    const session = getUser();
    const token = session?.token;
    if (!token) throw new Error('Admin session expired. Please sign in again.');
    return token;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || deleting) {
      return;
    }

    setSaving(true);
    setErrorMessage('');

    try {
      const token = getAuthToken();
      const planCode = getPlanCode(formData);
      const payload = {
        ...formData,
        id: planCode,
        package_api_code: formData.package_api_code || planCode,
        sellingPrice: activeSellingPrice,
      };

      const response = await axios.post(
        getUrl('/api/admin/plan/save'),
        payload,
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: networkTimeout,
        }
      );

      toast.success(response?.data?.message || 'Plan saved successfully');
      onPlanSaved?.(response?.data?.data || payload);
      close();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to save plan';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleting || saving) {
      return;
    }

    setDeleting(true);
    setErrorMessage('');

    try {
      const token = getAuthToken();
      await axios.delete(getUrl(`/api/admin/plans/delete/${formData.id}`), {
        headers: { Authorization: `Bearer ${token}` },
        data: { id: formData.id },
        timeout: networkTimeout,
      });

      toast.success('Plan deleted successfully');
      onPlanDeleted?.(formData.id);
      close();
    } catch (err) {
      const msg =
        err?.response?.data?.message || err?.message || 'Failed to delete plan';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const marginDelta = activeSellingPrice - originalPrice;
  const chargesVal = Number(formData.charges || 0);
  const feeVal = Number(formData.fee || 0);
  const gainVal = Number(formData.gain || 0);
  const totalExtras = chargesVal + feeVal + gainVal;
  const marginPercent =
    originalPrice > 0
      ? ((marginDelta / originalPrice) * 100).toFixed(1)
      : '0.0';
  const isProfit = marginDelta > 0;
  const isLoss = marginDelta < 0;

  return (
    <div
      className="plan-editor-scope d-flex flex-column h-100 p-3 p-md-4 bg-white"
      style={{
        minHeight: 0,
        maxWidth: '100%',
        overflowX: 'hidden',
      }}
    >
      <style>{MODAL_LOCAL_STYLES}</style>

      {/* Fixed Sticky Header */}
      <div
        className="d-flex justify-content-between align-items-start pb-2 mb-3 border-bottom flex-shrink-0"
        style={{ gap: '0.75rem', minWidth: 0, borderColor: '#e2e8f0' }}
      >
        <div style={{ minWidth: 0, flex: '1 1 auto' }}>
          <h4 className="mb-1 fw-bold fs-5 fs-md-4 text-break text-dark">
            {isCreateMode
              ? 'Create New Plan'
              : `Edit: ${formData.name || formData.id}`}
          </h4>
          {!isCreateMode && formData.id ? (
            <div className="text-muted small text-truncate">
              Code:{' '}
              <code style={{ color: '#c026d3', fontWeight: 500 }}>
                {formData.id}
              </code>
            </div>
          ) : null}
        </div>

        <div
          className="d-flex align-items-center flex-shrink-0"
          style={{ gap: '0.5rem' }}
        >
          <Button
            type="button"
            color="light"
            size="sm"
            className="border d-inline-flex align-items-center px-2 px-sm-3"
            style={{
              gap: '0.35rem',
              borderRadius: '0.5rem',
              borderColor: '#e2e8f0',
            }}
            onClick={close}
            disabled={saving || deleting}
          >
            <CloseIcon size={14} />
            <span>Close</span>
          </Button>

        </div>
      </div>

      {/* Scrollable Form Area (vertical scroll only, zero horizontal scroll) */}
      <div
        className="flex-grow-1 pe-1"
        style={{
          overflowY: 'auto',
          overflowX: 'hidden',
          minHeight: 0,
          maxWidth: '100%',
        }}
      >
        {errorMessage ? (
          <Alert color="danger" className="py-2 px-3 mb-3 small">
            {errorMessage}
          </Alert>
        ) : null}

        <Form
          id="plan-details-form"
          onSubmit={handleSave}
          style={{ maxWidth: '100%', overflowX: 'hidden' }}
        >
          {/* Section 1: 3-Column Plan Identity & Classification */}
          <div className="mb-3">
            <Row className="g-2 g-md-3">
              <Col xs="12" md="4">
                <StyledTextField
                  label="Plan Code / ID"
                  type="text"
                  name="id"
                  value={formData.id}
                  onChange={handleInputChange}
                  placeholder="e.g. mtn-500mb-30days"
                  disabled={!isCreateMode}
                  showLock={!isCreateMode}
                  required
                />
              </Col>

              <Col xs="12" md="4">
                <StyledTextField
                  label="Plan Name"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g. MTN 500MB Data"
                  required
                />
              </Col>

              <Col xs="12" md="4">
                <StyledTextField
                  label="Network Provider"
                  type="select"
                  name="network"
                  value={formData.network}
                  onChange={handleInputChange}
                  leadingIcon={<NetworkBadge network={formData.network} />}
                  disabled
                >
                  <option value="mtn">MTN</option>
                  <option value="glo">GLO</option>
                  <option value="airtel">AIRTEL</option>
                  <option value="9mobile">9mobile</option>
                </StyledTextField>
              </Col>

              <Col xs="12" md="4">
                <StyledTextField
                  label="Category"
                  type="text"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  placeholder="e.g. Social Data, SME"
                  disabled
                />
              </Col>

              <Col xs="12" md="4">
                <StyledTextField
                  label="Duration Group"
                  type="text"
                  name="durationGroup"
                  value={formData.durationGroup}
                  onChange={handleInputChange}
                  placeholder="e.g. 30 Days / 1 Month"
                />
              </Col>

              <Col xs="12" md="4">
                <StyledTextField
                  label="Source Provider"
                  type="select"
                  name="source"
                  value={formData.source}
                  onChange={handleInputChange}
                  disabled
                >
                  <option value="configured">Configured</option>
                  <option value="aidapay">Aidapay</option>
                  <option value="directortech">Directortech</option>
                </StyledTextField>
              </Col>
            </Row>
          </div>

          {/* Section 2: Pricing & Margins */}
          <div
            className="rounded-3 border bg-white mb-3 overflow-hidden"
            style={{ borderColor: '#e2e8f0' }}
          >
            {/* Section Header + Live Summary Strip */}
            <div
              className="px-3 py-2 border-bottom d-flex flex-wrap justify-content-between align-items-center"
              style={{
                gap: '0.5rem',
                backgroundColor: '#f8fafc',
                borderColor: '#e2e8f0',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <span className="fw-bold small text-dark d-block">
                  Pricing &amp; Margins
                </span>
                <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                  Adjust selling price or individual margin components
                </span>
              </div>

              <div
                className="d-flex align-items-center flex-wrap"
                style={{ gap: '0.5rem' }}
              >
                <span
                  className={`badge rounded-pill px-2 py-1 fw-semibold ${
                    isProfit
                      ? 'bg-success-subtle text-success border border-success-subtle'
                      : isLoss
                        ? 'bg-danger-subtle text-danger border border-danger-subtle'
                        : 'bg-secondary-subtle text-secondary border'
                  }`}
                >
                  {marginDelta >= 0
                    ? `+₦${marginDelta.toLocaleString()}`
                    : `-₦${Math.abs(marginDelta).toLocaleString()}`}{' '}
                  ({marginDelta >= 0 ? `+${marginPercent}%` : `${marginPercent}%`})
                </span>

                {hasManualSellingPrice ? (
                  <Button
                    type="button"
                    color="light"
                    size="sm"
                    className="border py-0 px-2"
                    style={{ fontSize: '0.78rem', borderColor: '#e2e8f0' }}
                    onClick={() => {
                      setHasManualSellingPrice(false);
                      setFormData((prev) => ({
                        ...prev,
                        sellingPrice: computedSellingPrice,
                      }));
                    }}
                  >
                    Reset Auto
                  </Button>
                ) : (
                  <span
                    className="badge rounded-pill bg-light text-secondary border"
                    style={{
                      fontSize: '0.72rem',
                      padding: '0.28rem 0.6rem',
                      borderColor: '#e2e8f0',
                    }}
                  >
                    Auto-calculated
                  </span>
                )}
              </div>
            </div>

            <div className="p-3">
              {/* Primary Price Comparison Cards */}
              <Row className="g-2 g-md-3 mb-3">
                <Col xs="12" sm="6">
                  <div
                    className="p-2 p-sm-3 rounded-3 border h-100 d-flex flex-column"
                    style={{
                      backgroundColor: '#f8fafc',
                      borderColor: '#e2e8f0',
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <Label className="fw-semibold small text-dark mb-0">
                        Original Cost Price
                      </Label>
                      <span
                        className="badge bg-white text-muted border"
                        style={{ fontSize: '0.7rem', borderColor: '#e2e8f0' }}
                      >
                        Provider Base
                      </span>
                    </div>
                    <StyledAmountField
                      name="originalPrice"
                      value={formData.originalPrice}
                      onChange={handleInputChange}
                      disabled
                    />
                  </div>
                </Col>

                <Col xs="12" sm="6">
                  <div
                    className="p-2 p-sm-3 rounded-3 border h-100 d-flex flex-column"
                    style={{
                      backgroundColor: isProfit
                        ? 'rgba(25, 135, 84, 0.03)'
                        : isLoss
                          ? 'rgba(220, 53, 69, 0.03)'
                          : '#ffffff',
                      borderColor: isProfit
                        ? 'rgba(25, 135, 84, 0.35)'
                        : isLoss
                          ? 'rgba(220, 53, 69, 0.35)'
                          : '#e2e8f0',
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <Label className="fw-semibold small text-dark mb-0">
                        Customer Selling Price
                      </Label>
                      <span
                        className="small fw-semibold"
                        style={{
                          color: sellingPriceColor,
                          fontSize: '0.75rem',
                        }}
                      >
                        {isProfit
                          ? 'Profitable'
                          : isLoss
                            ? 'Below Cost'
                            : 'Break-even'}
                      </span>
                    </div>
                    <StyledAmountField
                      name="sellingPrice"
                      value={activeSellingPrice}
                      onChange={handleInputChange}
                      style={{ color: sellingPriceColor, fontWeight: 700 }}
                      disabled={saving || deleting}
                    />
                  </div>
                </Col>
              </Row>

              {/* Margin Breakdown Sub-grid */}
              <div
                className="rounded-3 border p-2 p-sm-3"
                style={{ backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }}
              >
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-semibold text-dark">
                    Margin &amp; Fee Breakdown
                  </span>
                  <span className="small text-muted">
                    Total Markup:{' '}
                    <strong className="text-dark">
                      ₦{totalExtras.toLocaleString()}
                    </strong>
                  </span>
                </div>

                <Row className="g-2 g-md-3">
                  <Col xs="12" sm="4">
                    <FormGroup className="mb-0" style={{ minWidth: 0 }}>
                      <Label className="fw-semibold small text-muted mb-1 d-block">
                        Charges
                      </Label>
                      <StyledAmountField
                        name="charges"
                        value={formData.charges}
                        onChange={handleInputChange}
                        disabled={saving || deleting}
                      />
                    </FormGroup>
                  </Col>

                  <Col xs="12" sm="4">
                    <FormGroup className="mb-0" style={{ minWidth: 0 }}>
                      <Label className="fw-semibold small text-muted mb-1 d-block">
                        Service Fee
                      </Label>
                      <StyledAmountField
                        name="fee"
                        value={formData.fee}
                        onChange={handleInputChange}
                        disabled={saving || deleting}
                      />
                    </FormGroup>
                  </Col>

                  <Col xs="12" sm="4">
                    <FormGroup className="mb-0" style={{ minWidth: 0 }}>
                      <Label className="fw-semibold small text-muted mb-1 d-block">
                        Net Gain
                      </Label>
                      <StyledAmountField
                        name="gain"
                        value={formData.gain}
                        onChange={handleInputChange}
                        disabled={saving || deleting}
                      />
                    </FormGroup>
                  </Col>
                </Row>

                {/* Formula Equation Strip */}
                <div
                  className="mt-2 pt-2 border-top d-flex flex-wrap justify-content-between align-items-center text-muted"
                  style={{
                    fontSize: '0.78rem',
                    gap: '0.35rem',
                    borderColor: '#e2e8f0',
                  }}
                >
                  <span>
                    Base (₦{originalPrice.toLocaleString()}) + Charges (₦
                    {chargesVal.toLocaleString()}) + Fee (₦
                    {feeVal.toLocaleString()}) + Gain (₦
                    {gainVal.toLocaleString()})
                  </span>
                  <span className="fw-semibold text-dark">
                    = ₦{(originalPrice + totalExtras).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Status Flags */}
          <div className="mb-2">
            <Row className="g-2 g-md-3">
              <Col xs="12" sm="6">
                <AestheticCheckboxTile
                  name="isNew"
                  checked={formData.isNew}
                  onChange={handleInputChange}
                  disabled={saving || deleting}
                  title="Mark as New"
                  description="Highlight this plan with a New badge in listings."
                />
              </Col>

              <Col xs="12" sm="6">
                <AestheticCheckboxTile
                  name="exclude"
                  checked={formData.exclude}
                  onChange={handleInputChange}
                  disabled={saving || deleting}
                  title="Exclude Plan"
                  description="Hide this plan from active customer purchase flows."
                />
              </Col>
            </Row>
          </div>

          {/* Delete Confirmation Box */}
          {confirmDelete ? (
            <Alert color="warning" className="mt-3 p-3 small mb-0">
              <div className="fw-bold mb-1">
                Delete &ldquo;{formData.name || formData.id}&rdquo; permanently?
              </div>
              <div className="text-muted mb-2">
                This action cannot be undone.
              </div>
              <div
                className="d-flex flex-row align-items-center"
                style={{ gap: '0.625rem' }}
              >
                <Button
                  type="button"
                  color="danger"
                  size="sm"
                  className="px-3 flex-shrink-0 d-inline-flex align-items-center justify-content-center"
                  style={{ minWidth: '40px', minHeight: '34px', gap: '0.35rem' }}
                  onClick={handleDelete}
                  disabled={deleting}
                  aria-label="Confirm delete plan"
                >
                  {deleting ? (
                    <Spinner size="sm" />
                  ) : (
                    <>
                      <TrashIcon size={15} />
                      <span className="d-none d-sm-inline">Yes, Delete</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  color="outline-danger"
                  size="sm"
                  className="px-3 flex-shrink-0 d-inline-flex align-items-center justify-content-center"
                  style={{ minWidth: '40px', minHeight: '34px', gap: '0.35rem' }}
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                  aria-label="Cancel delete confirmation"
                >
                  <CloseIcon size={15} />
                  <span className="d-none d-sm-inline">Cancel</span>
                </Button>
              </div>
            </Alert>
          ) : null}
        </Form>
      </div>

      {/* Fixed Sticky Footer */}
      <div
        className="d-flex flex-row justify-content-between align-items-center pt-3 mt-3 border-top flex-shrink-0"
        style={{ gap: '0.625rem', borderColor: '#e2e8f0' }}
      >
        <div className="flex-shrink-0">
          <Button
            type="button"
            color="primary"
            size="sm"
            className="px-3 flex-shrink-0 d-inline-flex align-items-center justify-content-center"
            style={{
              minHeight: '38px',
              gap: '0.4rem',
              borderRadius: '0.5rem',
            }}
            onClick={close}
            disabled={saving || deleting}
            aria-label="Cancel"
            title="Cancel"
          >
            <CloseIcon size={15} />
            <span>Cancel</span>
          </Button>
        </div>

        <div
          className="d-flex flex-row align-items-center flex-shrink-0"
          style={{ gap: '0.625rem' }}
        >
          {!isCreateMode && !confirmDelete ? (
            <Button
              type="button"
              color="danger"
              size="sm"
              className="px-3 flex-shrink-0 d-inline-flex align-items-center justify-content-center"
              style={{
                minHeight: '38px',
                gap: '0.4rem',
                borderRadius: '0.5rem',
              }}
              onClick={() => setConfirmDelete(true)}
              disabled={saving || deleting}
              aria-label="Delete plan"
              title="Delete Plan"
            >
              <TrashIcon size={15} />
              <span>Delete Plan</span>
            </Button>
          ) : null}

          <Button
            type="submit"
            form="plan-details-form"
            color="primary"
            size="sm"
            className="px-3 flex-shrink-0 d-inline-flex align-items-center justify-content-center"
            style={{
              minHeight: '38px',
              gap: '0.4rem',
              borderRadius: '0.5rem',
            }}
            disabled={saving || deleting}
            aria-label={isCreateMode ? 'Create plan' : 'Save changes'}
            title={isCreateMode ? 'Create Plan' : 'Save Changes'}
          >
            {saving ? (
              <>
                <Spinner size="sm" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <SaveIcon size={15} />
                <span>{isCreateMode ? 'Create Plan' : 'Save Changes'}</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Component 2: Modal Wrapper
 */
export function PlanDetailsModal({
                                   plan,
                                   onClose = () => {},
                                   onPlanSaved,
                                   onPlanDeleted,
                                   isCreateMode = false,
                                 }) {
  if (!plan && !isCreateMode) {
    return null;
  }

  return (
    <Modal
      isOpen
      toggle={onClose}
      size="xl"
      fullscreen="sm-down"
      centered
      modalClassName="plans-editor-modal-shell plans-editor-modal"
      overlayClassName="plans-editor-modal-overlay"
    >
      <PlanDetailsContent
        plan={plan}
        close={onClose}
        onPlanSaved={onPlanSaved}
        onPlanDeleted={onPlanDeleted}
        isCreateMode={isCreateMode}
      />
    </Modal>
  );
}

export default PlanDetailsModal;
