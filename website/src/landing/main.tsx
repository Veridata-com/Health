import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import '../shared/components.css';
import './landing.css';
import { Landing } from './Landing';

createRoot(document.getElementById('root')!).render(<Landing />);
