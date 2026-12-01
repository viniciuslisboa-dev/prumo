/* =========================================================================
   simulador.js — Liga a tela (simulador.html) ao motor de cálculo.

   Fluxo:
   1. O usuário preenche os campos; tudo vai para o objeto "dados".
   2. Ao abrir a etapa "Resultado", chamamos APMA.regras.analisar(dados).
   3. O resultado é desenhado em #resultado e pode virar relatório em PDF.

   O rascunho é salvo sozinho no navegador a cada alteração, para não perder
   nada se a página for fechada.
   ========================================================================= */
(function (A) {
  'use strict';
  var D = A.datas, R = A.regras, Tb = A.tabelas;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var RASCUNHO = 'apma.rascunho', ESCRITORIO = 'apma.escritorio';
  var casoAtual = null;          // id do caso aberto (para "Salvar" sobrescrever)
  var ultimoResultado = null;

  /* ---------- verbas sugeridas (mapa mental do Estatuto + LC 73, art. 13) ---------- */
  function verbasPadrao() {
    return [
      { nome: 'Vencimento ou subsídio', valor: '', entra: true },
      { nome: 'Adicional por tempo de serviço (Estatuto, art. 94)', valor: '', entra: true },
      { nome: 'Gratificação de natureza técnica ou de produtividade (arts. 87 e 88)', valor: '', entra: true },
      { nome: 'Gratificação de cargo em comissão ou função gratificada', valor: '', entra: false },
      { nome: 'Insalubridade, periculosidade, noturno ou horas extras', valor: '', entra: false }
    ];
  }

  function vinculoVazio(atual) {
    return { descricao: '', inicio: '', fim: '', regime: 'RPPS-MA', servicoPublico: true, efetivo: true,
      cargoAtual: !!atual, carreiraAtual: false, magisterio: false, especial: false, acs: false, diasDescontar: 0 };
  }

  var dados = novoDados();
  function novoDados() {
    return { nome: '', matricula: '', sexo: '', nascimento: '', dataSimulacao: D.hoje(), cargo: '', orgao: 'executivo',
      professor: false, acs: false, ingressoManual: '', vinculos: [vinculoVazio(true)], verbas: verbasPadrao(),
      promocaoRecente: '', contribuicaoMensal: '', historicoTexto: '' };
  }

  /* ---------- utilidades de tela ---------- */
  function avisar(msg) {
    var n = $('#notificacao'); n.textContent = msg; n.classList.add('visivel');
    clearTimeout(avisar._t); avisar._t = setTimeout(function () { n.classList.remove('visivel'); }, 2600);
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function guardarRascunho() { try { localStorage.setItem(RASCUNHO, JSON.stringify(dados)); } catch (e) { /* ignora */ } }

  /* ---------- etapa 1: campos simples ---------- */
  var CAMPOS = { nome: 'f-nome', matricula: 'f-matricula', sexo: 'f-sexo', nascimento: 'f-nascimento', dataSimulacao: 'f-data',
    cargo: 'f-cargo', orgao: 'f-orgao', ingressoManual: 'f-ingresso', promocaoRecente: 'f-promocao',
    contribuicaoMensal: 'f-contribuicao', historicoTexto: 'f-historico' };

  function preencherCampos() {
    Object.keys(CAMPOS).forEach(function (k) { $('#' + CAMPOS[k]).value = dados[k] || ''; });
    $('#f-professor').checked = !!dados.professor;
    $('#f-acs').checked = !!dados.acs;
    if (!dados.dataSimulacao) $('#f-data').value = D.hoje();
    desenharVinculos(); desenharVerbas(); atualizarHistoricoInfo(); atualizarLateral();
  }

  Object.keys(CAMPOS).forEach(function (k) {
    $('#' + CAMPOS[k]).addEventListener('input', function (e) {
      dados[k] = e.target.value;
      if (k === 'historicoTexto') atualizarHistoricoInfo();
      atualizarLateral(); guardarRascunho();
    });
  });
  $('#f-professor').addEventListener('change', function (e) { dados.professor = e.target.checked; guardarRascunho(); });
  $('#f-acs').addEventListener('change', function (e) { dados.acs = e.target.checked; desenharVinculos(); guardarRascunho(); });

  /* ---------- etapa 2: vínculos ---------- */
  var MARCADORES = [
    ['servicoPublico', 'Conta como serviço público'],
    ['efetivo', 'Cargo efetivo (concurso)'],
    ['cargoAtual', 'É o cargo em que vai se aposentar'],
    ['carreiraAtual', 'Outro cargo da mesma carreira'],
    ['magisterio', 'Magistério na educação básica'],
    ['especial', 'Insalubre (agentes nocivos)'],
    ['acs', 'Atividade de agente comunitário ou de endemias']
  ];

  function desenharVinculos() {
    var cx = $('#lista-vinculos');
    cx.innerHTML = '';
    dados.vinculos.forEach(function (v, i) {
      var el = document.createElement('div');
      el.className = 'vinculo';
      el.innerHTML =
        '<div class="vinculo-cabeca"><b>Vínculo ' + (i + 1) + (v.descricao ? ': ' + esc(v.descricao) : '') + '</b>' +
        '<button class="botao perigo pequeno" type="button" data-remover>Remover</button></div>' +
        '<div class="vinculo-corpo"><div class="grade">' +
        '<label class="campo c-6"><span>Descrição</span><input type="text" data-k="descricao" value="' + esc(v.descricao) + '" placeholder="Ex.: Professor — SEDUC"></label>' +
        '<label class="campo c-3"><span>Início</span><input type="date" data-k="inicio" value="' + esc(v.inicio) + '"></label>' +
        '<label class="campo c-3"><span>Fim</span><input type="date" data-k="fim" value="' + esc(v.fim) + '"><span class="ajuda">Em branco se ainda trabalha nele.</span></label>' +
        '<label class="campo c-6"><span>Regime de previdência</span><select data-k="regime">' +
        ['RPPS-MA', 'Outro RPPS', 'INSS'].map(function (o) { return '<option' + (v.regime === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="campo c-6"><span>Dias a descontar</span><input type="number" min="0" data-k="diasDescontar" value="' + esc(v.diasDescontar || 0) + '">' +
        '<span class="ajuda">Faltas, licenças sem vencimento e suspensões (Estatuto, art. 151, § 2º).</span></label>' +
        '</div><div class="marcadores">' +
        MARCADORES.filter(function (m) { return m[0] !== 'acs' || dados.acs; }).map(function (m) {
          return '<label class="marcador"><input type="checkbox" data-k="' + m[0] + '"' + (v[m[0]] ? ' checked' : '') + '><span>' + m[1] + '</span></label>';
        }).join('') + '</div></div>';

      $$('[data-k]', el).forEach(function (inp) {
        inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', function () {
          var k = inp.dataset.k;
          v[k] = inp.type === 'checkbox' ? inp.checked : inp.value;
          if (k === 'cargoAtual' && inp.checked) {
            dados.vinculos.forEach(function (o) { if (o !== v) o.cargoAtual = false; });
            desenharVinculos();
          }
          if (k === 'regime' && inp.value === 'INSS') { v.servicoPublico = false; v.efetivo = false; v.cargoAtual = false; desenharVinculos(); }
          if (k === 'descricao') $('.vinculo-cabeca b', el).textContent = 'Vínculo ' + (i + 1) + (v.descricao ? ': ' + v.descricao : '');
          atualizarResumoTempo(); atualizarLateral(); guardarRascunho();
        });
      });
      $('[data-remover]', el).addEventListener('click', function () {
        dados.vinculos.splice(i, 1);
        if (!dados.vinculos.length) dados.vinculos.push(vinculoVazio(true));
        desenharVinculos(); atualizarLateral(); guardarRascunho();
      });
      cx.appendChild(el);
    });
    atualizarResumoTempo();
  }

  $('#bt-add-vinculo').addEventListener('click', function () {
    dados.vinculos.push(vinculoVazio(false)); desenharVinculos(); guardarRascunho();
    var ultimo = $$('.vinculo').pop(); if (ultimo) $('input', ultimo).focus();
  });

  function temposAtuais() {
    var validos = dados.vinculos.filter(function (v) { return v.inicio; });
    if (!validos.length) return null;
    return A.tempo.apurar(validos, dados.dataSimulacao || D.hoje(), A.config.carregar());
  }

  function atualizarResumoTempo() {
    var t = temposAtuais();
    var itens = [['Contribuição', 'contribuicao'], ['Serviço público', 'servicoPublico'], ['Carreira', 'carreira'], ['Cargo efetivo', 'cargo'], ['Magistério', 'magisterio'], ['Insalubre até 2019', 'especial']];
    if (dados.acs) itens.push(['Atividade de agente', 'atividadeACS']);
    $('#resumo-tempo').innerHTML = itens.map(function (x) {
      return '<div><dt>' + x[0] + '</dt><dd>' + (t ? D.amdTexto(t[x[1]]) : '—') + '</dd></div>';
    }).join('');
  }

  /* ---------- etapa 3: verbas e histórico ---------- */
  function desenharVerbas() {
    var tb = $('#lista-verbas');
    tb.innerHTML = '';
    dados.verbas.forEach(function (v, i) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td><input type="text" value="' + esc(v.nome) + '" aria-label="Nome da verba" data-k="nome"></td>' +
        '<td><input type="number" step="0.01" min="0" value="' + esc(v.valor) + '" aria-label="Valor" data-k="valor" placeholder="0,00"></td>' +
        '<td><input type="checkbox" ' + (v.entra ? 'checked' : '') + ' aria-label="Entra nos proventos" data-k="entra" style="width:1.1rem;height:1.1rem;accent-color:#1E4FA0"></td>' +
        '<td><button class="icone-botao" type="button" aria-label="Remover verba">×</button></td>';
      $$('[data-k]', tr).forEach(function (inp) {
        inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', function () {
          v[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value; totalVerbas(); guardarRascunho();
        });
      });
      $('button', tr).addEventListener('click', function () { dados.verbas.splice(i, 1); desenharVerbas(); guardarRascunho(); });
      tb.appendChild(tr);
    });
    totalVerbas();
  }
  function totalVerbas() { $('#total-verbas').textContent = R.moeda(A.calculo.remuneracaoCargo(dados.verbas)); }
  $('#bt-add-verba').addEventListener('click', function () { dados.verbas.push({ nome: '', valor: '', entra: true }); desenharVerbas(); });

  /** Converte o texto do histórico em lista de competências */
  function lerHistorico() {
    var lista = [], erros = 0;
    String(dados.historicoTexto || '').split(/\r?\n/).forEach(function (linha) {
      if (!linha.trim()) return;
      var p = linha.split(/[;\t]/);
      if (p.length < 2) p = linha.trim().split(/\s+/);
      var c = Tb.competencia(p[0]), v = Tb.numero(p[1]);
      if (!c || isNaN(v)) { erros++; return; }
      lista.push({ competencia: c, valor: v, regime: /inss/i.test(p[2] || '') ? 'INSS' : 'RPPS' });
    });
    return { lista: lista, erros: erros };
  }
  function atualizarHistoricoInfo() {
    var h = lerHistorico();
    $('#info-historico').textContent = h.lista.length ? h.lista.length + ' competência(s) lida(s)' + (h.erros ? ', ' + h.erros + ' linha(s) não reconhecida(s)' : '') : '';
  }

  /* Preencher um período inteiro com o mesmo valor (útil para testar ou para períodos sem variação) */
  $('#bt-gerar-hist').addEventListener('click', function () {
    $('#p-inicio').value = $('#p-inicio').value || '07/1994';
    $('#p-fim').value = $('#p-fim').value || (D.hoje().slice(5, 7) + '/' + D.hoje().slice(0, 4));
    $('#dlg-periodo').showModal();
  });
  $('#bt-periodo-ok').addEventListener('click', function () {
    var a = Tb.competencia($('#p-inicio').value), b = Tb.competencia($('#p-fim').value), v = Tb.numero($('#p-valor').value);
    if (!a || !b || isNaN(v)) { avisar('Use o formato mês/ano, por exemplo 07/1994, e informe o valor.'); return; }
    if (a > b) { avisar('A primeira competência precisa ser anterior à última.'); return; }
    $('#dlg-periodo').close();
    var linhas = [], y = +a.slice(0, 4), m = +a.slice(5, 7);
    while ((y + '-' + String(m).padStart(2, '0')) <= b) {
      linhas.push(String(m).padStart(2, '0') + '/' + y + ';' + v.toFixed(2).replace('.', ','));
      if (m === 12) linhas.push('13/' + y + ';' + v.toFixed(2).replace('.', ','));
      m++; if (m > 12) { m = 1; y++; }
    }
    dados.historicoTexto = (dados.historicoTexto ? dados.historicoTexto.trim() + '\n' : '') + linhas.join('\n');
    $('#f-historico').value = dados.historicoTexto; atualizarHistoricoInfo(); guardarRascunho();
    avisar(linhas.length + ' competências adicionadas.');
  });

  /* ---------- painel lateral ---------- */
  function atualizarLateral() {
    $('#lat-nome').textContent = dados.nome || 'Sem nome';
    var data = dados.dataSimulacao || D.hoje();
    $('#lat-idade').textContent = dados.nascimento ? D.idade(dados.nascimento, data) + ' anos' : '—';
    var t = temposAtuais();
    $('#lat-tc').textContent = t ? D.amdTexto(t.contribuicao) : '—';
    var ing = dados.ingressoManual || A.tempo.dataIngresso(dados.vinculos.filter(function (v) { return v.inicio; }));
    $('#lat-ingresso').textContent = ing ? D.formatar(ing) : '—';
  }

  /* ---------- navegação entre etapas ---------- */
  /* ---------- acesso: conta e plano ---------- */
  var exemploOriginal = null;
  function ehExemplo() { return exemploOriginal !== null && JSON.stringify(dados) === exemploOriginal; }
  function mostrarBloqueio(sit) {
    var titulo = !sit.logado ? 'Entre na sua conta para calcular' : 'Ative um plano para calcular os seus casos';
    var texto = !sit.logado ? 'O cálculo de exemplo é livre. Para calcular os seus casos, entre ou crie a sua conta e escolha um plano.' :
      'A sua conta está sem plano ativo. Escolha um plano, pague por Pix e o acesso é liberado assim que o pagamento for confirmado.';
    $('#resultado').innerHTML = '<div class="bloqueio-calculo"><h2>' + titulo + '</h2><p>' + texto + '</p><p class="discreto">Os dados que você digitou continuam salvos neste navegador.</p><div class="acoes">' +
      (!sit.logado ? '<a class="botao bronze" href="entrar.html?voltar=simulador.html">Entrar ou criar conta</a>' : '<a class="botao bronze" href="planos.html">Ver planos</a><a class="botao secundario" href="conta.html">Minha conta</a>') +
      '<a class="botao discreto" href="simulador.html?exemplo=1">Ver o exemplo</a></div></div>';
    $('#resultado-sub').textContent = '';
    sofia([{ texto: titulo + '. Os dados que você digitou ficam guardados aqui enquanto isso.' }]);
  }
  async function liberado() {
    var C = A.conta;
    if (!C || !C.configurado || ehExemplo()) return { ok: true };
    var sit = await C.situacao();
    if (!sit.podeCalcular && sit.logado) sit = await C.situacao(true); // plano pode ter sido liberado agora
    return { ok: !!sit.podeCalcular, sit: sit };
  }

  function irPara(n) {
    n = String(n);
    if (n === '4' || n === '5') {
      if (!validar()) return;
      liberado().then(function (r) {
        if (r.ok) mostrarEtapa(n);
        else { mostrarEtapa('4', true); mostrarBloqueio(r.sit); }
      });
      return;
    }
    mostrarEtapa(n);
  }
  function mostrarEtapa(n, bloqueado) {
    $$('.etapa').forEach(function (s) { s.classList.toggle('ativa', s.dataset.etapa === n); });
    $$('.etapas button').forEach(function (b) {
      var atual = b.dataset.ir === n;
      if (atual) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      if (+b.dataset.ir < +n) b.classList.add('feita');
    });
    if (n === '4') { if (!bloqueado) calcular(); } else dicaEtapa(n);
    window.scrollTo({ top: 0 });
    var titulo = $('.etapa.ativa h1'); if (titulo) { titulo.setAttribute('tabindex', '-1'); titulo.focus({ preventScroll: true }); }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ir]'); if (b) irPara(b.dataset.ir);
  });

  /* ---------- Sofia: dicas por etapa ---------- */
  function sofia(lista) { if (A.assistente) A.assistente.dizer(lista); }
  function dicaEtapa(n) {
    var dicas = {
      '1': [
        { texto: 'Comece pelo sexo e pela data de nascimento. São os únicos campos obrigatórios desta etapa.', alvo: '#f-sexo' },
        { texto: 'Se o servidor é professor da educação básica e vai se aposentar só com tempo de magistério, marque esta opção. A idade e o tempo exigidos caem cinco anos.', alvo: '#f-professor' },
        { texto: 'A data de ingresso eu calculo pelos vínculos. Só preencha aqui se a certidão do servidor indicar outra data.', alvo: '#f-ingresso' }
      ],
      '2': [
        { texto: 'Cadastre um vínculo para cada período: no Estado, em prefeituras, na União e no INSS. O INSS só conta com certidão de tempo de contribuição.', alvo: '#lista-vinculos' },
        { texto: 'Marque em qual vínculo o servidor vai se aposentar. É dele que eu tiro o tempo no cargo e na carreira.', alvo: '[data-k="cargoAtual"]' },
        { texto: 'Licença para tratar de interesses particulares não conta para nada. Informe esses dias em "Dias a descontar".', alvo: '[data-k="diasDescontar"]' }
      ],
      '3': [
        { texto: 'Lance as verbas do último contracheque e marque "Entra" só nas permanentes do cargo. Comissão, horas extras e insalubridade ficam de fora.', alvo: '#lista-verbas' },
        { texto: 'O histórico desde 07/1994 é a base das regras pela média. Você pode colar direto da relação de remunerações da certidão.', alvo: '#f-historico' }
      ],
      '5': [
        { texto: 'Use a data de início da incapacidade e a causa que constam do laudo da junta médica. A lei aplicada é a dessa data.', alvo: '#f-dii' }
      ]
    };
    if (dicas[n]) sofia(dicas[n]);
  }

  function validar() {
    var faltas = [];
    if (!dados.sexo) faltas.push('o sexo');
    if (!dados.nascimento) faltas.push('a data de nascimento');
    if (!dados.vinculos.some(function (v) { return v.inicio; })) faltas.push('pelo menos um vínculo com data de início');
    if (!dados.vinculos.some(function (v) { return v.cargoAtual && v.inicio; })) faltas.push('qual vínculo é o cargo em que vai se aposentar');
    if (faltas.length) {
      avisar('Falta informar ' + faltas.join(', ') + '.');
      var etapa = !dados.sexo || !dados.nascimento ? 1 : 2;
      irPara(etapa);
      var alvo = !dados.sexo ? '#f-sexo' : !dados.nascimento ? '#f-nascimento' : '#lista-vinculos';
      sofia([{ texto: 'Antes de calcular, falta informar ' + faltas.join(', ') + '. Já trouxe você para o lugar certo.', alvo: alvo }]);
      return false;
    }
    return true;
  }

  /* ---------- cálculo e resultado ---------- */
  function montarEntrada() {
    return {
      sexo: dados.sexo, nascimento: dados.nascimento, dataSimulacao: dados.dataSimulacao || D.hoje(),
      professor: dados.professor, acs: dados.acs, ingressoManual: dados.ingressoManual,
      vinculos: dados.vinculos.filter(function (v) { return v.inicio; }).map(function (v) { return Object.assign({}, v, { diasDescontar: +v.diasDescontar || 0 }); }),
      verbas: dados.verbas.map(function (v) { return { nome: v.nome, valor: +v.valor || 0, entra: v.entra }; }),
      promocaoRecente: +dados.promocaoRecente || 0, contribuicaoMensal: +dados.contribuicaoMensal || 0,
      historico: lerHistorico().lista,
      tabelas: { fatores: Tb.obter('fatores'), minimo: Tb.obter('minimo'), teto: Tb.obter('teto') }
    };
  }

  var SITUACAO = {
    cumprida: ['cumprida', 'Cumprida'], futura: ['futura', 'A cumprir'],
    nao_alcanca: ['nao', 'Não alcança'], nao_cumprida: ['nao', 'Não cumprida']
  };

  function progresso(q) {
    var p;
    if (q.tipo === 'data') p = q.cumprido ? 1 : 0;
    else p = q.exigido > 0 ? Math.min(1, Math.max(0, q.atual / q.exigido)) : 1;
    var cls = q.cumprido ? 'ok' : (p > 0.75 ? 'parcial' : '');
    return '<div class="barra ' + cls + '" role="img" aria-label="' + Math.round(p * 100) + '% do exigido"><i style="width:' + (p * 100).toFixed(1) + '%"></i></div>';
  }

  function calcular() {
    var entrada = montarEntrada();
    var res;
    try { res = R.analisar(entrada); } catch (err) {
      $('#resultado').innerHTML = '<div class="aviso erro"><p>Não foi possível calcular: ' + esc(err.message) + '. Confira as datas dos vínculos.</p></div>';
      return;
    }
    ultimoResultado = { res: res, entrada: entrada };
    var c = res.ctx;
    $('#resultado-sub').textContent = (dados.nome || 'Servidor') + ', ' + c.idade + ' anos, ' + D.amdTexto(res.tempos.contribuicao) +
      ' de contribuição em ' + D.formatar(c.dataSimulacao) + '.';

    var h = [];

    /* Destaque: melhor regra, próxima regra, compulsória e abono */
    h.push('<div class="destaque-resultado">');
    if (res.melhor) {
      h.push('<div class="principal"><h3>Regra mais vantajosa já cumprida</h3><div class="valor-grande">' + R.moeda(res.melhor.valor) + '</div>' +
        '<div class="rotulo-p">' + esc(res.melhor.nome) + (res.melhor.paridade ? ', com paridade' : ', reajuste anual') + '</div></div>');
    } else {
      h.push('<div class="principal"><h3>Ainda não cumpre regra voluntária</h3><div class="valor-grande">' +
        (res.proxima ? D.formatar(res.proxima.dataCumprimento) : '—') + '</div><div class="rotulo-p">' +
        (res.proxima ? 'Primeira data possível: ' + esc(res.proxima.nome) : 'Nenhuma regra voluntária será cumprida antes dos 75 anos') + '</div></div>');
    }
    if (res.melhor && res.proxima) {
      h.push('<div><div class="rotulo-p">Próxima regra a cumprir</div><div class="data-grande">' + D.formatar(res.proxima.dataCumprimento) + '</div><small>' +
        esc(res.proxima.nome) + (res.proxima.valor ? ', ' + R.moeda(res.proxima.valor) : '') + '</small></div>');
    } else {
      h.push('<div><div class="rotulo-p">Compulsória aos 75 anos</div><div class="data-grande">' + D.formatar(D.paraIso(D.paraDia(c.data75) + 1)) + '</div><small>Proventos proporcionais pela média</small></div>');
    }
    if (res.abono) {
      h.push('<div><div class="rotulo-p">Abono de permanência</div><div class="data-grande">' + D.formatar(res.abono.desde) + '</div><small>' +
        (res.abono.jaDevido ? 'Devido desde essa data' + (res.abono.estimativa ? '. Atrasados estimados (' + res.abono.mesesCobraveis + ' meses): ' + R.moeda(res.abono.estimativa) : '. Informe a contribuição mensal para estimar os atrasados') :
          'Passa a ser devido nessa data, se continuar em atividade') + '</small></div>');
    } else {
      h.push('<div><div class="rotulo-p">Abono de permanência</div><div class="data-grande">—</div><small>Sem regra que dê direito ao abono antes dos 75 anos</small></div>');
    }
    h.push('</div>');

    /* Avisos importantes */
    var avisos = (c.mediaDetalhe.avisos || []).slice();
    if (c.sujeitoTetoRPC) avisos.push('Ingresso após o início da previdência complementar do Estado: aposentadoria limitada ao teto do INSS (Lei estadual 11.636/2021). Confira a data de início em Ajustes.');
    if (!c.remuneracao) avisos.push('Remuneração do cargo não informada: as regras com integralidade aparecem sem valor.');
    if (c.ingresso !== c.ingressoCalculado && c.ingresso) avisos.push('Data de ingresso informada manualmente: ' + D.formatar(c.ingresso) + '.');
    if (avisos.length) h.push('<div class="aviso"><p>' + avisos.map(esc).join('</p><p>') + '</p></div>');

    /* Quadro de regras */
    h.push('<h2 style="margin-top:2rem">Quadro de regras</h2><p class="discreto">Clique em uma regra para ver os requisitos, a memória de cálculo e o fundamento legal.</p>');
    h.push('<div class="quadro">');
    var grupos = ['Transição', 'Regra permanente', 'Especial', 'Direito adquirido', 'Compulsória'];
    grupos.forEach(function (g) {
      var regras = res.regras.filter(function (r) { return r.grupo === g && r.aplicavel && r.situacao !== 'nao_cumprida'; });
      if (!regras.length) return;
      h.push('<div class="quadro-grupo">' + g + '</div>');
      regras.forEach(function (r) {
        var s = SITUACAO[r.situacao] || ['nao', r.situacao];
        var melhor = res.melhor && res.melhor.id === r.id;
        h.push('<div class="regra' + (melhor ? ' melhor' : '') + (r.situacao === 'nao_alcanca' ? ' inativa' : '') + '">' +
          '<button type="button" aria-expanded="false"><span class="nome-regra">' + esc(r.nome) +
          '<small>' + (r.paridade ? '<span class="selo paridade">paridade</span> ' : '') + (r.conferir ? '<span class="selo conferir">conferir documentos da época</span> ' : '') +
          (melhor ? '<span class="selo cumprida">mais vantajosa</span>' : '') + '</small></span>' +
          '<span class="data-regra"><span class="selo ' + s[0] + '">' + s[1] + '</span><br><small>' +
          (r.dataCumprimento ? (r.situacao === 'futura' ? 'em ' : 'desde ') + D.formatar(r.dataCumprimento) : 'antes dos 75 anos') + '</small></span>' +
          '<span class="valor-regra">' + (r.valor ? R.moeda(r.valor) : '—') + '</span><span class="seta" aria-hidden="true"></span></button>' +
          '<div class="regra-detalhe">' + detalheRegra(r) + '</div></div>');
      });
    });
    h.push('</div>');

    /* Regras que não se aplicam */
    var fora = res.regras.filter(function (r) { return !r.aplicavel || r.situacao === 'nao_cumprida'; });
    if (fora.length) {
      h.push('<details style="margin-top:1.4rem"><summary class="discreto" style="cursor:pointer">Regras que não se aplicam a este servidor (' + fora.length + ')</summary><ul class="memoria" style="margin-top:.8rem">' +
        fora.map(function (r) { return '<li><b>' + esc(r.nome) + ':</b> ' + esc(r.motivo || 'requisitos não cumpridos na data de corte') + '</li>'; }).join('') + '</ul></details>');
    }

    /* Média detalhada */
    if (c.mediaDetalhe.total) {
      h.push('<details style="margin-top:1rem"><summary class="discreto" style="cursor:pointer">Ver as ' + c.mediaDetalhe.total + ' competências da média (' + c.mediaDetalhe.usados + ' consideradas)</summary>' +
        '<div class="rolagem" style="margin-top:.8rem"><table class="requisitos"><thead><tr><th>Competência</th><th>Regime</th><th>Informado</th><th>Base</th><th>Fator</th><th>Atualizado</th><th>Na média</th></tr></thead><tbody>' +
        c.mediaDetalhe.linhas.map(function (l) {
          var comp = l.competencia.slice(5) === '13' ? '13º/' + l.competencia.slice(0, 4) : l.competencia.slice(5) + '/' + l.competencia.slice(0, 4);
          return '<tr><td>' + comp + '</td><td>' + l.regime + '</td><td>' + R.moeda(l.original) + '</td><td>' + R.moeda(l.base) + '</td><td>' +
            String(l.fator).replace('.', ',') + '</td><td>' + R.moeda(l.atualizado) + '</td><td>' + (l.considerado ? 'Sim' : 'Não') + '</td></tr>';
        }).join('') + '</tbody></table></div></details>');
    }

    $('#resultado').innerHTML = h.join('');
    $$('#resultado .barra').forEach(function (b) { b.classList.add('animar'); });
    var dicasResultado = [];
    if (res.melhor) dicasResultado.push({ texto: 'A regra mais vantajosa já cumprida é: ' + res.melhor.nome + '. Valor: ' + R.moeda(res.melhor.valor) +
      (res.melhor.paridade ? ' e paridade' : '') + '. Ela está marcada com uma faixa verde. Clique nela para ver a conta e o fundamento.', alvo: '.regra.melhor > button' });
    else if (res.proxima) dicasResultado.push({ texto: 'Nenhuma regra voluntária está cumprida ainda. A primeira possível é em ' + D.formatar(res.proxima.dataCumprimento) + '. Cada regra mostra o que falta em cada requisito.', alvo: '.quadro' });
    if (res.abono && res.abono.jaDevido) dicasResultado.push({ texto: 'O abono de permanência já é devido desde ' + D.formatar(res.abono.desde) + '. Os tribunais entendem que ele não depende de requerimento; a cobrança alcança os últimos cinco anos.', alvo: '.destaque-resultado' });
    if (!Object.keys(entrada.tabelas.fatores).length && c.media) dicasResultado.push({ texto: 'A média foi calculada sem correção monetária. Para o valor exato, cole a tabela de fatores de atualização em "Ajustes e tabelas".', alvo: '#bt-ajustes' });
    dicasResultado.push({ texto: 'Quando terminar de conferir, gere o relatório em PDF. Ele leva a contagem de tempo, a memória de cálculo e o fundamento de cada regra.', alvo: '#bt-relatorio' });
    sofia(dicasResultado);
    $$('#resultado .regra > button').forEach(function (b) {
      b.addEventListener('click', function () {
        var reg = b.parentElement; var aberta = reg.classList.toggle('aberta');
        b.setAttribute('aria-expanded', aberta ? 'true' : 'false');
      });
    });
  }

  function detalheRegra(r) {
    var h = [];
    if (r.requisitos && r.requisitos.length) {
      h.push('<table class="requisitos"><thead><tr><th>Requisito</th><th>Exigido</th><th>' + (r.conferir ? 'Na data de corte' : 'Hoje') + '</th><th>Progresso</th></tr></thead><tbody>');
      r.requisitos.forEach(function (q) {
        h.push('<tr><td>' + esc(q.rotulo) + '</td><td>' + esc(q.texto) + '</td><td>' + esc(q.textoAtual) + '</td><td class="prog">' + progresso(q) + '</td></tr>');
      });
      h.push('</tbody></table>');
    }
    if (r.memoria && r.memoria.length) {
      h.push('<h3 style="font-size:1rem">Memória de cálculo</h3><ol class="memoria">' + r.memoria.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ol>');
    }
    h.push('<p class="fundamento"><b>Fundamento:</b> ' + esc(r.fundamento) + '</p>');
    return h.join('');
  }

  /* ---------- invalidez ---------- */
  $('#bt-invalidez').addEventListener('click', function () {
    if (!validar()) return;
    var dii = $('#f-dii').value;
    if (!dii) { avisar('Informe a data de início da incapacidade.'); return; }
    var r = R.invalidez(montarEntrada(), dii, $('#f-causa').value);
    $('#resultado-invalidez').innerHTML = '<div class="destaque-resultado" style="grid-template-columns:1fr 1fr"><div class="principal"><h3>Provento estimado</h3><div class="valor-grande">' +
      R.moeda(r.valor) + '</div><div class="rotulo-p">' + esc(r.forma) + '</div></div><div><div class="rotulo-p">Vigência</div><div class="data-grande">Publicação do ato</div><small>LC 73/2004, art. 26. Antes, até 24 meses de licença para tratamento de saúde, salvo laudo de incapacidade definitiva (art. 27).</small></div></div>' +
      '<div class="bloco"><h3>Memória de cálculo</h3><ol class="memoria">' + r.memoria.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ol><p class="fundamento"><b>Fundamento:</b> ' + esc(r.fundamento) + '</p></div>' +
      '<div class="aviso info"><p>Se o servidor já cumpre alguma regra voluntária, ele pode optar por ela antes da aposentadoria de ofício (Portaria MTP 1.467, art. 174). Compare com o quadro da etapa Resultado.</p></div>';
  });

  /* ---------- relatório ---------- */
  $('#bt-relatorio').addEventListener('click', function () {
    if (!ultimoResultado) { irPara(4); return; }
    var C = A.conta, bt = this;
    if (!C || !C.configurado || ehExemplo()) { A.relatorio.imprimir(ultimoResultado.res, dados, lerEscritorio()); return; }
    bt.disabled = true;
    C.usarCredito().then(function (ok) {
      bt.disabled = false;
      if (ok) A.relatorio.imprimir(ultimoResultado.res, dados, lerEscritorio());
      else { C.situacao().then(mostrarBloqueio); }
    }).catch(function (e) { bt.disabled = false; avisar(e.message); });
  });

  /* ---------- casos ---------- */
  $('#bt-salvar').addEventListener('click', function () {
    casoAtual = A.casos.salvar(JSON.parse(JSON.stringify(dados)), casoAtual);
    avisar('Caso salvo: ' + (dados.nome || 'servidor sem nome') + '.');
  });
  $('#bt-novo').addEventListener('click', function () {
    if (!confirm('Começar um cálculo novo? O que não foi salvo como caso será descartado.')) return;
    dados = novoDados(); casoAtual = null; ultimoResultado = null; preencherCampos(); guardarRascunho();
    $('#resultado').innerHTML = ''; $('#resultado-invalidez').innerHTML = ''; irPara(1);
  });
  $('#bt-casos').addEventListener('click', function () { desenharCasos(); $('#dlg-casos').showModal(); });
  function desenharCasos() {
    var l = A.casos.lista();
    $('#lista-casos').innerHTML = l.length ? l.map(function (c) {
      return '<li><div><b>' + esc(c.nome) + '</b><br><small>Salvo em ' + new Date(c.salvoEm).toLocaleString('pt-BR') + '</small></div>' +
        '<div style="display:flex;gap:.4rem"><button class="botao secundario pequeno" type="button" data-abrir="' + c.id + '">Abrir</button>' +
        '<button class="botao perigo pequeno" type="button" data-excluir="' + c.id + '">Excluir</button></div></li>';
    }).join('') : '<li>Nenhum caso salvo ainda. Use "Salvar caso" no topo da página.</li>';
  }
  $('#lista-casos').addEventListener('click', function (e) {
    var ab = e.target.closest('[data-abrir]'), ex = e.target.closest('[data-excluir]');
    if (ab) {
      var c = A.casos.abrir(ab.dataset.abrir);
      dados = Object.assign(novoDados(), c.dados); casoAtual = c.id; preencherCampos(); guardarRascunho();
      $('#dlg-casos').close(); irPara(4); avisar('Caso aberto: ' + c.nome + '.');
    }
    if (ex && confirm('Excluir este caso? Essa ação não pode ser desfeita.')) { A.casos.excluir(ex.dataset.excluir); desenharCasos(); }
  });
  $('#bt-exportar').addEventListener('click', function () { A.casos.exportar(); });
  $('#f-importar').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (txt) {
      try { var n = A.casos.importar(txt); desenharCasos(); avisar(n + ' caso(s) importado(s).'); }
      catch (err) { avisar('Arquivo inválido. Use um arquivo exportado pelo Prumo.'); }
    });
  });

  /* ---------- ajustes ---------- */
  function lerEscritorio() { try { return JSON.parse(localStorage.getItem(ESCRITORIO) || '{}'); } catch (e) { return {}; } }
  function tabelaParaTexto(obj) {
    return Object.keys(obj).sort().map(function (k) { return k.slice(5) + '/' + k.slice(0, 4) + ';' + String(obj[k]).replace('.', ','); }).join('\n');
  }
  $('#bt-ajustes').addEventListener('click', function () {
    var c = A.config.carregar(), e = lerEscritorio();
    $('#a-escritorio').value = e.nome || ''; $('#a-oab').value = e.oab || '';
    $('#a-minimo').value = c.salarioMinimo; $('#a-teto').value = c.tetoRGPS; $('#a-rpc').value = c.dataRPC;
    $('#a-ec47').value = c.ec47ReducaoPor; $('#a-ec41').value = c.ec41Art2ArredondarAnos; $('#a-art22').checked = c.aplicarArt22;
    $('#a-fatores').value = tabelaParaTexto(Tb.obter('fatores'));
    $('#a-tab-minimo').value = tabelaParaTexto(Tb.obter('minimo'));
    $('#a-tab-teto').value = tabelaParaTexto(Tb.obter('teto'));
    $('#q-fatores').textContent = '(' + Tb.quantidade('fatores') + ' carregados)';
    $('#q-minimo').textContent = '(' + Tb.quantidade('minimo') + ')';
    $('#q-teto').textContent = '(' + Tb.quantidade('teto') + ')';
    $('#erros-tabelas').innerHTML = '';
    $('#dlg-ajustes').showModal();
  });
  $('#bt-salvar-ajustes').addEventListener('click', function () {
    var c = A.config.carregar();
    c.salarioMinimo = +$('#a-minimo').value || c.salarioMinimo;
    c.tetoRGPS = +$('#a-teto').value || c.tetoRGPS;
    c.dataRPC = $('#a-rpc').value || c.dataRPC;
    c.ec47ReducaoPor = $('#a-ec47').value; c.ec41Art2ArredondarAnos = $('#a-ec41').value; c.aplicarArt22 = $('#a-art22').checked;
    A.config.salvar(c);
    localStorage.setItem(ESCRITORIO, JSON.stringify({ nome: $('#a-escritorio').value, oab: $('#a-oab').value }));
    var erros = [];
    [['fatores', '#a-fatores'], ['minimo', '#a-tab-minimo'], ['teto', '#a-tab-teto']].forEach(function (x) {
      var r = Tb.lerTexto($(x[1]).value);
      Tb.guardar(x[0], r.dados);
      if (r.erros.length) erros.push(r.erros.length + ' linha(s) ignorada(s) em ' + x[0] + ', por exemplo ' + r.erros[0]);
    });
    if (erros.length) { $('#erros-tabelas').innerHTML = '<div class="aviso erro"><p>' + erros.map(esc).join('</p><p>') + '</p></div>'; avisar('Ajustes salvos, com linhas ignoradas.'); return; }
    $('#dlg-ajustes').close(); avisar('Ajustes salvos.');
    if ($('.etapa.ativa').dataset.etapa === '4') calcular();
  });
  $('#bt-restaurar').addEventListener('click', function () {
    if (!confirm('Restaurar os parâmetros padrão? As tabelas coladas continuam salvas.')) return;
    A.config.restaurar(); $('#dlg-ajustes').close(); avisar('Parâmetros padrão restaurados.');
  });
  $$('dialog [data-fechar]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });

  /* ---------- exemplo para demonstração ---------- */
  function exemplo() {
    var d = novoDados();
    d.nome = 'Maria das Graças Ferreira (exemplo)'; d.matricula = '0000000'; d.sexo = 'F'; d.nascimento = '1968-03-03';
    d.cargo = 'Técnica da Receita Estadual'; d.orgao = 'executivo';
    d.vinculos = [
      { descricao: 'Banco privado', inicio: '1988-01-01', fim: '1995-12-31', regime: 'INSS', servicoPublico: false, efetivo: false, cargoAtual: false, carreiraAtual: false, magisterio: false, especial: false, acs: false, diasDescontar: 0 },
      { descricao: 'Técnica da Receita — SEFAZ', inicio: '1996-01-10', fim: '', regime: 'RPPS-MA', servicoPublico: true, efetivo: true, cargoAtual: true, carreiraAtual: false, magisterio: false, especial: false, acs: false, diasDescontar: 0 }
    ];
    d.verbas = [
      { nome: 'Vencimento', valor: '6200', entra: true },
      { nome: 'Adicional por tempo de serviço (Estatuto, art. 94)', valor: '1800', entra: true },
      { nome: 'Gratificação de função', valor: '1500', entra: false }
    ];
    d.contribuicaoMensal = '1120';
    var linhas = [];
    for (var y = 1994; y <= 2026; y++) for (var m = 1; m <= 12; m++) {
      if ((y === 1994 && m < 7) || (y === 2026 && m > 10)) continue;
      var v = (y < 1996 ? 1100 : 1400 + (y - 1996) * 210).toFixed(2).replace('.', ',');
      linhas.push(String(m).padStart(2, '0') + '/' + y + ';' + v + (y < 1996 ? ';INSS' : ''));
    }
    d.historicoTexto = linhas.join('\n');
    return d;
  }

  /* ---------- início ---------- */
  var params = new URLSearchParams(location.search);
  if (params.get('exemplo')) { dados = exemplo(); exemploOriginal = JSON.stringify(dados); }
  else { try { var r = JSON.parse(localStorage.getItem(RASCUNHO) || 'null'); if (r) dados = Object.assign(novoDados(), r); } catch (e) { /* ignora */ } }
  if (!dados.dataSimulacao) dados.dataSimulacao = D.hoje();
  preencherCampos();
  if (params.get('exemplo')) { irPara(4); avisar('Cálculo de exemplo com dados fictícios.'); }
  else { setTimeout(function () { dicaEtapa('1'); }, 1200); }
})(window.APMA);
