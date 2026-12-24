import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' : le site peut être servi depuis n'importe quel dossier (Static Web App, aperçu local).
export default defineConfig({ base: './', plugins: [react()] });
