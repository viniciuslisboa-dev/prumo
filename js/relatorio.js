/* =========================================================================
   relatorio.js — Monta o relatório para imprimir ou salvar em PDF.

   O relatório é montado dentro de <div id="relatorio"> e só aparece na
   impressão (veja a seção 7 do estilo.css). Na janela de impressão do
   navegador, escolha "Salvar como PDF".
   ========================================================================= */
(function (A) {
  'use strict';
  var D = A.datas, R = A.regras;

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var ORGAOS = {
    executivo: 'IPREV/MA, pelo SEI ou pelo protocolo do Instituto',
    judiciario: 'Tribunal de Justiça do Maranhão (o próprio Tribunal concede a aposentadoria)',
    legislativo: 'Assembleia Legislativa (o próprio Poder concede a aposentadoria)',
    mp: 'Ministério Público do Maranhão (o próprio órgão concede a aposentadoria)',
    tce: 'Tribunal de Contas do Estado (o próprio órgão concede a aposentadoria)',
    defensoria: 'Defensoria Pública do Estado (conferir com o órgão se a concessão é feita por ele ou pelo IPREV)'
  };

  var SITUACAO = { cumprida: 'Cumprida', futura: 'A cumprir', nao_alcanca: 'Não alcança antes dos 75 anos', nao_cumprida: 'Não cumprida' };

  function gerar(res, dados, escritorio) {
    var c = res.ctx, t = res.tempos;
    var h = [];
    h.push('<div class="rel-cabeca"><div><h1>Simulação de aposentadoria — RPPS do Maranhão</h1>' +
      '<div>' + esc(escritorio.nome || 'Prumo') + (escritorio.oab ? ' — OAB ' + esc(escritorio.oab) : '') + '</div></div>' +
      '<div style="text-align:right">Data do cálculo: ' + D.formatar(c.dataSimulacao) + '<br>Emitido em ' + D.formatar(D.hoje()) + '</div></div>');
    h.push('<div class="rel-faixa"></div>');

    h.push('<h2>1. Servidor</h2><table><tbody>' +
      '<tr><th>Nome</th><td>' + esc(dados.nome || '—') + '</td><th>Matrícula</th><td>' + esc(dados.matricula || '—') + '</td></tr>' +
      '<tr><th>Sexo</th><td>' + (c.sexo === 'M' ? 'Masculino' : 'Feminino') + '</td><th>Nascimento</th><td>' + D.formatar(c.nascimento) + ' (' + c.idade + ' anos)</td></tr>' +
      '<tr><th>Cargo</th><td>' + esc(dados.cargo || '—') + '</td><th>Ingresso para transições</th><td>' + D.formatar(c.ingresso) + '</td></tr>' +
      '<tr><th>Situações</th><td colspan="3">' + ([c.professor ? 'Professor com magistério exclusivo' : '', c.acs ? 'Agente comunitário ou de endemias' : '', c.sujeitoTetoRPC ? 'Ingresso após a previdência complementar: limitado ao teto do INSS' : ''].filter(Boolean).join('; ') || 'Nenhuma situação especial') + '</td></tr>' +
      '</tbody></table>');

    h.push('<h2>2. Vínculos</h2><table><thead><tr><th>Descrição</th><th>Período</th><th>Regime</th><th>Observações</th></tr></thead><tbody>');
    (dados.vinculos || []).forEach(function (v) {
      var obs = [v.servicoPublico ? 'serviço público' : '', v.efetivo ? 'efetivo' : '', v.cargoAtual ? 'cargo atual' : '', v.carreiraAtual ? 'mesma carreira' : '',
        v.magisterio ? 'magistério' : '', v.especial ? 'insalubre' : '', v.acs ? 'agente comunitário' : '', +v.diasDescontar ? v.diasDescontar + ' dias descontados' : ''].filter(Boolean).join(', ');
      h.push('<tr><td>' + esc(v.descricao || '—') + '</td><td>' + D.formatar(v.inicio) + ' a ' + (v.fim ? D.formatar(v.fim) : 'atual') + '</td><td>' + esc(v.regime) + '</td><td>' + esc(obs) + '</td></tr>');
    });
    h.push('</tbody></table>');

    h.push('<h2>3. Tempo apurado em ' + D.formatar(c.dataSimulacao) + '</h2><table><tbody>' +
      '<tr><th>Contribuição</th><td>' + D.amdTexto(t.contribuicao) + ' (' + t.contribuicao + ' dias)</td><th>Serviço público</th><td>' + D.amdTexto(t.servicoPublico) + '</td></tr>' +
      '<tr><th>Carreira</th><td>' + D.amdTexto(t.carreira) + '</td><th>Cargo efetivo</th><td>' + D.amdTexto(t.cargo) + '</td></tr>' +
      '<tr><th>Magistério</th><td>' + D.amdTexto(t.magisterio) + '</td><th>Insalubre até 12/11/2019</th><td>' + D.amdTexto(t.especial) + '</td></tr>' +
      '</tbody></table><p>Contagem em dias, com ano de 365 e mês de 30 dias (Lei 6.107/1994, art. 169, § 1º). Períodos concomitantes contados uma vez (art. 171, § 1º).</p>');

    h.push('<h2>4. Base de cálculo</h2><table><tbody>' +
      '<tr><th>Remuneração do cargo efetivo</th><td>' + R.moeda(c.remuneracao) + '</td></tr>' +
      '<tr><th>Média dos 80% maiores salários desde 07/1994</th><td>' + (c.media ? R.moeda(c.media) + ' (' + c.mediaDetalhe.usados + ' de ' + c.mediaDetalhe.total + ' competências)' : 'não calculada') + '</td></tr>' +
      '</tbody></table>');
    (c.mediaDetalhe.avisos || []).forEach(function (a) { h.push('<p><b>Atenção:</b> ' + esc(a) + '</p>'); });

    h.push('<h2>5. Resultado</h2>');
    if (res.melhor) h.push('<p><b>Regra mais vantajosa já cumprida:</b> ' + esc(res.melhor.nome) + ', ' + R.moeda(res.melhor.valor) + (res.melhor.paridade ? ', com paridade' : '') + '.</p>');
    else h.push('<p>Nenhuma regra voluntária cumprida na data do cálculo.' + (res.proxima ? ' A primeira a ser cumprida é ' + esc(res.proxima.nome) + ', em ' + D.formatar(res.proxima.dataCumprimento) + '.' : '') + '</p>');
    h.push('<p><b>Compulsória:</b> a partir de ' + D.formatar(D.paraIso(D.paraDia(c.data75) + 1)) + '.</p>');
    if (res.abono) {
      h.push('<p><b>Abono de permanência:</b> ' + (res.abono.jaDevido ? 'devido desde ' : 'será devido a partir de ') + D.formatar(res.abono.desde) + ' (' + esc(res.abono.regra) + ').' +
        (res.abono.estimativa ? ' Estimativa dos últimos ' + res.abono.mesesCobraveis + ' meses: ' + R.moeda(res.abono.estimativa) + '.' : '') + '</p>');
    }

    h.push('<table><thead><tr><th>Regra</th><th>Situação</th><th>Data</th><th>Valor</th><th>Reajuste</th></tr></thead><tbody>');
    res.regras.filter(function (r) { return r.aplicavel && r.situacao !== 'nao_cumprida'; }).forEach(function (r) {
      h.push('<tr><td>' + esc(r.nome) + '</td><td>' + SITUACAO[r.situacao] + '</td><td>' + (r.dataCumprimento ? D.formatar(r.dataCumprimento) : '—') + '</td><td>' +
        (r.valor ? R.moeda(r.valor) : '—') + '</td><td>' + (r.paridade ? 'Paridade' : 'Índice anual') + '</td></tr>');
    });
    h.push('</tbody></table>');

    h.push('<h2>6. Memória de cálculo e fundamento de cada regra</h2>');
    res.regras.filter(function (r) { return r.aplicavel && r.situacao !== 'nao_cumprida'; }).forEach(function (r) {
      h.push('<div class="rel-regra"><h3>' + esc(r.nome) + '</h3>');
      h.push('<table><thead><tr><th>Requisito</th><th>Exigido</th><th>Na data do cálculo</th><th>OK</th></tr></thead><tbody>');
      (r.requisitos || []).forEach(function (q) {
        h.push('<tr><td>' + esc(q.rotulo) + '</td><td>' + esc(q.texto) + '</td><td>' + esc(q.textoAtual) + '</td><td>' + (q.cumprido ? 'Sim' : 'Não') + '</td></tr>');
      });
      h.push('</tbody></table>');
      if (r.memoria && r.memoria.length) h.push('<ul>' + r.memoria.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>');
      h.push('<p><i>Fundamento:</i> ' + esc(r.fundamento) + '</p></div>');
    });

    h.push('<h2>7. Onde protocolar e documentos</h2>');
    h.push('<p><b>Protocolo:</b> ' + esc(ORGAOS[dados.orgao] || ORGAOS.executivo) + '.</p>');
    h.push('<p>Lista básica de documentos, a conferir com a Instrução Normativa IPREV/MA nº 02/2024 e com o órgão concessor: documento de identidade e CPF; comprovante de residência dos últimos 90 dias; número do PIS/PASEP; ato de nomeação e termo de posse; certidão de vida funcional; fichas financeiras com o salário de contribuição desde 07/1994; certidões de tempo de contribuição averbadas (INSS e outros regimes); portarias de licenças, suspensões e afastamentos; procuração, se for o caso.</p>');

    h.push('<div class="rel-aviso">Simulação baseada nos dados informados e na legislação vigente na data do cálculo, conforme a Portaria MTP 1.467/2022, Anexo II, aplicável ao Estado do Maranhão por não ter alterado sua legislação após a EC 103/2019. Não substitui a análise do IPREV/MA, do órgão concessor nem o parecer de advogado. Regras marcadas como direito adquirido dependem de prova documental do período.</div>');

    document.getElementById('relatorio').innerHTML = h.join('');
  }

  function imprimir(res, dados, escritorio) {
    gerar(res, dados, escritorio);
    var tituloAntigo = document.title;
    document.title = 'Simulacao aposentadoria - ' + (dados.nome || 'servidor');
    window.print();
    setTimeout(function () { document.title = tituloAntigo; }, 500);
  }

  A.relatorio = { gerar: gerar, imprimir: imprimir };
})(window.APMA = window.APMA || {});
