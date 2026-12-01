/* =========================================================================
   datas.js — Funções de data usadas em todo o sistema.

   Todas as datas circulam no formato "AAAA-MM-DD" (texto), que é o formato
   que os campos <input type="date"> já usam. Para fazer contas, convertemos
   a data em um número de dias (dia 0 = 01/01/1970).
   ========================================================================= */
(function (A) {
  'use strict';

  var MS_DIA = 86400000;

  /** "2026-11-22" -> número de dias desde 01/01/1970 */
  function paraDia(iso) {
    if (!iso) return null;
    var p = String(iso).split('-');
    if (p.length !== 3) return null;
    var t = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    return isNaN(t) ? null : Math.round(t / MS_DIA);
  }

  /** número de dias -> "AAAA-MM-DD" */
  function paraIso(dia) {
    var d = new Date(dia * MS_DIA);
    return d.getUTCFullYear() + '-' +
      String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(d.getUTCDate()).padStart(2, '0');
  }

  /** Data de hoje em "AAAA-MM-DD" (fuso local) */
  function hoje() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0');
  }

  /** Soma anos a uma data. 29/02 + 1 ano vira 01/03. */
  function somarAnos(iso, anos) {
    var p = iso.split('-').map(Number);
    var t = new Date(Date.UTC(p[0] + anos, p[1] - 1, p[2]));
    if (t.getUTCMonth() !== p[1] - 1) t = new Date(Date.UTC(p[0] + anos, p[1], 1));
    return paraIso(Math.round(t.getTime() / MS_DIA));
  }

  /** Idade em anos completos na data informada */
  function idade(nascimento, data) {
    var n = nascimento.split('-').map(Number);
    var d = data.split('-').map(Number);
    var anos = d[0] - n[0];
    if (d[1] < n[1] || (d[1] === n[1] && d[2] < n[2])) anos--;
    return anos;
  }

  /** "2026-11-22" -> "22/11/2026" */
  function formatar(iso) {
    if (!iso) return '—';
    var p = iso.split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  /**
   * Converte um total de dias em anos, meses e dias, com o ano de 365 dias e
   * o mês de 30 dias (Estatuto, art. 169, § 1º; Portaria MTP 1.467, art. 186).
   */
  function amd(dias) {
    dias = Math.max(0, Math.round(dias));
    var anos = Math.floor(dias / 365);
    var resto = dias - anos * 365;
    var meses = Math.floor(resto / 30);
    return { anos: anos, meses: meses, dias: resto - meses * 30 };
  }

  /** Texto amigável: "32 anos, 4 meses e 10 dias" */
  function amdTexto(dias) {
    var x = amd(dias);
    var partes = [];
    if (x.anos) partes.push(x.anos + (x.anos === 1 ? ' ano' : ' anos'));
    if (x.meses) partes.push(x.meses + (x.meses === 1 ? ' mês' : ' meses'));
    if (x.dias || !partes.length) partes.push(x.dias + (x.dias === 1 ? ' dia' : ' dias'));
    if (partes.length === 1) return partes[0];
    return partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1];
  }

  /** Anos em dias pela convenção de 365 dias por ano */
  function anosEmDias(anos) { return Math.round(anos * 365); }

  A.datas = {
    paraDia: paraDia, paraIso: paraIso, hoje: hoje, somarAnos: somarAnos,
    idade: idade, formatar: formatar, amd: amd, amdTexto: amdTexto,
    anosEmDias: anosEmDias
  };
})(typeof window !== 'undefined' ? (window.APMA = window.APMA || {}) : (globalThis.APMA = globalThis.APMA || {}));
