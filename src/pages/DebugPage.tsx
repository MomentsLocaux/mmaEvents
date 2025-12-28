import { useState, useEffect } from 'react';

export default function DebugPage() {
  const [status, setStatus] = useState('Loading...');
  const [events, setEvents] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
    const API_URL = `${SUPABASE_URL}/functions/v1/events-api/events?limit=5`;

    setStatus(`Testing API: ${API_URL}`);

    fetch(API_URL)
      .then(response => {
        setStatus(`Response status: ${response.status}`);
        return response.json();
      })
      .then(data => {
        setStatus('Success!');
        setEvents(data);
      })
      .catch(err => {
        setStatus('Error!');
        setError(err.message);
      });
  }, []);

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-4">API Debug Page</h1>

      <div className="bg-white rounded-lg shadow p-6 mb-4">
        <h2 className="text-xl font-semibold mb-2">Status</h2>
        <p className="font-mono text-sm">{status}</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-4">
          <h2 className="text-xl font-semibold text-red-900 mb-2">Error</h2>
          <p className="text-red-700 font-mono text-sm">{error}</p>
        </div>
      )}

      {events && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-2">API Response</h2>
          <p className="mb-2">Total events: {events.pagination?.total || 0}</p>
          <pre className="bg-gray-100 p-4 rounded overflow-auto text-xs">
            {JSON.stringify(events, null, 2)}
          </pre>
        </div>
      )}

      <div className="mt-4 bg-gray-50 rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-2">Environment</h2>
        <p className="font-mono text-sm">
          VITE_SUPABASE_URL: {import.meta.env.VITE_SUPABASE_URL || 'NOT SET'}
        </p>
      </div>
    </div>
  );
}
