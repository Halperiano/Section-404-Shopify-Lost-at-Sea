import { createRoot } from 'react-dom/client';
import { SankApp } from './SankApp';
import { installFonts } from '../styles/fonts';
import './sank.css';
import './mac.css';

installFonts();

const root = document.querySelector('.lost-at-sea-root');

if (root) {
  createRoot(root).render(<SankApp />);
}
