import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works at the site root and in any sub-folder.
export default defineConfig({
  base: './',
  plugins: [react()],
});
