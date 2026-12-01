/* =========================================================================
   config.js — Parâmetros que o advogado pode ajustar sem mexer no código.

   Cada parâmetro tem um valor padrão e o motivo. Pontos que ainda dependem
   de confirmação jurídica estão marcados com "conferir: true". A tela
   "Ajustes" do simulador permite trocar esses valores; a escolha fica salva
   no navegador.
   ========================================================================= */
(function (A) {
  'use strict';

  var PADRAO = {
    /* Datas de corte das regras de transição */
    dataEC20: '1998-12-16',          // publicação da EC 20/1998
    dataEC41: '2003-12-31',          // publicação da EC 41/2003
    dataEC103: '2019-11-13',         // EC 103/2019: fim da conversão de tempo especial
    dataEC140: '2026-10-16',         // EC 140/2026 (ACS e ACE)

    /* Previdência complementar do Estado (Lei 11.636/2021).
       Previc: protocolo em 28/08/2025; Portaria 1.131 de 01/12/2025. */
    dataRPC: '2025-12-01',
    dataRPCConferir: true,

    /* Valores de referência atuais (atualizar todo ano) */
    salarioMinimo: 1621.00,          // 2026
    tetoRGPS: 8475.55,               // 2026
    anoReferencia: 2026,

    /* EC 47, art. 3º: a redução de idade conta anos completos de
       contribuição acima de 35/30 ("anos") ou dia a dia ("dias"). */
    ec47ReducaoPor: 'anos',

    /* EC 41, art. 2º: anos antecipados contados para cima (conservador). */
    ec41Art2ArredondarAnos: 'cima',

    /* LC 73/2004, art. 22: excluir promoção com menos de 5 anos de
       contribuição (exceto invalidez e compulsória). */
    aplicarArt22: true,

    /* Contribuição de aposentados sobre a parte acima do teto do INSS */
    aliquotaInativos: 0.14,

    /* Prazo de prescrição para estimar atrasados do abono (meses) */
    prescricaoMeses: 60
  };

  var CHAVE = 'apma.config';

  function carregar() {
    var salvo = {};
    try { salvo = JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch (e) { salvo = {}; }
    var c = {};
    Object.keys(PADRAO).forEach(function (k) { c[k] = (k in salvo) ? salvo[k] : PADRAO[k]; });
    return c;
  }

  function salvar(novo) {
    try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch (e) { /* navegador sem armazenamento */ }
  }

  function restaurar() {
    try { localStorage.removeItem(CHAVE); } catch (e) { /* ignora */ }
  }

  A.config = { PADRAO: PADRAO, carregar: carregar, salvar: salvar, restaurar: restaurar };
})(typeof window !== 'undefined' ? (window.APMA = window.APMA || {}) : (globalThis.APMA = globalThis.APMA || {}));
