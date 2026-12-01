/* =========================================================
   CONTA: login, plano e pagamentos (Supabase, sem biblioteca externa)
   Fala direto com a API do Supabase usando fetch.
   ========================================================= */
(function () {
  'use strict';
  var A = window.APMA = window.APMA || {};
  var CFG = A.SUPABASE || {};
  var URL_ = (CFG.URL || '').replace(/\/+$/, '');
  var CHAVE = CFG.CHAVE || '';
  var configurado = /^https?:\/\//.test(URL_) && CHAVE.length > 20 && CHAVE.indexOf('COLE') < 0;
  var K_SESSAO = 'apma.sessao', K_PERFIL = 'apma.perfil';

  var PRECOS = { avulso: 19.90, mensal: 39.90, anual: 399.00 };
  var NOMES = { avulso: 'Avulso', mensal: 'Mensal', anual: 'Anual', teste: 'Teste grátis', nenhum: 'Sem plano' };

  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function gravar(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } }

  var TRADUCAO = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'Confirme o seu e-mail antes de entrar. Procure a mensagem do Supabase na sua caixa de entrada (e no spam).'],
    [/already registered|already been registered|user_already_exists/i, 'Já existe uma conta com este e-mail. Use "Entrar" ou "Esqueci a senha".'],
    [/password should be at least|weak_password/i, 'A senha precisa ter pelo menos 8 caracteres.'],
    [/rate limit|too many|over_email_send_rate_limit/i, 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'],
    [/unable to validate email|invalid email|email_address_invalid/i, 'Confira o e-mail digitado.'],
    [/failed to fetch|networkerror|load failed/i, 'Sem conexão com o servidor. Verifique a internet e tente de novo.'],
    [/jwt expired|invalid jwt|not authenticated/i, 'Sua sessão expirou. Entre de novo.'],
    [/email address not authorized|email_address_not_authorized|error sending/i, 'Não foi possível enviar o e-mail agora. Fale com a gente pelo WhatsApp (98) 99109-4467 que resolvemos.'],
    [/apenas o administrador/i, 'Apenas o administrador pode fazer isso.']
  ];
  function traduzir(msg) {
    msg = String(msg || 'Erro desconhecido.');
    for (var i = 0; i < TRADUCAO.length; i++) if (TRADUCAO[i][0].test(msg)) return TRADUCAO[i][1];
    return msg;
  }

  async function chamar(caminho, opcoes) {
    opcoes = opcoes || {};
    var cab = { apikey: CHAVE, 'Content-Type': 'application/json' };
    var token = opcoes.token;
    if (token === undefined) { var s = await sessaoValida(); token = s && s.access_token; }
    if (token) cab.Authorization = 'Bearer ' + token;
    var resp;
    try {
      resp = await fetch(URL_ + caminho, { method: opcoes.metodo || 'GET', headers: Object.assign(cab, opcoes.cabecalhos || {}), body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined });
    } catch (e) { throw new Error(traduzir(e.message)); }
    var texto = await resp.text(), json = null;
    try { json = texto ? JSON.parse(texto) : null; } catch (e) { json = texto; }
    if (!resp.ok) {
      var m = json && (json.error_description || json.msg || json.message || json.error_code || json.error) || ('Erro ' + resp.status);
      var err = new Error(traduzir(m)); err.status = resp.status; throw err;
    }
    return json;
  }

  /* ---------------- sessão ---------------- */
  function guardarSessao(j) {
    if (!j || !j.access_token) return null;
    var s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (+j.expires_in || 3600), user: j.user || null };
    gravar(K_SESSAO, s); return s;
  }
  var renovando = null;
  async function sessaoValida() {
    var s = ler(K_SESSAO);
    if (!s) return null;
    if (s.expires_at - 60 > Date.now() / 1000) return s;
    if (!renovando) renovando = (async function () {
      try {
        var j = await chamar('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.refresh_token }, token: null });
        return guardarSessao(j);
      } catch (e) { if (e.status === 400 || e.status === 401) { gravar(K_SESSAO, null); gravar(K_PERFIL, null); } return null; }
      finally { setTimeout(function () { renovando = null; }, 0); }
    })();
    return renovando;
  }
  function lerHashDeRetorno() {
    // Links do e-mail (confirmação de cadastro e troca de senha) voltam com o token no endereço
    if (!location.hash || location.hash.indexOf('access_token=') < 0) return null;
    var p = new URLSearchParams(location.hash.slice(1));
    var s = guardarSessao({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), expires_at: +p.get('expires_at') || 0 });
    history.replaceState(null, '', location.pathname + location.search);
    return { tipo: p.get('type'), sessao: s };
  }
  function hojeIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* ---------------- situação do plano ---------------- */
  function situacao(p) {
    if (!configurado) return { logado: true, ativo: true, creditos: 0, demo: true, texto: 'Modo demonstração' };
    if (!p) return { logado: false, ativo: false, creditos: 0, texto: 'Sem login' };
    var ativo = !!(p.acesso_ate && p.acesso_ate >= hojeIso());
    var creditos = p.creditos || 0;
    var texto = ativo ? (p.plano === 'teste' ? 'Teste grátis até ' : 'Plano ativo até ') + p.acesso_ate.split('-').reverse().join('/') :
      creditos > 0 ? creditos + (creditos === 1 ? ' relatório avulso disponível' : ' relatórios avulsos disponíveis') : 'Nenhum plano ativo';
    return { logado: true, ativo: ativo, creditos: creditos, podeCalcular: ativo || creditos > 0, admin: !!p.admin, texto: texto, perfil: p };
  }

  var conta = {
    configurado: configurado,
    precos: PRECOS,
    nomes: NOMES,
    traduzir: traduzir,
    lerHashDeRetorno: lerHashDeRetorno,
    logado: function () { return !configurado || !!ler(K_SESSAO); },
    perfilEmCache: function () { return ler(K_PERFIL); },

    cadastrar: async function (d) {
      var redir = location.origin && location.origin !== 'null' ? '?redirect_to=' + encodeURIComponent(location.origin + '/entrar.html') : '';
      var j = await chamar('/auth/v1/signup' + redir, { metodo: 'POST', token: null, corpo: { email: d.email, password: d.senha, data: { nome: d.nome, oab: d.oab || '', telefone: d.telefone || '' } } });
      var s = guardarSessao(j && j.access_token ? j : (j && j.session));
      return { precisaConfirmar: !s };
    },
    entrar: async function (email, senha) {
      var j = await chamar('/auth/v1/token?grant_type=password', { metodo: 'POST', token: null, corpo: { email: email, password: senha } });
      guardarSessao(j); gravar(K_PERFIL, null);
      return conta.perfil(true);
    },
    sair: async function () {
      var s = ler(K_SESSAO);
      gravar(K_SESSAO, null); gravar(K_PERFIL, null);
      if (s && configurado) { try { await chamar('/auth/v1/logout', { metodo: 'POST', token: s.access_token }); } catch (e) { /* já saiu localmente */ } }
    },
    recuperarSenha: async function (email) {
      var redir = location.origin && location.origin !== 'null' ? '?redirect_to=' + encodeURIComponent(location.origin + '/entrar.html') : '';
      await chamar('/auth/v1/recover' + redir, { metodo: 'POST', token: null, corpo: { email: email } });
    },
    trocarSenha: async function (nova) {
      await chamar('/auth/v1/user', { metodo: 'PUT', corpo: { password: nova } });
    },
    perfil: async function (forcar) {
      if (!configurado) return null;
      var s = await sessaoValida();
      if (!s) { gravar(K_PERFIL, null); return null; }
      var c = ler(K_PERFIL);
      if (c && !forcar && c._lido && Date.now() - c._lido < 5 * 60 * 1000) return c;
      var uid = s.user && s.user.id;
      if (!uid) { var u = await chamar('/auth/v1/user'); uid = u.id; s.user = u; gravar(K_SESSAO, s); }
      var lista = await chamar('/rest/v1/perfis?select=*&id=eq.' + uid);
      var p = lista && lista[0] || null;
      if (p) { p._lido = Date.now(); gravar(K_PERFIL, p); }
      return p;
    },
    situacao: async function (forcar) {
      if (!configurado) return situacao(null);
      try { return situacao(await conta.perfil(forcar)); }
      catch (e) { var c = ler(K_PERFIL); return c ? situacao(c) : situacao(null); }
    },
    atualizarPerfil: async function (d) {
      var p = await conta.perfil(true);
      await chamar('/rest/v1/perfis?id=eq.' + p.id, { metodo: 'PATCH', corpo: { nome: d.nome, oab: d.oab, telefone: d.telefone }, cabecalhos: { Prefer: 'return=minimal' } });
      return conta.perfil(true);
    },
    pagamentos: async function () {
      return chamar('/rest/v1/pagamentos?select=*&order=criado_em.desc');
    },
    informarPagamento: async function (plano) {
      return chamar('/rest/v1/rpc/informar_pagamento', { metodo: 'POST', corpo: { p_plano: plano } });
    },
    usarCredito: async function () {
      if (!configurado) return true;
      var ok = await chamar('/rest/v1/rpc/usar_credito', { metodo: 'POST', corpo: {} });
      await conta.perfil(true);
      return ok === true;
    },

    /* ---------- administração (só para perfis com admin = true) ---------- */
    admin: {
      pagamentos: function (status) {
        return chamar('/rest/v1/pagamentos?select=*,perfis(nome,email,oab,telefone)&order=criado_em.desc' + (status ? '&status=eq.' + status : '') + '&limit=200');
      },
      usuarios: function () { return chamar('/rest/v1/perfis?select=*&order=criado_em.desc&limit=500'); },
      aprovar: function (id) { return chamar('/rest/v1/rpc/aprovar_pagamento', { metodo: 'POST', corpo: { p_id: id } }); },
      recusar: function (id) { return chamar('/rest/v1/rpc/recusar_pagamento', { metodo: 'POST', corpo: { p_id: id } }); },
      liberar: function (usuario, dias, creditos) { return chamar('/rest/v1/rpc/liberar_acesso', { metodo: 'POST', corpo: { p_usuario: usuario, p_dias: dias || 0, p_creditos: creditos || 0 } }); }
    }
  };
  A.conta = conta;
  if (!configurado && window.console) console.info('Prumo: Supabase não configurado (js/supabase-config.js). Rodando em modo demonstração.');
})();
