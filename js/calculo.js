/* =========================================================================
   calculo.js — Remuneração do cargo e média das contribuições.

   Média (Lei 10.887/2004, art. 1º; Portaria MTP 1.467, Anexo II, art. 10):
   1. Salários de contribuição desde 07/1994 (ou desde o início, se depois).
      O 13º entra como uma competência a mais (§ 7º).
   2. Nenhum valor abaixo do salário mínimo da época; nos meses de INSS,
      nenhum valor acima do teto do INSS da época (§ 2º).
   3. Cada valor é atualizado pelo fator da Portaria de atualização (§ 8º).
   4. Média simples dos 80% maiores valores. Usa-se a parte inteira de 80%
      do número de competências (mínimo de 1).
   5. Resultado limitado à remuneração do cargo efetivo (§ 3º).
   ========================================================================= */
(function (A) {
  'use strict';

  function arred(v) { return Math.round(v * 100) / 100; }

  /** Soma as verbas marcadas como "entra" (remuneração do cargo efetivo) */
  function remuneracaoCargo(verbas) {
    return arred((verbas || []).reduce(function (s, v) {
      return s + (v.entra ? (+v.valor || 0) : 0);
    }, 0));
  }

  /** Competência usada nas tabelas: o 13º ("2010-13") usa dezembro */
  function compTabela(c) { return /-13$/.test(c) ? c.slice(0, 5) + '12' : c; }

  /**
   * historico: [{ competencia: "2010-05" | "2010-13", valor: 3500, regime: "RPPS" | "INSS" }]
   * tabelas:   { fatores: {...}, minimo: {...}, teto: {...} }
   */
  function media(historico, tabelas) {
    tabelas = tabelas || {};
    var fatores = tabelas.fatores || {}, minimo = tabelas.minimo || {}, teto = tabelas.teto || {};
    var temFatores = Object.keys(fatores).length > 0;
    var avisos = [];
    var semFator = 0, semMinimo = 0;

    var linhas = (historico || [])
      .filter(function (h) { return h.competencia && h.competencia >= '1994-07' && +h.valor > 0; })
      .map(function (h) {
        var c = compTabela(h.competencia);
        var base = +h.valor;
        var obs = [];
        if (minimo[c] !== undefined) {
          if (base < minimo[c]) { base = minimo[c]; obs.push('elevado ao salário mínimo'); }
        } else { semMinimo++; }
        if (h.regime === 'INSS' && teto[c] !== undefined && base > teto[c]) {
          base = teto[c]; obs.push('limitado ao teto do INSS');
        }
        var fator = fatores[c];
        if (fator === undefined) { fator = 1; if (temFatores) semFator++; }
        return {
          competencia: h.competencia, regime: h.regime || 'RPPS', original: +h.valor,
          base: arred(base), fator: fator, atualizado: arred(base * fator), obs: obs.join('; ')
        };
      });

    if (!linhas.length) {
      return { valor: null, linhas: [], usados: 0, total: 0, avisos: ['Nenhuma remuneração a partir de 07/1994 foi informada.'] };
    }

    var ordenadas = linhas.slice().sort(function (a, b) { return b.atualizado - a.atualizado; });
    var usados = Math.max(1, Math.floor(linhas.length * 0.8));
    var corte = ordenadas[usados - 1].atualizado;
    var soma = 0;
    ordenadas.forEach(function (l, i) { l.considerado = i < usados; if (l.considerado) soma += l.atualizado; });

    if (!temFatores) avisos.push('Sem a tabela de fatores de atualização: a média usou os valores sem correção monetária.');
    else if (semFator) avisos.push(semFator + ' competência(s) sem fator na tabela foram usadas sem correção.');
    if (semMinimo) avisos.push('Sem a tabela de salário mínimo para ' + semMinimo + ' competência(s): o piso mensal não foi conferido.');

    linhas.sort(function (a, b) { return a.competencia < b.competencia ? -1 : 1; });
    return { valor: arred(soma / usados), linhas: linhas, usados: usados, total: linhas.length, menorConsiderado: corte, avisos: avisos };
  }

  A.calculo = { arred: arred, remuneracaoCargo: remuneracaoCargo, media: media };
})(typeof window !== 'undefined' ? (window.APMA = window.APMA || {}) : (globalThis.APMA = globalThis.APMA || {}));
