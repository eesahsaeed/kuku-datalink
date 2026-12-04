import React, { useMemo, useState } from 'react';
import axios from 'axios';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';

import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
} from 'components/ui/primitives';
import { getUser, networkTimeout } from '../../../lib/helper';
import { isPrimaryAdminUser } from '../../utils/adminAccess';
import monogram from 'assets/img/logo.png';
import './rewardSetup.css';

const INITIAL_REWARD_VALUES = {
  amount: '1000',
  pointPerReward: '2',
};

export default function RewardSetup() {
  const currentUser = useMemo(() => getUser(), []);
  const isPrimaryAdmin = useMemo(
    () => isPrimaryAdminUser(currentUser),
    [currentUser]
  );
  const authToken = String(currentUser?.token || '').trim();
  const [rewardValues, setRewardValues] = useState(INITIAL_REWARD_VALUES);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isPrimaryAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const updateRewardValue = (field, value) => {
    setError('');
    setRewardValues((currentValues) => ({
      ...currentValues,
      [field]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!authToken) {
      setError('Your admin session has expired. Please sign in again.');
      return;
    }

    const amount = Number(rewardValues.amount);
    const pointPerReward = Number(rewardValues.pointPerReward);

    if (
      !Number.isInteger(amount) ||
      amount <= 0 ||
      !Number.isInteger(pointPerReward) ||
      pointPerReward <= 0
    ) {
      setError('Enter positive whole numbers for both reward slots and points.');
      return;
    }

    try {
      setSubmitting(true);
      setError('');

      const response = await axios.post(
        '/api/admin/reward/set-rewards',
        { amount, pointPerReward },
        {
          headers: { Authorization: `Bearer ${authToken}` },
          timeout: networkTimeout,
        }
      );

      if (!response?.data?.success) {
        throw new Error(response?.data?.message || 'Unable to create reward slots');
      }

      const createdCount = Number(response.data.count || amount);
      toast.success(
        `${createdCount.toLocaleString('en-NG')} reward ${
          createdCount === 1 ? 'slot was' : 'slots were'
        } created.`
      );
    } catch (submitError) {
      const message =
        submitError?.response?.data?.message ||
        submitError?.message ||
        'Unable to create reward slots. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="content reward-setup-page">
      <Row className="justify-content-center">
        <Col xl="8" lg="9" md="11">
          <Card className="reward-setup-card border-0">
            <CardHeader className="reward-setup-header">
              <div className="reward-setup-header-copy">
                <img
                  src={monogram}
                  alt="Kuku"
                  className="reward-setup-monogram"
                />
                <div>
                  <div className="reward-setup-kicker">Kuku rewards</div>
                  <CardTitle tag="h1" className="mb-1">
                    Reward setup
                  </CardTitle>
                  <p className="reward-setup-subtitle mb-0">
                    Create reward slots and define the points required for each one.
                  </p>
                </div>
              </div>
              <Badge color="light" className="reward-setup-access-badge">
                Primary admin only
              </Badge>
            </CardHeader>

            <CardBody className="reward-setup-body">
              <div className="reward-setup-note">
                <i className="tim-icons icon-bulb-63" aria-hidden="true" />
                <span>
                  Each slot is created as an available reward with the points value
                  below.
                </span>
              </div>

              {error ? (
                <Alert color="danger" className="mb-4">
                  {error}
                </Alert>
              ) : null}

              <form onSubmit={handleSubmit} noValidate>
                <Row className="g-3">
                  <Col md="6">
                    <FormGroup className="mb-0">
                      <Label htmlFor="reward-slot-count">Reward slots</Label>
                      <Input
                        id="reward-slot-count"
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={rewardValues.amount}
                        onChange={(event) =>
                          updateRewardValue('amount', event.target.value)
                        }
                        disabled={submitting}
                        aria-describedby="reward-slot-count-help"
                      />
                      <small id="reward-slot-count-help" className="text-muted">
                        How many available rewards to create now.
                      </small>
                    </FormGroup>
                  </Col>
                  <Col md="6">
                    <FormGroup className="mb-0">
                      <Label htmlFor="reward-points">Points per reward</Label>
                      <Input
                        id="reward-points"
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={rewardValues.pointPerReward}
                        onChange={(event) =>
                          updateRewardValue('pointPerReward', event.target.value)
                        }
                        disabled={submitting}
                        aria-describedby="reward-points-help"
                      />
                      <small id="reward-points-help" className="text-muted">
                        Points a customer needs to receive one reward.
                      </small>
                    </FormGroup>
                  </Col>
                </Row>

                <Button
                  color="primary"
                  type="submit"
                  className="reward-setup-submit"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Spinner size="sm" color="light" className="me-2" />
                      Creating reward slots...
                    </>
                  ) : (
                    <>
                      <i className="tim-icons icon-gift-2 me-2" aria-hidden="true" />
                      Create reward slots
                    </>
                  )}
                </Button>
              </form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
