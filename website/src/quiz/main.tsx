import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import '../shared/components.css';
import './quiz.css';
import { Quiz } from './Quiz';

createRoot(document.getElementById('root')!).render(<Quiz />);
