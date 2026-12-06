import { lazy, Suspense, useState } from 'react';
import ControlRoom from './components/ControlRoom';
import { useLiveSource } from './data/live';
import { initialSelection } from './data/source';
import type { Selection } from './data/source';

// Replay is a separate, lazily loaded module: without ?replay= in the URL its code is never fetched.
const ReplayApp = lazy(() => import('./replay/ReplayApp'));

const params = new URLSearchParams(window.location.search);
const replayName = params.get('replay');

function LiveApp() {
  const [sel, setSel] = useState<Selection | null>(initialSelection);
  const source = useLiveSource(sel);
  return <ControlRoom source={source} sel={sel} setSel={setSel} />;
}

export default function App() {
  if (replayName) {
    const speed = Number(params.get('speed')) > 0 ? Number(params.get('speed')) : 1;
    return (
      <Suspense fallback={null}>
        <ReplayApp name={replayName} speed={speed} />
      </Suspense>
    );
  }
  return <LiveApp />;
}
