import { defineConfig } from 'vite';

// GitHub Pages legger siden under /padel-turnering/. Lokalt kjører den på /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/padel-turnering/' : '/',
}));
