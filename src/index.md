---
layout: false
templateEngineOverride: njk
---
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#100e24">
  <title>{{ site.name }} — Ночная Варшава</title>
  <link rel="canonical" href="https://{{ site.domain }}/">
  <meta name="description" content="{{ site.description }}">
  <link rel="icon" href="/assets/art/pot.png">
  <link rel="stylesheet" href="/assets/style.css">
</head>
<body>
  <svg width="0" height="0" aria-hidden="true" class="icons" xmlns="http://www.w3.org/2000/svg">
    <symbol id="play" viewBox="0 0 16 16"><path d="M3 1h2v1h2v1h2v2h2v1h2v1h1v2h-1v1h-2v1H9v2H7v1H5v1H3z"/></symbol>
    <symbol id="sound" viewBox="0 0 16 16"><path d="M0 5h3V4h1V3h1V2h2v12H5v-1H4v-1H3v-1H0zm9 0h1v1h1v4h-1v1H9zm2-3h2v1h1v2h1v6h-1v2h-1v1h-2v-2h1v-1h1V5h-1V4h-1z"/></symbol>
    <symbol id="mute" viewBox="0 0 16 16"><path d="M0 5h3V4h1V3h1V2h2v12H5v-1H4v-1H3v-1H0zm9 0h2v2h2V5h2v2h-2v2h2v2h-2V9h-2v2H9V9h2V7H9z"/></symbol>
    <symbol id="full" viewBox="0 0 16 16"><path d="M1 1h6v2H3v4H1zm8 0h6v6h-2V3H9zM1 9h2v4h4v2H1zm12 0h2v6H9v-2h4z"/></symbol>
    <symbol id="exit" viewBox="0 0 16 16"><path d="M5 1h2v6H1V5h4zm4 0h2v4h4v2H9zM1 9h6v6H5v-4H1zm8 0h6v2h-4v4H9z"/></symbol>
    <symbol id="pause" viewBox="0 0 16 16"><path d="M3 2h4v12H3zm6 0h4v12H9z"/></symbol>
    <symbol id="close" viewBox="0 0 16 16"><path d="M2 2h3v2h2v2h2V4h2V2h3v3h-2v2h-2v2h2v2h2v3h-3v-2H9v-2H7v2H5v2H2v-3h2V9h2V7H4V5H2z"/></symbol>
    <symbol id="pin" viewBox="0 0 16 16"><path fill-rule="evenodd" d="M5 0h6v1h2v2h1v6h-2v2h-1v2h-2v2H7v-2H5v-2H4V9H2V3h1V1h2zm1 4v4h4V4z"/></symbol>
    <symbol id="book" viewBox="0 0 16 16">
      <path fill="#d47635" d="M0 4h16v10H9v1H7v-1H0z"/>
      <path fill="#fff2bf" d="M1 2h5v1h1v10H6v-1H1zm14 0h-5v1H9v10h1v-1h5z"/>
      <path fill="#bf8650" d="M2 5h4v1H2zm8 0h4v1h-4zM2 8h4v1H2zm8 0h4v1h-4z"/>
    </symbol>
    <symbol id="bag" viewBox="0 0 16 16">
      <path fill="#fff0b3" d="M5 5V2h1V1h4v1h1v3H9V3H7v2z"/>
      <path fill="#e99646" d="M2 4h12v3h1v8H1V7h1z"/>
      <path fill="#ffcc79" d="M3 4h10v4h-2v1H5V8H3zM2 8h1v5H2z"/>
      <path fill="#96413e" d="M4 10h8v3H4z"/><path fill="#fff0a3" d="M7 8h2v3H7z"/>
    </symbol>
    <symbol id="external" viewBox="0 0 16 16"><path d="M2 2h4v2H3v9h9v-3h2v5H1V2zm6-1h7v7h-2V5h-1v1h-1v1h-1v1H9v1H8v1H6V8h1V7h1V6h1V5h1V4h1V3H8z"/></symbol>
  </svg>
  <main id="stage">
    <div id="landscape" aria-hidden="true">
      <img class="sky" src="/assets/art/warsaw.png" alt="">
      <img class="steam" src="/assets/art/steam.png" alt="">
      <img class="tail" src="/assets/art/scarf.png" alt="">
      <img class="hero" src="/assets/art/hero.png" alt="">
      <div id="fireflies"></div>
      <div class="location"><svg><use href="#pin"/></svg>Варшава</div>
    </div>
    <div id="menu">
      <h1><img src="/assets/art/logo.png" alt="{{ site.name }}"></h1>
      <nav aria-label="Главное меню">
        <button class="menu-btn primary" data-act="start"><svg><use href="#play"/></svg>Начать забег</button>
        <button class="menu-btn" data-act="help"><svg><use href="#book"/></svg>Как играть</button>
        <button class="menu-btn" data-act="shop"><svg><use href="#bag"/></svg>Чайники</button>
      </nav>
    </div>
    <aside id="tools">
      <button class="square" data-act="language"><span>EN</span></button>
      <button class="square" data-act="sound" title="Выключить звук" aria-label="Выключить звук"><svg><use href="#sound"/></svg></button>
      <button class="square" data-act="full" title="На весь экран" aria-label="На весь экран"><svg><use href="#full"/></svg></button>
    </aside>
    <section id="game" aria-label="Забег" hidden>
      <div id="frame">
        <header class="strip">
          <div id="health"></div>
          <div id="room"></div>
          <div class="actions">
            <button id="mini" data-act="map"></button>
            <button class="square" data-act="sound" title="Выключить звук" aria-label="Выключить звук"><svg><use href="#sound"/></svg></button>
            <button class="square" data-act="pause" aria-label="Пауза" title="Пауза (Esc)"><svg><use href="#pause"/></svg></button>
          </div>
        </header>
        <div id="board">
          <canvas id="battle" aria-label="Арена. Движение — WASD или стрелки. Рывок — пробел. Чайник стреляет сам."></canvas>
          <div id="gates"></div>
          <div id="loot"></div>
          <div id="flash"></div>
        </div>
        <div class="strip lower">
          <div id="dash"><i></i><span>Рывок</span></div>
          <div id="hint"></div>
          <div id="boss" hidden><i></i><span>Король накипи</span></div>
        </div>
        <div id="tray"></div>
        <div id="touch">
          <div id="pad" aria-label="Движение"><i></i></div>
          <button id="sprint">Рывок</button>
          <div id="aimPad" aria-label="Стрельба"><i></i></div>
        </div>
      </div>
    </section>
  </main>
  <dialog id="modal" aria-labelledby="heading"></dialog>
  <noscript>Для игры включи JavaScript.</noscript>
  <script type="module" src="/assets/vendor/game.js"></script>
</body>
</html>
