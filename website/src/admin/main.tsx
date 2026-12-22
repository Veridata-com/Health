import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import './admin.css';
import { Admin } from './Admin';

createRoot(document.getElementById('root')!).render(<Admin />);
