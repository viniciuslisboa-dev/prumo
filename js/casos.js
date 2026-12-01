/* =========================================================================
   casos.js — Salvar, abrir, excluir, exportar e importar casos.

   Os casos ficam no armazenamento do navegador (localStorage). Na versão
   com login e assinatura, este arquivo será trocado para salvar no banco de
   dados, sem mudar o resto do sistema.
   ========================================================================= */
(function (A) {
  'use strict';
  var CHAVE = 'apma.casos';

  function todos() {
    try { return JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch (e) { return {}; }
  }
  function gravar(mapa) { localStorage.setItem(CHAVE, JSON.stringify(mapa)); }

  function salvar(dados, id) {
    var mapa = todos();
    id = id || ('c' + Date.now());
    mapa[id] = { id: id, nome: dados.nome || 'Servidor sem nome', salvoEm: new Date().toISOString(), dados: dados };
    gravar(mapa);
    return id;
  }

  function lista() {
    var mapa = todos();
    return Object.keys(mapa).map(function (k) { return mapa[k]; })
      .sort(function (a, b) { return a.salvoEm < b.salvoEm ? 1 : -1; });
  }

  function abrir(id) { return todos()[id] || null; }

  function excluir(id) { var m = todos(); delete m[id]; gravar(m); }

  function exportar() {
    var blob = new Blob([JSON.stringify(todos(), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'prumo-casos-' + A.datas.hoje() + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function importar(texto) {
    var novo = JSON.parse(texto);
    var mapa = todos(), n = 0;
    Object.keys(novo).forEach(function (k) { if (novo[k] && novo[k].dados) { mapa[k] = novo[k]; n++; } });
    gravar(mapa);
    return n;
  }

  A.casos = { salvar: salvar, lista: lista, abrir: abrir, excluir: excluir, exportar: exportar, importar: importar };
})(window.APMA = window.APMA || {});
