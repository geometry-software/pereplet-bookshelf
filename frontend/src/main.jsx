import './lib/motionPreference';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import PwaUpdateNotice from './features/pwa/PwaUpdateNotice';
import '../auth.css';
import {restoreAppRoute} from './lib/appRoute';
restoreAppRoute();
createRoot(document.getElementById('root')).render(<StrictMode><App/><PwaUpdateNotice/></StrictMode>);
