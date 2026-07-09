import { createRoot } from 'react-dom/client';
import './styles/global.css';
import './styles/components.css';
import App from './App';

// Tidy opens in its light blush theme (dark available via the You screen toggle).
document.documentElement.dataset.theme = 'light';

createRoot(document.getElementById('root')!).render(<App />);
