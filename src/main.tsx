import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {IS_STATIC_DEMO} from './lib/demoApi';
import './index.css';

function DemoBanner() {
  return (
    <div
      dir="ltr"
      className="bg-[#101D33] text-white text-center text-xs py-1.5 px-3"
      role="status"
    >
      Demo mode · عرض تجريبي · data is sample-only and not saved — try employer@demo.forssati.ma / Demo@Forssati2026
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <>
    {IS_STATIC_DEMO && <DemoBanner />}
    <App />
  </>,
);
