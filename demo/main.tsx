import { createRoot } from 'react-dom/client';
import OmniaApp from '../components/OmniaApp';
import { preview } from './preview';
import '../app/globals.css';
import './preview.css';

createRoot(document.querySelector('#root')!).render(<OmniaApp demo={preview} />);
