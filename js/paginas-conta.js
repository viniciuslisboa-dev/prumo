/* Páginas Entrar, Minha conta e Administração */
(function () {
  'use strict';
  var C = window.APMA && window.APMA.conta;
  if (!C) return;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function data(iso) { if (!iso) return '—'; var d = new Date(iso); return isNaN(d) ? iso.split('-').reverse().join('/') : d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function moeda(v) { return 'R$ ' + Number(v).toFixed(2).replace('.', ','); }
  function msg(el, texto, tipo) { if (!el) return; el.textContent = texto || ''; el.className = 'mensagem-form' + (tipo ? ' ' + tipo : ''); }
  function ocupado(form, sim) { $$('button, input', form).forEach(function (b) { b.disabled = sim; }); }
  var STATUS = { pendente: 'Aguardando confirmação', aprovado: 'Aprovado', recusado: 'Recusado' };
  var voltar = new URLSearchParams(location.search).get('voltar');
  if (voltar && !/^[a-z0-9-]+\.html(\?[a-z0-9=&_-]*)?$/i.test(voltar)) voltar = null; // só páginas do próprio site

  /* ================= ENTRAR ================= */
  if ($('#form-entrar')) {
    var aviso = $('#msg-conta');
    var abrir = function (aba) {
      $$('[data-painel]').forEach(function (f) { f.hidden = f.dataset.painel !== aba; });
      $$('.abas-conta [data-aba]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.aba === aba ? 'true' : 'false'); });
      $('.abas-conta').hidden = aba === 'nova-senha' || aba === 'recuperar';
      msg(aviso, '');
      var campo = $('[data-painel="' + aba + '"] input'); if (campo) campo.focus();
    };
    $$('[data-aba]').forEach(function (b) { b.addEventListener('click', function () { abrir(b.dataset.aba); }); });
    if (!C.configurado) $('#aviso-demo').hidden = false;
    var depois = function () { location.href = voltar || 'conta.html'; };

    var retorno = C.lerHashDeRetorno();
    if (retorno && retorno.tipo === 'recovery') abrir('nova-senha');
    else if (retorno && retorno.sessao) { msg(aviso, 'E-mail confirmado. Entrando...', 'ok'); setTimeout(depois, 800); }
    else if (new URLSearchParams(location.search).get('aba') === 'cadastro') abrir('cadastro');
    else if (C.configurado && C.logado()) { C.perfil().then(function (p) { if (p) depois(); }).catch(function () {}); }

    $('#form-entrar').addEventListener('submit', async function (e) {
      e.preventDefault(); var f = e.target;
      if (!f.email.value || !f.senha.value) return msg(aviso, 'Preencha e-mail e senha.', 'erro');
      if (!C.configurado) return msg(aviso, 'Modo demonstração: o login será ativado quando o Supabase for configurado.', 'erro');
      ocupado(f, true); msg(aviso, 'Entrando...');
      try { await C.entrar(f.email.value.trim(), f.senha.value); depois(); }
      catch (err) { msg(aviso, err.message, 'erro'); }
      finally { ocupado(f, false); }
    });
    $('#form-cadastro').addEventListener('submit', async function (e) {
      e.preventDefault(); var f = e.target;
      if (!f.nome.value.trim() || !f.email.value.trim()) return msg(aviso, 'Preencha nome e e-mail.', 'erro');
      if (f.senha.value.length < 8) return msg(aviso, 'A senha precisa ter pelo menos 8 caracteres.', 'erro');
      if (!f.aceite.checked) return msg(aviso, 'Para criar a conta, aceite os Termos de uso e a Política de privacidade.', 'erro');
      if (!C.configurado) return msg(aviso, 'Modo demonstração: o cadastro será ativado quando o Supabase for configurado.', 'erro');
      ocupado(f, true); msg(aviso, 'Criando a conta...');
      try {
        var r = await C.cadastrar({ nome: f.nome.value.trim(), email: f.email.value.trim(), senha: f.senha.value, oab: f.oab.value.trim(), telefone: f.telefone.value.trim() });
        if (r.precisaConfirmar) { f.reset(); msg(aviso, 'Conta criada! Enviamos um link para o seu e-mail. Clique nele para ativar a conta (veja também o spam).', 'ok'); }
        else depois();
      } catch (err) { msg(aviso, err.message, 'erro'); }
      finally { ocupado(f, false); }
    });
    $('#form-recuperar').addEventListener('submit', async function (e) {
      e.preventDefault(); var f = e.target;
      if (!f.email.value.trim()) return msg(aviso, 'Digite o seu e-mail.', 'erro');
      ocupado(f, true);
      try { await C.recuperarSenha(f.email.value.trim()); msg(aviso, 'Se existir uma conta com este e-mail, o link chega em alguns minutos.', 'ok'); }
      catch (err) { msg(aviso, err.message, 'erro'); }
      finally { ocupado(f, false); }
    });
    $('#form-nova-senha').addEventListener('submit', async function (e) {
      e.preventDefault(); var f = e.target;
      if (f.senha.value.length < 8) return msg(aviso, 'A senha precisa ter pelo menos 8 caracteres.', 'erro');
      ocupado(f, true);
      try { await C.trocarSenha(f.senha.value); msg(aviso, 'Senha alterada. Entrando...', 'ok'); setTimeout(depois, 800); }
      catch (err) { msg(aviso, err.message, 'erro'); }
      finally { ocupado(f, false); }
    });
  }

  /* ================= MINHA CONTA ================= */
  function tabelaPagamentos(lista, admin) {
    if (!lista || !lista.length) return '<p class="discreto">Nenhum pagamento ' + (admin ? 'nesta lista.' : 'informado ainda.') + '</p>';
    return '<div class="tabela-rolagem"><table class="tabela-conta"><thead><tr>' + (admin ? '<th>Cliente</th>' : '') +
      '<th>Data</th><th>Plano</th><th>Valor</th><th>Situação</th>' + (admin ? '<th></th>' : '') + '</tr></thead><tbody>' +
      lista.map(function (p) {
        var cli = admin ? '<td><b>' + esc(p.perfis && p.perfis.nome || '—') + '</b><br><small>' + esc(p.perfis && p.perfis.email || '') + (p.perfis && p.perfis.telefone ? ' · ' + esc(p.perfis.telefone) : '') + '</small></td>' : '';
        var acoes = admin ? '<td><div class="acoes-linha">' + (p.status === 'pendente' ? '<button class="botao bronze pequeno" data-aprovar="' + p.id + '">Aprovar</button><button class="botao secundario pequeno" data-recusar="' + p.id + '">Recusar</button>' : '') + '</div></td>' : '';
        return '<tr>' + cli + '<td>' + data(p.criado_em) + '</td><td>' + esc(C.nomes[p.plano] || p.plano) + '</td><td>' + moeda(p.valor) + '</td><td><span class="selo-status ' + p.status + '">' + STATUS[p.status] + '</span></td>' + acoes + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  if ($('#conta-conteudo')) {
    (async function () {
      if (!C.configurado) { $('#conta-carregando').innerHTML = '<div class="aviso"><p>Modo demonstração: a área da conta será ativada quando o Supabase for configurado.</p></div>'; return; }
      var p;
      try { p = await C.perfil(true); } catch (e) { p = null; }
      if (!p) { location.href = 'entrar.html?voltar=conta.html'; return; }
      var s = await C.situacao();
      $('#c-situacao').textContent = s.texto;
      $('#c-detalhe').textContent = s.ativo ? 'Cálculos e relatórios ilimitados.' : s.creditos > 0 ? 'Cada relatório em PDF usa 1 crédito.' : 'Escolha um plano para calcular os seus casos.';
      var f = $('#form-perfil');
      f.nome.value = p.nome || ''; f.email.value = p.email || ''; f.oab.value = p.oab || ''; f.telefone.value = p.telefone || '';
      if (p.admin) $('#link-admin').hidden = false;
      try { $('#c-pagamentos').innerHTML = tabelaPagamentos(await C.pagamentos(), false); } catch (e) { $('#c-pagamentos').innerHTML = '<p class="erro">' + esc(e.message) + '</p>'; }
      $('#conta-carregando').hidden = true; $('#conta-conteudo').hidden = false;
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); ocupado(f, true);
        try { await C.atualizarPerfil({ nome: f.nome.value.trim(), oab: f.oab.value.trim(), telefone: f.telefone.value.trim() }); msg($('#msg-perfil'), 'Dados salvos.', 'ok'); }
        catch (err) { msg($('#msg-perfil'), err.message, 'erro'); }
        finally { ocupado(f, false); f.email.disabled = true; }
      });
      $('#bt-sair').addEventListener('click', async function () { await C.sair(); location.href = 'index.html'; });
    })();
  }

  /* ================= ADMINISTRAÇÃO ================= */
  if ($('#adm-conteudo')) {
    var filtro = 'pendente';
    var carregar = async function () {
      var m = $('#msg-adm');
      try {
        $('#adm-pagamentos').innerHTML = tabelaPagamentos(await C.admin.pagamentos(filtro), true);
        var us = await C.admin.usuarios();
        var hoje = new Date().toISOString().slice(0, 10);
        $('#adm-usuarios').innerHTML = '<div class="tabela-rolagem"><table class="tabela-conta"><thead><tr><th>Cliente</th><th>OAB</th><th>Plano</th><th>Acesso até</th><th>Créditos</th><th>Cortesia</th></tr></thead><tbody>' +
          us.map(function (u) {
            var ativo = u.acesso_ate && u.acesso_ate >= hoje;
            return '<tr><td><b>' + esc(u.nome || '—') + '</b>' + (u.admin ? ' <span class="selo-status aprovado">admin</span>' : '') + '<br><small>' + esc(u.email) + (u.telefone ? ' · ' + esc(u.telefone) : '') + '</small></td><td>' + esc(u.oab || '—') + '</td><td>' + esc(C.nomes[u.plano] || u.plano) + '</td><td>' +
              (u.acesso_ate ? '<span class="selo-status ' + (ativo ? 'aprovado' : 'recusado') + '">' + u.acesso_ate.split('-').reverse().join('/') + '</span>' : '—') + '</td><td>' + (u.creditos || 0) + '</td>' +
              '<td><div class="acoes-linha"><button class="botao discreto pequeno" data-dias="' + u.id + '">+7 dias</button><button class="botao discreto pequeno" data-cred="' + u.id + '">+1 relatório</button></div></td></tr>';
          }).join('') + '</tbody></table></div>';
        msg(m, '');
      } catch (e) { msg(m, e.message, 'erro'); }
    };
    (async function () {
      var p = null;
      if (C.configurado) { try { p = await C.perfil(true); } catch (e) { p = null; } }
      if (!p || !p.admin) { $('#adm-bloqueio').hidden = false; return; }
      $('#adm-conteudo').hidden = false;
      carregar();
    })();
    $$('[data-filtro]').forEach(function (b) {
      b.addEventListener('click', function () {
        filtro = b.dataset.filtro;
        $$('[data-filtro]').forEach(function (x) { var on = x === b; x.setAttribute('aria-pressed', on); x.classList.toggle('secundario', !on); });
        carregar();
      });
    });
    $('#adm-atualizar').addEventListener('click', carregar);
    document.addEventListener('click', async function (e) {
      var b = e.target.closest('[data-aprovar],[data-recusar],[data-dias],[data-cred]'); if (!b) return;
      var m = $('#msg-adm');
      try {
        if (b.dataset.aprovar) { if (!confirmar(b, 'Confirmar: o Pix caiu na conta?')) return; await C.admin.aprovar(+b.dataset.aprovar); msg(m, 'Pagamento aprovado e plano liberado.', 'ok'); }
        else if (b.dataset.recusar) { if (!confirmar(b, 'Recusar este pagamento?')) return; await C.admin.recusar(+b.dataset.recusar); msg(m, 'Pagamento recusado.', 'ok'); }
        else if (b.dataset.dias) { await C.admin.liberar(b.dataset.dias, 7, 0); msg(m, '7 dias liberados.', 'ok'); }
        else if (b.dataset.cred) { await C.admin.liberar(b.dataset.cred, 0, 1); msg(m, '1 relatório liberado.', 'ok'); }
        carregar();
      } catch (err) { msg(m, err.message, 'erro'); }
    });
  }
  // Confirmação em dois cliques (sem janela de alerta do navegador)
  function confirmar(b, texto) {
    if (b.dataset.confirmando) return true;
    var original = b.textContent; b.dataset.confirmando = '1'; b.textContent = 'Clique de novo';
    msg($('#msg-adm'), texto);
    setTimeout(function () { delete b.dataset.confirmando; b.textContent = original; }, 4000);
    return false;
  }
})();
