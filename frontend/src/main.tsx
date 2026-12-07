import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { UNIVERSITIES } from '@/data/mockData';
import { API_CONFIG, isApiMode, normalizeApiError } from '@/services/apiClient';
import { backend2Api } from '@/services/api/backend2Api';

const root = createRoot(document.getElementById('root')!);

function StartupError({ message }: { message: string }) {
  return (
    <div style={{ maxWidth: 560, margin: '15vh auto', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 20, fontWeight: 800 }}>Campus Pantry can't start</h1>
      <p style={{ marginTop: 8 }}>{message}</p>
      <p style={{ marginTop: 8, fontSize: 13, color: '#666' }}>
        API mode is on (<code>VITE_APP_MODE=api</code>) and the backend is expected at{' '}
        <code>{API_CONFIG.baseUrl}</code>. Start it, or set <code>VITE_APP_MODE=mock</code> to use demo data.
      </p>
    </div>
  );
}

async function start() {
  if (isApiMode()) {
    // Many screens read the university directory synchronously, so load the real one
    // before the first render and swap it into the shared list.
    try {
      const universities = await backend2Api.universities();
      if (universities.length === 0) {
        root.render(<StartupError message="The server has no universities yet. Load demo data with: python scripts/seed_demo.py" />);
        return;
      }
      UNIVERSITIES.splice(0, UNIVERSITIES.length, ...universities);
    } catch (err) {
      root.render(<StartupError message={normalizeApiError(err).message} />);
      return;
    }
  }

  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void start();
