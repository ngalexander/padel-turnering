import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

// Lager sw.js med listen over filene i bygget, så siden virker uten nett.
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      // Bare latinske bokstaver av skrifttypen trengs i mellomlageret.
      const bygget = Object.keys(bundle).filter((f) => !/\.woff2$/.test(f) || /-latin-(wght|ext-wght)/.test(f));
      const faste = readdirSync('public').filter((f) => !f.startsWith('.'));
      const filer = [...new Set(['./', ...bygget.filter((f) => f !== 'index.html'), ...faste])];
      const innhold = faste.map((f) => readFileSync(`public/${f}`)).concat(Object.values(bundle).map((b) => Buffer.from(b.code ?? b.source ?? '')));
      const versjon = innhold.reduce((h, x) => h.update(x), createHash('sha256')).digest('hex').slice(0, 12);
      const kilde = readFileSync('src/sw.js', 'utf8').replace('__VERSJON__', versjon).replace('__FILER__', JSON.stringify(filer));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: kilde });
    },
  };
}

// GitHub Pages legger siden under /padel-turnering/. Lokalt kjører den på /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/padel-turnering/' : '/',
  plugins: [serviceWorker()],
}));
