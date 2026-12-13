import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Row,
  Col,
  Spinner,
} from 'components/ui/primitives';
import { formatToNaira } from '../../lib/helper'; // adjust path
import SendMoneyModal from 'components/SendMoneyModal/SendMoneyModal';

import "./WalletBalanceCard.css";

/**
 * Shared wallet balance + points card for purchase modals.
 * Controlled: parent owns balance / points / loading and refresh.
 */
function WalletBalanceCard({
                             walletBalance,
                             balanceLoading = false,
                             rewardPoints = null,
                             onRefresh,
                             className = '',
                           }) {
  const navigate = useNavigate();
  const [bankDetailsOpen, setBankDetailsOpen] = useState(false);

  // Modern Naira formatting – no decimals, with thousand separators
  const formatBalance = (value) => {
    if (typeof value !== 'number') return value;
    return `₦${Math.floor(value).toLocaleString('en-NG')}`;
  };

  return (
    <>
      <div
        className={`service-purchase-balance-card mb-4 p-3 bg-light px-2 rounded border ${className}`.trim()}
      >
        <Row className="service-purchase-balance-row g-2">
          <Col xs="7">
            <small className="wallet-card-balance-label">Wallet</small>

            {balanceLoading ? (
              <div className="mt-1">
                <Spinner size="sm"> </Spinner> Loading...
              </div>
            ) : (
              <h5 className="fw-bold mb-0 wallet-balance-amount">
                {formatBalance(walletBalance)}
              </h5>
            )}
          </Col>

          <Col xs="5" className="wallet-card-badges">
            <span className="wallet-card-pill is-secure" aria-label="Secure wallet">
              <i className="fas fa-shield-alt" aria-hidden="true" /> Secure
              Wallet
            </span>
            <Button
              type="button"
              className="wallet-card-pill"
              onClick={() => setBankDetailsOpen(true)}
            >
              <i className="fas fa-university" aria-hidden="true" /> Bank
              Details
            </Button>
          </Col>
        </Row>

        <div className="wallet-card-footer">
          <div className="wallet-card-points-label">
            <span className="points-gold-icon" aria-hidden="true">
              <i className="fas fa-medal fa-spin" />
            </span>
            <span>Points</span>
          </div>

          <div className="wallet-card-actions">
            <Button
              type="button"
              className="wallet-card-icon"
              aria-label="Open wallet"
              title="Open wallet"
              onClick={() => navigate('/customer/wallet')}
            >
              <i className="fas fa-cog" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              className="wallet-card-icon"
              aria-label="Refresh wallet"
              title="Refresh wallet"
              disabled={balanceLoading}
              onClick={() => onRefresh?.()}
            >
              <i
                className={`fas fa-sync-alt${balanceLoading ? ' fa-spin' : ''}`}
                aria-hidden="true"
              />
            </Button>
            <Button
              type="button"
              className="wallet-card-points-value"
              aria-label={`${
                rewardPoints == null
                  ? 'Unknown'
                  : rewardPoints.toLocaleString('en-NG')
              } reward points`}
              onClick={() => navigate('/customer/wallet')}
            >
              {rewardPoints == null
                ? '--'
                : rewardPoints.toLocaleString('en-NG')}{' '}
              <small>PTS</small>
            </Button>
          </div>
        </div>
      </div>

      <SendMoneyModal
        isOpen={bankDetailsOpen}
        toggle={() => setBankDetailsOpen(false)}
      />
    </>
  );
}

export default WalletBalanceCard;
