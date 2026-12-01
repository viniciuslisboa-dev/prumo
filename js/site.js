/* =========================================================================
   site.js — Comportamentos comuns a todas as páginas
   - menu do celular
   - linha sob o topo ao rolar
   - aviso de cookies (LGPD)
   - formulário de contato (abre WhatsApp ou e-mail; o site não guarda nada)
   ========================================================================= */
(function () {
  'use strict';

  /* Dados de contato: troque aqui (e nas páginas, com Ctrl+Shift+H) */
  var WHATSAPP = '5598991094467';
  var EMAIL = 'vinicius.lisboa.dev@gmail.com';

  var topo = document.querySelector('.topo');
  if (topo) {
    var marcar = function () { topo.classList.toggle('rolado', window.scrollY > 8); };
    marcar(); window.addEventListener('scroll', marcar, { passive: true });
  }

  var botaoMenu = document.querySelector('.menu-botao');
  var menu = document.querySelector('.menu');
  if (botaoMenu && menu) {
    botaoMenu.addEventListener('click', function () {
      var aberto = menu.classList.toggle('aberto');
      botaoMenu.setAttribute('aria-expanded', aberto ? 'true' : 'false');
      botaoMenu.textContent = aberto ? 'Fechar' : 'Menu';
    });
  }

  /* Aviso de cookies: o site só usa armazenamento essencial do navegador */
  var CHAVE = 'apma.cookies';
  var aviso = document.getElementById('aviso-cookies');
  var jaViu = false;
  try { jaViu = localStorage.getItem(CHAVE) === 'ok'; } catch (e) { /* navegador sem armazenamento */ }
  if (aviso && !jaViu) {
    setTimeout(function () { aviso.hidden = false; requestAnimationFrame(function () { aviso.classList.add('visivel'); }); }, 900);
    aviso.querySelector('[data-ok]').addEventListener('click', function () {
      try { localStorage.setItem(CHAVE, 'ok'); } catch (e) { /* ignora */ }
      aviso.classList.remove('visivel');
      setTimeout(function () { aviso.hidden = true; }, 400);
    });
  }

  /* Formulário de contato */
  var form = document.getElementById('form-contato');
  if (form) {
    var params = new URLSearchParams(location.search);
    var plano = params.get('plano');
    if (plano && form.assunto) {
      var mapa = { avulso: 'Quero o plano Avulso', mensal: 'Quero assinar o plano Mensal', anual: 'Quero assinar o plano Anual', escritorio: 'Plano para escritório' };
      form.assunto.value = mapa[plano] || form.assunto.value;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nome = form.nome.value.trim(), msg = form.mensagem.value.trim();
      var texto = 'Olá! Sou ' + nome + (form.oab.value ? ' (OAB ' + form.oab.value.trim() + ')' : '') + '.\n' +
        form.assunto.value + '\n\n' + msg;
      if (form.canal.value === 'email') {
        location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Prumo: ' + form.assunto.value) + '&body=' + encodeURIComponent(texto);
      } else {
        window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(texto), '_blank', 'noopener');
      }
    });
  }

  var ano = document.querySelectorAll('[data-ano]');
  ano.forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- Página de pagamento ---------- */
  var paineis = document.querySelectorAll('.painel-pix');
  if (paineis.length) {
    var escolhido = new URLSearchParams(location.search).get('plano') || 'mensal';
    if (!document.querySelector('.painel-pix[data-plano="' + escolhido + '"]')) escolhido = 'mensal';
    paineis.forEach(function (p) { p.hidden = p.getAttribute('data-plano') !== escolhido; });
    document.querySelectorAll('.aba-plano').forEach(function (a) {
      if (a.getAttribute('data-aba') === escolhido) a.setAttribute('aria-current', 'page');
    });
    document.querySelectorAll('[data-copiar]').forEach(function (bt) {
      bt.addEventListener('click', function () {
        var campo = bt.parentNode.querySelector('input');
        var pronto = function () { bt.textContent = 'Código copiado'; setTimeout(function () { bt.textContent = 'Copiar código'; }, 2500); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(campo.value).then(pronto, function () { campo.select(); document.execCommand('copy'); pronto(); });
        else { campo.select(); document.execCommand('copy'); pronto(); }
      });
    });
  }

  /* ---------- Conta: link do menu e botão "Já paguei" ---------- */
  var C = window.APMA && window.APMA.conta;
  if (C && C.configurado && C.logado()) {
    document.querySelectorAll('[data-conta-link]').forEach(function (a) { a.textContent = 'Minha conta'; a.href = 'conta.html'; });
  }
  document.querySelectorAll('[data-ja-paguei]').forEach(function (bt) {
    bt.addEventListener('click', async function () {
      var plano = bt.getAttribute('data-ja-paguei');
      var m = bt.closest('li').querySelector('[data-msg-pix]');
      if (!C || !C.configurado) { m.textContent = 'Envie o comprovante pelo WhatsApp para liberarmos o acesso.'; m.className = 'mensagem-form ok'; return; }
      if (!C.logado()) { location.href = 'entrar.html?aba=cadastro&voltar=' + encodeURIComponent('pagamento.html?plano=' + plano); return; }
      bt.disabled = true; m.textContent = 'Registrando...'; m.className = 'mensagem-form';
      try { await C.informarPagamento(plano); m.textContent = 'Recebemos o seu aviso. Envie o comprovante pelo WhatsApp para agilizar. Acompanhe em Minha conta.'; m.className = 'mensagem-form ok'; }
      catch (e) { m.textContent = e.message; m.className = 'mensagem-form erro'; bt.disabled = false; }
    });
  });
})();
