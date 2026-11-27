import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the build works under any sub-path
  // (e.g. https://<user>.github.io/weather-station/).
  base: './',
});
