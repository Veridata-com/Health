import { createRoot } from 'react-dom/client';
import '../shared/styles.css';
import '../shared/components.css';
import './landing.css';
import { Landing } from './Landing';
import { applyDocumentLanguage, S } from '../shared/i18n';

applyDocumentLanguage(S.meta.landingTitle);
createRoot(document.getElementById('root')!).render(<Landing />);
