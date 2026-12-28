import '../lib/harmony-startup';
import { createRoot } from 'react-dom/client';
import VoltLogApp from '../components/voltlog-app';
import '../app/globals.css';
createRoot(document.getElementById('root')!).render(<VoltLogApp />);
