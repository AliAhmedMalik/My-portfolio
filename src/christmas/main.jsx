import { createRoot } from 'react-dom/client';
import '@fontsource/almendra/latin-700.css';
import '@fontsource/almendra/latin-ext-700.css';
import '@fontsource-variable/alegreya/wght.css';
import './christmas.css';
import App from './App';

// Fetch the 3D engine on its own, without waiting for the interface to render.
const engine = import('./world');
engine.catch(() => {}); // App shows the simple version if this fails

createRoot(document.getElementById('root')).render(<App engine={engine} />);
