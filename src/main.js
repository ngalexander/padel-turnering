import { ping } from './logic/ping.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <header class="topp">
    <span class="ball" aria-hidden="true"></span>
    <h1>Padel med gjengen</h1>
  </header>
  <main class="innhold">
    <section class="kort">
      <h2>Ny turnering</h2>
      <p>Her kommer oppsettet: navn, baner, poeng og format.</p>
      <p class="liten">Status: ${ping()}</p>
    </section>
  </main>
`;
