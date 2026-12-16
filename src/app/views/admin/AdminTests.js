import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { getUrl, getUser } from '../../../lib/helper';

export default function AdminTests() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  useEffect(() => {
    const token = getUser()?.token;

    setLoading(true);
    setError(null);

    axios
      .get(getUrl('/api/admin/plans/get-plans-test'), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .then((response) => {
        setData(response.data);
        console.log(response.data);
      })
      .catch((err) => {
        const message =
          err.response?.data?.message ||
          err.message ||
          'Plans test request failed';
        setError(message);
        console.error('Plans test request failed:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <div className="content">
      <div className="row justify-content-center">
        <div className="col-12 col-md-8 col-lg-6 text-center">
          <div className="card card-chart">
            <div className="card-body">
              <h2 className="card-title">Admin Tests</h2>

              {loading && <p className="card-category">Loading plans test…</p>}

              {error && (
                <p className="card-category text-danger">Error: {error}</p>
              )}

              {!loading && !error && (
                <p className="card-category">
                  Plans test request succeeded. See the console for the
                  response.
                </p>
              )}

              {!loading && data && (
                <pre
                  className="text-start mt-3"
                  style={{
                    maxHeight: 300,
                    overflow: 'auto',
                    fontSize: '0.85rem',
                  }}
                >
                  {JSON.stringify(data, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
