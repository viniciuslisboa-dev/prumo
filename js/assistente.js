/* =========================================================================
   assistente.js — Sofia, a assistente do Prumo

   Uma coruja discreta no canto da tela que explica onde clicar e o que
   fazer em cada etapa. Pode ser minimizada, e o usuário pode desligar as
   dicas automáticas (a escolha fica salva no navegador).

   Uso pelas outras partes do sistema:
     APMA.assistente.dizer([{ texto: '...', alvo: '#campo' }, ...])
     APMA.assistente.ocultar()
   ========================================================================= */
(function (A) {
  'use strict';

  var CHAVE = 'apma.sofia';
  var CORUJA =
    '<svg viewBox="0 0 64 64" aria-hidden="true">' +
    '<path d="M14 23L17 9l9 8q6-2 12 0l9-8 3 14q5 12 1 23-5 12-19 12T13 46q-4-11 1-23Z" fill="#1F1B16"/>' +
    '<circle cx="24.5" cy="30" r="9.2" fill="#F5F0E6"/><circle cx="39.5" cy="30" r="9.2" fill="#F5F0E6"/>' +
    '<circle cx="24.5" cy="30" r="5.6" fill="none" stroke="#96692E" stroke-width="1.3"/><circle cx="39.5" cy="30" r="5.6" fill="none" stroke="#96692E" stroke-width="1.3"/>' +
    '<circle cx="24.5" cy="30" r="3.6" fill="#1F1B16"/><circle cx="39.5" cy="30" r="3.6" fill="#1F1B16"/>' +
    '<circle cx="25.7" cy="28.8" r="1.1" fill="#fff"/><circle cx="40.7" cy="28.8" r="1.1" fill="#fff"/>' +
    '<ellipse class="palpebra" cx="24.5" cy="30" rx="6.6" ry="6.6" fill="#F5F0E6"/><ellipse class="palpebra" cx="39.5" cy="30" rx="6.6" ry="6.6" fill="#F5F0E6"/>' +
    '<path d="M32 34.5l-3 4.5 3 3.2 3-3.2Z" fill="#B88A45"/>' +
    '<path d="M24 47q2 2 4 0M30 50q2 2 4 0M36 47q2 2 4 0" fill="none" stroke="#6E6252" stroke-width="1.1" stroke-linecap="round"/>' +
    '</svg>';

  var raiz, balao, texto, acoes, fila = [], indice = 0;

  function silenciada() { try { return localStorage.getItem(CHAVE) === 'off'; } catch (e) { return false; } }
  function silenciar(v) { try { v ? localStorage.setItem(CHAVE, 'off') : localStorage.removeItem(CHAVE); } catch (e) { /* ignora */ } }

  function montar() {
    if (raiz) return;
    raiz = document.createElement('div');
    raiz.className = 'sofia';
    raiz.innerHTML =
      '<div class="sofia-balao" role="dialog" aria-live="polite" aria-label="Dica da Sofia" hidden>' +
        '<div class="nome"><b>Sofia</b><span>Assistente do Prumo</span></div>' +
        '<p></p><div class="acoes"></div></div>' +
      '<button class="sofia-avatar" type="button" aria-label="Abrir as dicas da Sofia, assistente do Prumo" aria-expanded="false">' + CORUJA + '</button>';
    document.body.appendChild(raiz);
    balao = raiz.querySelector('.sofia-balao');
    texto = balao.querySelector('p');
    acoes = balao.querySelector('.acoes');
    raiz.querySelector('.sofia-avatar').addEventListener('click', function () {
      if (balao.hidden) {
        if (!fila.length) fila = [{ texto: 'Estou por aqui. Clique em mim sempre que quiser uma dica sobre a tela em que você está.' }];
        mostrarAtual(true);
      } else { ocultar(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !balao.hidden) ocultar(); });
  }

  function botao(rotulo, classe, fn) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'botao pequeno ' + classe; b.textContent = rotulo;
    b.addEventListener('click', fn);
    acoes.appendChild(b);
  }

  function destacar(sel) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('sofia-foco'); void el.offsetWidth; el.classList.add('sofia-foco');
    setTimeout(function () { el.classList.remove('sofia-foco'); }, 2600);
    var foco = el.matches('input,select,textarea,button,a') ? el : el.querySelector('input,select,textarea,button');
    if (foco) setTimeout(function () { foco.focus({ preventScroll: true }); }, 450);
  }

  function mostrarAtual(manual) {
    var d = fila[indice]; if (!d) return;
    texto.textContent = d.texto;
    acoes.innerHTML = '';
    if (d.alvo && document.querySelector(d.alvo)) botao('Mostrar onde', 'bronze', function () { destacar(d.alvo); });
    if (d.acao) botao(d.acao.rotulo, d.alvo ? 'secundario' : 'bronze', d.acao.fn);
    if (indice < fila.length - 1) botao('Próxima dica', 'secundario', function () { indice++; mostrarAtual(true); });
    botao(manual ? 'Fechar' : 'Agora não', 'discreto', ocultar);
    if (!silenciada()) botao('Desligar dicas automáticas', 'discreto', function () { silenciar(true); ocultar(); });
    else botao('Ligar dicas automáticas', 'discreto', function () { silenciar(false); mostrarAtual(true); });
    balao.hidden = false;
    raiz.querySelector('.sofia-avatar').setAttribute('aria-expanded', 'true');
    raiz.classList.remove('falando'); void raiz.offsetWidth; raiz.classList.add('falando');
  }

  function ocultar() {
    if (!balao) return;
    balao.hidden = true;
    raiz.querySelector('.sofia-avatar').setAttribute('aria-expanded', 'false');
  }

  /**
   * Mostra uma sequência de dicas. Se as dicas automáticas estiverem
   * desligadas, guarda as dicas para quando o usuário clicar na coruja.
   */
  function dizer(lista, forcar) {
    montar();
    fila = lista; indice = 0;
    if (silenciada() && !forcar) { ocultar(); return; }
    mostrarAtual(false);
  }

  A.assistente = { dizer: dizer, ocultar: ocultar, destacar: destacar, montar: montar };

  /* Página inicial: boas-vindas uma vez por visita */
  document.addEventListener('DOMContentLoaded', function () {
    montar();
    if (document.body.dataset.pagina === 'inicio') {
      var vista = false;
      try { vista = sessionStorage.getItem('apma.sofia.ola') === '1'; } catch (e) { /* ignora */ }
      if (!vista) setTimeout(function () {
        try { sessionStorage.setItem('apma.sofia.ola', '1'); } catch (e) { /* ignora */ }
        dizer([
          { texto: 'Olá, eu sou a Sofia. Vou acompanhar você no simulador. Quer ver primeiro um cálculo pronto, com dados fictícios?',
            acao: { rotulo: 'Ver o exemplo', fn: function () { location.href = 'simulador.html?exemplo=1'; } } },
          { texto: 'No simulador, eu indico o campo certo em cada etapa e explico o resultado. Você pode me desligar a qualquer momento.' }
        ]);
      }, 4500);
    }
  });
})(window.APMA = window.APMA || {});
