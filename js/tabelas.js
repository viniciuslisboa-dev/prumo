/* =========================================================================
   tabelas.js — Tabelas oficiais usadas no cálculo da média.

   1) Fatores de atualização dos salários de contribuição: publicados todo
      mês pelo Ministério da Previdência (Portaria de atualização). A média
      do RPPS usa o mesmo índice do INSS (Portaria MTP 1.467, Anexo II,
      art. 10, § 8º). Cada mês de início de benefício tem a sua tabela.
   2) Salário mínimo e teto do INSS de cada competência: piso e limite das
      remunerações na média (Anexo II, art. 10, § 2º).

   As tabelas são coladas pelo usuário no formato "MM/AAAA;valor", uma por
   linha, e ficam salvas no navegador. Sem tabela, o sistema calcula com os
   valores sem correção e avisa no resultado.
   ========================================================================= */
(function (A) {
  'use strict';

  var CHAVES = { fatores: 'apma.tab.fatores', minimo: 'apma.tab.minimo', teto: 'apma.tab.teto' };

  /** Converte "1.234,56" ou "1234.56" em número */
  function numero(txt) {
    if (txt === null || txt === undefined) return NaN;
    var s = String(txt).trim().replace(/\s/g, '').replace(/^R\$/, '');
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    return parseFloat(s);
  }

  /** "07/1994" ou "1994-07" -> "1994-07" */
  function competencia(txt) {
    var s = String(txt).trim();
    var m = s.match(/^(\d{1,2})[\/\-.](\d{4})$/);
    if (m) return m[2] + '-' + String(m[1]).padStart(2, '0');
    m = s.match(/^(\d{4})[\/\-.](\d{1,2})$/);
    if (m) return m[1] + '-' + String(m[2]).padStart(2, '0');
    return null;
  }

  /**
   * Lê um texto colado (de planilha ou PDF) e devolve
   * { dados: {"1994-07": 5.123, ...}, erros: ["linha 3: ..."] }
   */
  function lerTexto(texto) {
    var dados = {}, erros = [];
    String(texto || '').split(/\r?\n/).forEach(function (linha, i) {
      if (!linha.trim()) return;
      var partes = linha.split(/[;\t]/);
      if (partes.length < 2) partes = linha.trim().split(/\s+/);
      var c = competencia(partes[0]);
      var v = numero(partes[1]);
      if (!c || isNaN(v)) { erros.push('linha ' + (i + 1) + ': "' + linha.trim() + '"'); return; }
      dados[c] = v;
    });
    return { dados: dados, erros: erros };
  }

  function obter(nome) {
    try { return JSON.parse(localStorage.getItem(CHAVES[nome]) || '{}'); } catch (e) { return {}; }
  }
  function guardar(nome, dados) {
    try { localStorage.setItem(CHAVES[nome], JSON.stringify(dados)); } catch (e) { /* ignora */ }
  }
  function quantidade(nome) { return Object.keys(obter(nome)).length; }

  A.tabelas = {
    numero: numero, competencia: competencia, lerTexto: lerTexto,
    obter: obter, guardar: guardar, quantidade: quantidade
  };
})(typeof window !== 'undefined' ? (window.APMA = window.APMA || {}) : (globalThis.APMA = globalThis.APMA || {}));
