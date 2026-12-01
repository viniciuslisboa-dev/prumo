/* =========================================================================
   tempo.js — Contagem de tempo a partir dos vínculos do servidor.

   Cada vínculo informado no simulador tem este formato:
   {
     descricao: "Professor — SEDUC",
     inicio: "2001-03-15", fim: "" (vazio = ainda trabalha nele),
     regime: "RPPS-MA" | "Outro RPPS" | "INSS",
     servicoPublico: true,   // conta como tempo de serviço público
     efetivo: true,          // cargo efetivo (decide a data de ingresso)
     cargoAtual: true,       // é o cargo em que vai se aposentar
     carreiraAtual: false,   // outro cargo da mesma carreira do cargo atual
     magisterio: true,       // funções de magistério na educação básica
     especial: false,        // exposição a agentes nocivos (insalubre)
     acs: false,             // agente comunitário de saúde ou de endemias
     diasDescontar: 0        // faltas, licenças sem vencimento, suspensões
   }

   Regras aplicadas:
   - Tempo em dias; ano de 365 e mês de 30 (Estatuto, art. 169, § 1º).
   - Tempo concomitante conta uma vez só (Estatuto, art. 171, § 1º).
   - Licença para interesses particulares não conta (Estatuto, art. 151, § 2º):
     o usuário informa esses dias em "diasDescontar".
   ========================================================================= */
(function (A) {
  'use strict';
  var D = A.datas;

  /** Junta intervalos [ini, fim] (em dias) que se sobrepõem e soma os dias */
  function somaUniao(intervalos) {
    if (!intervalos.length) return 0;
    intervalos.sort(function (a, b) { return a[0] - b[0]; });
    var total = 0, atual = intervalos[0].slice();
    for (var i = 1; i < intervalos.length; i++) {
      var x = intervalos[i];
      if (x[0] <= atual[1] + 1) { atual[1] = Math.max(atual[1], x[1]); }
      else { total += atual[1] - atual[0] + 1; atual = x.slice(); }
    }
    return total + atual[1] - atual[0] + 1;
  }

  /** Recorta um vínculo até a data-limite (inclusive). Devolve [ini, fim] ou null. */
  function recorte(v, limite) {
    var ini = D.paraDia(v.inicio);
    if (ini === null) return null;
    var fim = v.fim ? D.paraDia(v.fim) : Infinity;
    fim = Math.min(fim, limite);
    if (fim < ini) return null;
    return [ini, fim];
  }

  /**
   * Soma os dias dos vínculos que passam no filtro, até a data-limite,
   * sem contar dias concomitantes e descontando os dias não computáveis.
   */
  function soma(vinculos, limite, filtro) {
    var intervalos = [], descontos = 0;
    vinculos.forEach(function (v) {
      if (filtro && !filtro(v)) return;
      var r = recorte(v, limite);
      if (!r) return;
      intervalos.push(r);
      descontos += Math.min(+v.diasDescontar || 0, r[1] - r[0] + 1);
    });
    return Math.max(0, somaUniao(intervalos) - descontos);
  }

  /**
   * Data de ingresso no serviço público para as regras de transição:
   * a posse mais antiga entre cargos efetivos sucessivos, sem interrupção,
   * que terminam no cargo atual (Portaria MTP 1.467, art. 166).
   */
  function dataIngresso(vinculos) {
    var efetivos = vinculos.filter(function (v) { return v.efetivo && v.servicoPublico && v.inicio; })
      .map(function (v) {
        return { ini: D.paraDia(v.inicio), fim: v.fim ? D.paraDia(v.fim) : Infinity, atual: !!v.cargoAtual };
      })
      .sort(function (a, b) { return a.ini - b.ini; });
    if (!efetivos.length) return null;

    var idx = -1;
    efetivos.forEach(function (e, i) { if (e.atual) idx = i; });
    if (idx < 0) idx = efetivos.length - 1;

    var inicio = efetivos[idx].ini;
    var alcance = efetivos[idx].ini;
    // Volta no tempo enquanto houver vínculo efetivo encostado (até 1 dia de intervalo)
    var mudou = true;
    while (mudou) {
      mudou = false;
      for (var i = 0; i < efetivos.length; i++) {
        var e = efetivos[i];
        if (e.ini < alcance && e.fim >= alcance - 1) {
          alcance = e.ini; inicio = Math.min(inicio, e.ini); mudou = true;
        }
      }
    }
    return D.paraIso(inicio);
  }

  /** Verdadeiro se algum vínculo continua aberto (o tempo segue correndo) */
  function emAtividade(vinculos) {
    return vinculos.some(function (v) { return v.inicio && !v.fim; });
  }

  /**
   * Fotografia de todos os tempos numa data (passada ou futura). Para datas
   * futuras, supõe que o servidor continua no(s) vínculo(s) em aberto.
   */
  function apurar(vinculos, dataIso, cfg) {
    var limite = D.paraDia(dataIso);
    var corteEspecial = D.paraDia(cfg.dataEC103) - 1; // até 12/11/2019
    var t = {
      data: dataIso,
      contribuicao: soma(vinculos, limite),
      servicoPublico: soma(vinculos, limite, function (v) { return v.servicoPublico; }),
      cargo: soma(vinculos, limite, function (v) { return v.cargoAtual; }),
      carreira: soma(vinculos, limite, function (v) { return v.cargoAtual || v.carreiraAtual; }),
      magisterio: soma(vinculos, limite, function (v) { return v.magisterio; }),
      atividadeACS: soma(vinculos, limite, function (v) { return v.acs; }),
      especial: soma(vinculos, Math.min(limite, corteEspecial), function (v) { return v.especial; })
    };
    return t;
  }

  A.tempo = { somaUniao: somaUniao, soma: soma, apurar: apurar, dataIngresso: dataIngresso, emAtividade: emAtividade };
})(typeof window !== 'undefined' ? (window.APMA = window.APMA || {}) : (globalThis.APMA = globalThis.APMA || {}));
