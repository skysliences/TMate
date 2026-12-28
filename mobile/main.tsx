import { createRoot } from 'react-dom/client';
import VoltLogApp from '../components/voltlog-app';
import '../app/globals.css';
import '../lib/vivo-startup';

createRoot(document.getElementById('root')!).render(<VoltLogApp />);
