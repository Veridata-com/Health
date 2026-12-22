import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import '../shared/components.css';
import './quiz.css';
import { Quiz } from './Quiz';
import { applyDocumentLanguage, S } from '../shared/i18n';

applyDocumentLanguage(S.meta.quizTitle);
createRoot(document.getElementById('root')!).render(<Quiz />);
