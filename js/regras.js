/* =========================================================================
   regras.js — As regras de aposentadoria do RPPS do Maranhão.

   O Maranhão não fez reforma própria após a EC 103/2019. Por isso valem as
   regras anteriores, consolidadas na Portaria MTP 1.467/2022, Anexo II
   (EC 103, art. 10, § 7º; LC estadual 219/2019).

   Cada regra tem:
   - id, nome, grupo e fundamento legal
   - aplicavel(ctx): quem pode usar (datas de ingresso, cargo, etc.)
   - requisitos(ctx, data): lista de requisitos medidos naquela data
   - valor(ctx, dataDireito): cálculo do provento com memória de cálculo

   O "ctx" (contexto) reúne os dados do servidor. É montado em analisar().
   ========================================================================= */
(function (A) {
  'use strict';
  var D = A.datas, T = A.tempo, C = A.calculo;
  var ANO = 365;

  /* ---------- auxiliares ---------- */

  function H(ctx) { return ctx.sexo === 'M'; }
  function porSexo(ctx, homem, mulher) { return H(ctx) ? homem : mulher; }
  function tempos(ctx, data) {
    if (!ctx._cache[data]) ctx._cache[data] = T.apurar(ctx.vinculos, data, ctx.cfg);
    return ctx._cache[data];
  }
  function idadeDecimal(ctx, data) { return (D.paraDia(data) - D.paraDia(ctx.nascimento)) / 365.2425; }
  function moeda(v) {
    return v === null || v === undefined ? '—' :
      'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function pct(v) { return (v * 100).toFixed(2).replace('.', ',') + '%'; }

  /** Requisito de idade mínima (anos completos) */
  function reqIdade(ctx, data, anos, rotulo) {
    var atual = D.idade(ctx.nascimento, data);
    return {
      tipo: 'idade', rotulo: rotulo || 'Idade', exigido: anos, atual: idadeDecimal(ctx, data),
      cumprido: atual >= anos, texto: anos + ' anos', textoAtual: atual + ' anos',
      dataAlvo: D.somarAnos(ctx.nascimento, anos)
    };
  }

  /** Requisito de tempo (em anos, comparado em dias de 365) */
  function reqTempo(rotulo, diasAtuais, anosExigidos, extraDias) {
    var exig = D.anosEmDias(anosExigidos) + (extraDias || 0);
    return {
      tipo: 'tempo', rotulo: rotulo, exigido: exig, atual: diasAtuais, cumprido: diasAtuais >= exig,
      texto: D.amdTexto(exig), textoAtual: D.amdTexto(diasAtuais)
    };
  }

  /** Requisito de data: ter ingressado até certa data */
  function reqIngresso(ctx, limite, rotulo) {
    var ok = !!ctx.ingresso && ctx.ingresso <= limite;
    return {
      tipo: 'data', rotulo: rotulo || 'Ingresso no serviço público', exigido: limite, atual: ctx.ingresso,
      cumprido: ok, texto: 'até ' + D.formatar(limite), textoAtual: ctx.ingresso ? D.formatar(ctx.ingresso) : 'não informado'
    };
  }

  /** Remuneração do cargo para integralidade, com a regra do art. 22 da LC 73 */
  function baseIntegral(ctx, aplicarArt22, memoria) {
    var r = ctx.remuneracao;
    memoria.push('Remuneração do cargo efetivo: ' + moeda(r));
    if (aplicarArt22 && ctx.cfg.aplicarArt22 && ctx.promocaoRecente > 0) {
      r = C.arred(r - ctx.promocaoRecente);
      memoria.push('Menos promoção com menos de 5 anos de contribuição (LC 73/2004, art. 22): ' +
        moeda(ctx.promocaoRecente) + ' → ' + moeda(r));
    }
    return r;
  }

  /** Base pela média, limitada à remuneração do cargo */
  function baseMedia(ctx, memoria) {
    if (ctx.media === null || ctx.media === undefined) {
      memoria.push('Média não calculada: informe o histórico de remunerações a partir de 07/1994.');
      return null;
    }
    var b = ctx.media;
    memoria.push('Média dos 80% maiores salários de contribuição desde 07/1994: ' + moeda(b));
    if (ctx.remuneracao > 0 && b > ctx.remuneracao) {
      b = ctx.remuneracao;
      memoria.push('Limitada à remuneração do cargo efetivo (Anexo II, art. 10, § 3º): ' + moeda(b));
    }
    return b;
  }

  /** Limites finais: teto do INSS para quem entrou após a previdência complementar e piso do salário mínimo */
  function limitesFinais(ctx, v, memoria) {
    if (v === null) return null;
    if (ctx.sujeitoTetoRPC && v > ctx.cfg.tetoRGPS) {
      v = ctx.cfg.tetoRGPS;
      memoria.push('Limitado ao teto do INSS (ingresso após a previdência complementar, CF, art. 40, § 14): ' + moeda(v));
    }
    if (v < ctx.cfg.salarioMinimo) {
      v = ctx.cfg.salarioMinimo;
      memoria.push('Elevado ao salário mínimo (CF, art. 40, § 2º): ' + moeda(v));
    }
    return C.arred(v);
  }

  /** Fração de proporcionalidade: tempo de contribuição ÷ tempo da integral */
  function fracao(ctx, diasContrib, memoria) {
    var anos = ctx.professor ? porSexo(ctx, 30, 25) : porSexo(ctx, 35, 30);
    var f = Math.min(1, diasContrib / D.anosEmDias(anos));
    memoria.push('Proporcionalidade: ' + diasContrib + ' dias ÷ ' + D.anosEmDias(anos) + ' dias (' + anos +
      ' anos' + (ctx.professor ? ', divisor do magistério — STF, Tema 1462' : '') + ') = ' + pct(f));
    return f;
  }

  function resultadoIntegral(ctx, memoria, aplicarArt22) {
    var b = baseIntegral(ctx, aplicarArt22, memoria);
    memoria.push('Integralidade: provento igual à remuneração do cargo, com paridade.');
    return { valor: limitesFinais(ctx, b, memoria), memoria: memoria, paridade: true, forma: 'Integralidade e paridade' };
  }

  function resultadoMedia(ctx, memoria, dataDireito, proporcional) {
    var b = baseMedia(ctx, memoria);
    if (b === null) return { valor: null, memoria: memoria, paridade: false, forma: 'Média' };
    var v = b;
    if (proporcional) {
      var f = fracao(ctx, tempos(ctx, dataDireito).contribuicao, memoria);
      v = C.arred(b * f);
      memoria.push('Valor proporcional: ' + moeda(b) + ' × ' + pct(f) + ' = ' + moeda(v));
    }
    memoria.push('Reajuste anual pelo índice do Estado, sem paridade (Anexo II, art. 11).');
    return { valor: limitesFinais(ctx, v, memoria), memoria: memoria, paridade: false, forma: proporcional ? 'Média proporcional' : 'Média' };
  }

  /** Direito adquirido só faz sentido para quem já trabalhava antes da data de corte */
  function temVinculoAte(ctx, limite) {
    var ok = ctx.vinculos.some(function (v) { return v.inicio && v.inicio <= limite; });
    return ok ? { ok: true } : { ok: false, motivo: 'Nenhum vínculo começou antes de ' + D.formatar(limite) + '.' };
  }

  /* ---------- definição das regras ---------- */

  var REGRAS = [];

  /* 1. Compulsória aos 75 anos */
  REGRAS.push({
    id: 'compulsoria', grupo: 'Compulsória', vigencia: '1988-10-05', nome: 'Aposentadoria compulsória aos 75 anos',
    fundamento: 'CF, art. 40, § 1º, II (EC 88/2015); LC 152/2015; LC 73/2004, art. 25; Portaria MTP 1.467, art. 177 e Anexo II, art. 1º, II',
    aplicavel: function () { return { ok: true }; },
    requisitos: function (ctx, d) { return [reqIdade(ctx, d, 75)]; },
    valor: function (ctx, dd) {
      var m = ['Vigora a partir do dia seguinte ao aniversário de 75 anos (LC 73/2004, art. 25).'];
      var r = resultadoMedia(ctx, m, dd, true);
      m.push('Antes da compulsória, o servidor pode optar por outra regra já cumprida (Portaria MTP 1.467, art. 174).');
      return r;
    }
  });

  /* 2. Regra permanente — idade e tempo de contribuição */
  function permanenteA(professor) {
    return {
      id: professor ? 'permanente_a_prof' : 'permanente_a', grupo: 'Regra permanente', vigencia: '2003-12-31',
      nome: professor ? 'Regra permanente do professor (média integral)' : 'Regra permanente por idade e tempo de contribuição',
      fundamento: 'CF, art. 40, § 1º, III, "a"' + (professor ? ', e § 5º' : '') + ' (redação EC 20/41); Portaria MTP 1.467, Anexo II, art. 1º, III, "a"' + (professor ? ', e art. 2º' : '') + '; Lei 10.887/2004, art. 1º',
      aplicavel: function (ctx) {
        if (professor && !ctx.professor) return { ok: false, motivo: 'Só para professor da educação básica com magistério exclusivo.' };
        return { ok: true };
      },
      requisitos: function (ctx, d) {
        var t = tempos(ctx, d);
        var r = [reqIdade(ctx, d, professor ? porSexo(ctx, 55, 50) : porSexo(ctx, 60, 55))];
        r.push(professor ? reqTempo('Tempo de magistério', t.magisterio, porSexo(ctx, 30, 25))
                         : reqTempo('Tempo de contribuição', t.contribuicao, porSexo(ctx, 35, 30)));
        r.push(reqTempo('Serviço público', t.servicoPublico, 10));
        r.push(reqTempo('No cargo efetivo', t.cargo, 5));
        return r;
      },
      valor: function (ctx, dd) { return resultadoMedia(ctx, [], dd, false); },
      daAbono: true
    };
  }
  REGRAS.push(permanenteA(false), permanenteA(true));

  /* 3. Regra permanente — por idade, proporcional */
  REGRAS.push({
    id: 'permanente_b', grupo: 'Regra permanente', vigencia: '2003-12-31', nome: 'Regra permanente por idade (proporcional)',
    fundamento: 'CF, art. 40, § 1º, III, "b" (redação EC 20/41); Portaria MTP 1.467, Anexo II, art. 1º, III, "b", e art. 10, § 4º',
    aplicavel: function () { return { ok: true }; },
    requisitos: function (ctx, d) {
      var t = tempos(ctx, d);
      return [reqIdade(ctx, d, porSexo(ctx, 65, 60)),
        reqTempo('Serviço público', t.servicoPublico, 10),
        reqTempo('No cargo efetivo', t.cargo, 5)];
    },
    valor: function (ctx, dd) { return resultadoMedia(ctx, [], dd, true); }
  });

  /* 4. EC 47, art. 3º — integralidade e paridade, ingresso até 16/12/1998 */
  REGRAS.push({
    id: 'ec47_art3', grupo: 'Transição', vigencia: '2003-12-31', nome: 'Transição da EC 47/2005, art. 3º (integralidade e paridade)',
    fundamento: 'EC 47/2005, art. 3º; Portaria MTP 1.467, Anexo II, art. 9º; STF, Tema 139',
    aplicavel: function (ctx) {
      return ctx.ingresso && ctx.ingresso <= ctx.cfg.dataEC20 ? { ok: true } :
        { ok: false, motivo: 'Exige ingresso no serviço público até 16/12/1998.' };
    },
    requisitos: function (ctx, d) {
      var t = tempos(ctx, d);
      var exigTC = D.anosEmDias(porSexo(ctx, 35, 30));
      var excesso = Math.max(0, t.contribuicao - exigTC);
      var reducaoDias = ctx.cfg.ec47ReducaoPor === 'dias' ? excesso : Math.floor(excesso / ANO) * ANO;
      var base = porSexo(ctx, 60, 55);
      var alvo = D.paraDia(D.somarAnos(ctx.nascimento, base)) - reducaoDias;
      var anosRed = reducaoDias / ANO;
      var reqI = {
        tipo: 'idade', rotulo: 'Idade (reduzida pelo tempo excedente)', exigido: base - anosRed,
        atual: idadeDecimal(ctx, d), cumprido: D.paraDia(d) >= alvo,
        texto: (Math.round((base - anosRed) * 100) / 100).toString().replace('.', ',') + ' anos',
        textoAtual: D.idade(ctx.nascimento, d) + ' anos', dataAlvo: D.paraIso(alvo)
      };
      return [reqIngresso(ctx, ctx.cfg.dataEC20), reqI,
        reqTempo('Tempo de contribuição', t.contribuicao, porSexo(ctx, 35, 30)),
        reqTempo('Serviço público', t.servicoPublico, 25),
        reqTempo('Na carreira', t.carreira, 15),
        reqTempo('No cargo efetivo', t.cargo, 5)];
    },
    valor: function (ctx) { var r = resultadoIntegral(ctx, [], true); r.memoria.push('Pensão derivada também com paridade (EC 47, art. 3º, par. único).'); return r; }
  });

  /* 5. EC 41, art. 6º — integralidade e paridade, ingresso até 31/12/2003 */
  function ec41art6(professor) {
    return {
      id: professor ? 'ec41_art6_prof' : 'ec41_art6', grupo: 'Transição', vigencia: '2003-12-31',
      nome: 'Transição da EC 41/2003, art. 6º' + (professor ? ', professor' : '') + ' (integralidade e paridade)',
      fundamento: 'EC 41/2003, art. 6º; EC 47/2005, art. 2º; Portaria MTP 1.467, Anexo II, art. 8º' + (professor ? ' e art. 2º' : '') + '; STF, Tema 139',
      aplicavel: function (ctx) {
        if (professor && !ctx.professor) return { ok: false, motivo: 'Só para professor da educação básica com magistério exclusivo.' };
        return ctx.ingresso && ctx.ingresso <= ctx.cfg.dataEC41 ? { ok: true } :
          { ok: false, motivo: 'Exige ingresso no serviço público até 31/12/2003.' };
      },
      requisitos: function (ctx, d) {
        var t = tempos(ctx, d);
        return [reqIngresso(ctx, ctx.cfg.dataEC41),
          reqIdade(ctx, d, professor ? porSexo(ctx, 55, 50) : porSexo(ctx, 60, 55)),
          professor ? reqTempo('Tempo de magistério', t.magisterio, porSexo(ctx, 30, 25))
                    : reqTempo('Tempo de contribuição', t.contribuicao, porSexo(ctx, 35, 30)),
          reqTempo('Serviço público', t.servicoPublico, 20),
          reqTempo('Na carreira', t.carreira, 10),
          reqTempo('No cargo efetivo', t.cargo, 5)];
      },
      valor: function (ctx) { return resultadoIntegral(ctx, [], true); },
      daAbono: true
    };
  }
  REGRAS.push(ec41art6(false), ec41art6(true));

  /* 6. EC 41, art. 2º — antecipada com redutor, ingresso até 16/12/1998 */
  function pedagio(ctx, anosBase, percentual) {
    var t98 = tempos(ctx, ctx.cfg.dataEC20).contribuicao;
    var bonus = 0;
    if (ctx.professor) bonus = Math.round(tempos(ctx, ctx.cfg.dataEC20).magisterio * porSexo(ctx, 0.17, 0.20));
    var falta = Math.max(0, D.anosEmDias(anosBase) - (t98 + bonus));
    return { extra: Math.round(falta * percentual), bonus: bonus, t98: t98 };
  }
  REGRAS.push({
    id: 'ec41_art2', grupo: 'Transição', vigencia: '2003-12-31', nome: 'Transição da EC 41/2003, art. 2º (média com redutor por idade)',
    fundamento: 'EC 41/2003, art. 2º; Portaria MTP 1.467, Anexo II, art. 7º',
    aplicavel: function (ctx) {
      return ctx.ingresso && ctx.ingresso <= ctx.cfg.dataEC20 ? { ok: true } :
        { ok: false, motivo: 'Exige ingresso em cargo efetivo até 16/12/1998.' };
    },
    requisitos: function (ctx, d) {
      var t = tempos(ctx, d);
      var p = pedagio(ctx, porSexo(ctx, 35, 30), 0.20);
      var req = reqTempo('Contribuição com pedágio de 20%' + (p.bonus ? ' (com bônus do magistério)' : ''),
        t.contribuicao + p.bonus, porSexo(ctx, 35, 30), p.extra);
      return [reqIngresso(ctx, ctx.cfg.dataEC20, 'Ingresso em cargo efetivo'),
        reqIdade(ctx, d, porSexo(ctx, 53, 48)), req, reqTempo('No cargo efetivo', t.cargo, 5)];
    },
    valor: function (ctx, dd, dataCumprimento) {
      var m = [];
      var r = resultadoMedia(ctx, m, dd, false);
      if (r.valor === null) return r;
      var ref = ctx.professor ? porSexo(ctx, 55, 50) : porSexo(ctx, 60, 55);
      var antecipado = ref - idadeDecimal(ctx, dd);
      var anos = antecipado <= 0 ? 0 : (ctx.cfg.ec41Art2ArredondarAnos === 'cima' ? Math.ceil(antecipado - 1e-9) : Math.floor(antecipado));
      var taxa = dataCumprimento && dataCumprimento <= '2005-12-31' ? 0.035 : 0.05;
      if (anos > 0) {
        var red = Math.min(1, anos * taxa);
        var v = C.arred(r.valor * (1 - red));
        m.push('Redutor: ' + anos + ' ano(s) antes de ' + ref + ' anos × ' + pct(taxa) + ' = ' + pct(red) +
          ' (Anexo II, art. 7º, § 1º) → ' + moeda(v));
        r.valor = limitesFinais(ctx, v, m);
      } else {
        m.push('Sem redutor: a idade de referência (' + ref + ' anos) já foi alcançada.');
      }
      return r;
    },
    daAbono: true
  });

  /* 7. Agentes comunitários de saúde e de combate às endemias (EC 140/2026) */
  function idadeACS(ctx, d) {
    var tab = d <= '2030-12-31' ? [52, 50] : d <= '2035-12-31' ? [54, 52] : d <= '2040-12-31' ? [56, 54] : [60, 57];
    return porSexo(ctx, tab[0], tab[1]);
  }
  REGRAS.push({
    id: 'ec140_art3', grupo: 'Especial', vigencia: '2026-10-16', nome: 'Agente comunitário ou de endemias — EC 140/2026, art. 3º',
    fundamento: 'EC 140/2026, art. 3º, §§ 1º a 5º',
    aplicavel: function (ctx) {
      if (!ctx.acs) return { ok: false, motivo: 'Só para agente comunitário de saúde ou de combate às endemias.' };
      return ctx.ingresso && ctx.ingresso <= ctx.cfg.dataEC140 ? { ok: true } : { ok: false, motivo: 'Exige ingresso em cargo efetivo até 16/10/2026.' };
    },
    requisitos: function (ctx, d) {
      var t = tempos(ctx, d);
      var base = idadeACS(ctx, d);
      var excesso = Math.max(0, Math.min(t.contribuicao, t.atividadeACS) - D.anosEmDias(25));
      var red = Math.min(5, Math.floor(excesso / ANO));
      return [reqIngresso(ctx, ctx.cfg.dataEC140, 'Ingresso em cargo efetivo'),
        reqIdade(ctx, d, base - red, 'Idade (tabela do ano' + (red ? ', reduzida em ' + red + ' ano(s)' : '') + ')'),
        reqTempo('Tempo de contribuição', t.contribuicao, 25),
        reqTempo('Na atividade de agente', t.atividadeACS, 25)];
    },
    valor: function (ctx) { return resultadoIntegral(ctx, [], true); }
  });
  REGRAS.push({
    id: 'ec140_art4', grupo: 'Especial', vigencia: '2026-10-16', nome: 'Agente comunitário ou de endemias — EC 140/2026, art. 4º (pontos)',
    fundamento: 'EC 140/2026, art. 4º',
    aplicavel: function (ctx) {
      if (!ctx.acs) return { ok: false, motivo: 'Só para agente comunitário de saúde ou de combate às endemias.' };
      return ctx.ingresso && ctx.ingresso <= ctx.cfg.dataEC140 ? { ok: true } : { ok: false, motivo: 'Exige ingresso em cargo efetivo até 16/10/2026.' };
    },
    requisitos: function (ctx, d) {
      var t = tempos(ctx, d);
      var pontos = (D.paraDia(d) - D.paraDia(ctx.nascimento) + t.contribuicao) / ANO;
      var exig = porSexo(ctx, 86, 83);
      return [reqIngresso(ctx, ctx.cfg.dataEC140, 'Ingresso em cargo efetivo'),
        reqIdade(ctx, d, porSexo(ctx, 63, 60)),
        reqTempo('Tempo de contribuição', t.contribuicao, 15),
        reqTempo('Na atividade de agente', t.atividadeACS, 10),
        { tipo: 'pontos', rotulo: 'Pontos (idade + contribuição)', exigido: exig, atual: pontos, cumprido: pontos >= exig,
          texto: exig + ' pontos', textoAtual: pontos.toFixed(2).replace('.', ',') + ' pontos' }];
    },
    valor: function (ctx) { return resultadoIntegral(ctx, [], true); }
  });

  /* 8. Direito adquirido até 16/12/1998 (texto original da CF, art. 40, III) */
  function da98(id, nome, fn) {
    return {
      id: id, grupo: 'Direito adquirido', nome: nome, dataFixa: 'dataEC20', conferir: true,
      fundamento: 'CF, art. 40, III, texto original; EC 20/1998, art. 3º; Portaria MTP 1.467, art. 179',
      aplicavel: function (ctx) { return temVinculoAte(ctx, ctx.cfg.dataEC20); },
      requisitos: fn.req, valor: fn.valor
    };
  }
  REGRAS.push(da98('da98_integral', 'Direito adquirido até 16/12/1998: tempo de serviço integral', {
    req: function (ctx, d) {
      var t = tempos(ctx, d);
      return [ctx.professor ? reqTempo('Tempo de magistério', t.magisterio, porSexo(ctx, 30, 25))
                            : reqTempo('Tempo de serviço', t.contribuicao, porSexo(ctx, 35, 30))];
    },
    valor: function (ctx) { return resultadoIntegral(ctx, ['Cálculo pela legislação da época, com a remuneração atual (Portaria, art. 179, § 2º).'], false); }
  }));
  REGRAS.push(da98('da98_proporcional', 'Direito adquirido até 16/12/1998: tempo de serviço proporcional', {
    req: function (ctx, d) { return [reqTempo('Tempo de serviço', tempos(ctx, d).contribuicao, porSexo(ctx, 30, 25))]; },
    valor: function (ctx) {
      var m = ['Cálculo pela legislação da época, com a remuneração atual (Portaria, art. 179, § 2º).'];
      var b = baseIntegral(ctx, false, m);
      var dias = tempos(ctx, ctx.cfg.dataEC20).contribuicao;
      var f = Math.min(1, dias / D.anosEmDias(porSexo(ctx, 35, 30)));
      m.push('Proporcional ao tempo até 16/12/1998: ' + D.amdTexto(dias) + ' ÷ ' + porSexo(ctx, 35, 30) + ' anos = ' + pct(f));
      return { valor: limitesFinais(ctx, C.arred(b * f), m), memoria: m, paridade: true, forma: 'Remuneração proporcional e paridade' };
    }
  }));

  /* 9. Direito adquirido até 31/12/2003 (regras da EC 20/1998) */
  function da03(id, nome, fn) {
    return {
      id: id, grupo: 'Direito adquirido', nome: nome, dataFixa: 'dataEC41', conferir: true, vigencia: '1998-12-16',
      fundamento: fn.fund, aplicavel: fn.apl || function (ctx) { return temVinculoAte(ctx, ctx.cfg.dataEC41); },
      requisitos: fn.req, valor: fn.valor, daAbono: true
    };
  }
  REGRAS.push(da03('da03_permanente', 'Direito adquirido até 31/12/2003: art. 40 da EC 20 (integral)', {
    fund: 'CF, art. 40, § 1º, III, "a", redação EC 20/1998; EC 41/2003, art. 3º; Portaria MTP 1.467, art. 179',
    req: function (ctx, d) {
      var t = tempos(ctx, d);
      return [reqIdade(ctx, d, ctx.professor ? porSexo(ctx, 55, 50) : porSexo(ctx, 60, 55)),
        ctx.professor ? reqTempo('Tempo de magistério', t.magisterio, porSexo(ctx, 30, 25))
                      : reqTempo('Tempo de contribuição', t.contribuicao, porSexo(ctx, 35, 30)),
        reqTempo('Serviço público', t.servicoPublico, 10), reqTempo('No cargo efetivo', t.cargo, 5)];
    },
    valor: function (ctx) { return resultadoIntegral(ctx, ['Cálculo pela legislação da época, com a remuneração atual (Portaria, art. 179, § 2º).'], false); }
  }));
  REGRAS.push(da03('da03_ec20art8', 'Direito adquirido até 31/12/2003: transição da EC 20, art. 8º (integral)', {
    fund: 'EC 20/1998, art. 8º; EC 41/2003, art. 3º; Portaria MTP 1.467, art. 179',
    apl: function (ctx) {
      return ctx.ingresso && ctx.ingresso <= ctx.cfg.dataEC20 ? { ok: true } : { ok: false, motivo: 'Exige ingresso em cargo efetivo até 16/12/1998.' };
    },
    req: function (ctx, d) {
      var t = tempos(ctx, d);
      var p = pedagio(ctx, porSexo(ctx, 35, 30), 0.20);
      return [reqIdade(ctx, d, porSexo(ctx, 53, 48)),
        reqTempo('Contribuição com pedágio de 20%', t.contribuicao + p.bonus, porSexo(ctx, 35, 30), p.extra),
        reqTempo('No cargo efetivo', t.cargo, 5)];
    },
    valor: function (ctx) { return resultadoIntegral(ctx, ['Cálculo pela legislação da época, com a remuneração atual (Portaria, art. 179, § 2º).'], false); }
  }));

  /* ---------- motor de análise ---------- */

  /** Primeira data em que todos os requisitos foram cumpridos (busca dia a dia) */
  function dataCumprimento(regra, ctx, inicio, fim) {
    var a = D.paraDia(inicio), b = D.paraDia(fim);
    for (var dia = a; dia <= b; dia++) {
      var iso = D.paraIso(dia);
      var reqs = regra.requisitos(ctx, iso);
      if (reqs.every(function (r) { return r.cumprido; })) return iso;
    }
    return null;
  }

  /**
   * Analisa todas as regras para os dados informados.
   * dados = { sexo, nascimento, dataSimulacao, professor, acs, vinculos,
   *           ingressoManual, verbas, promocaoRecente, historico, tabelas,
   *           contribuicaoMensal }
   */
  function analisar(dados) {
    var cfg = A.config.carregar();
    var ctx = {
      sexo: dados.sexo, nascimento: dados.nascimento, dataSimulacao: dados.dataSimulacao || D.hoje(),
      professor: !!dados.professor, acs: !!dados.acs, vinculos: dados.vinculos || [],
      cfg: cfg, _cache: {}
    };
    ctx.ingressoCalculado = T.dataIngresso(ctx.vinculos);
    ctx.ingresso = dados.ingressoManual || ctx.ingressoCalculado;
    ctx.remuneracao = C.remuneracaoCargo(dados.verbas);
    ctx.promocaoRecente = +dados.promocaoRecente || 0;
    ctx.mediaDetalhe = C.media(dados.historico, dados.tabelas);
    ctx.media = ctx.mediaDetalhe.valor;
    ctx.sujeitoTetoRPC = !!ctx.ingresso && ctx.ingresso >= cfg.dataRPC;

    var data75 = D.somarAnos(ctx.nascimento, 75);
    var inicioBusca = ctx.vinculos.reduce(function (m, v) { return v.inicio && v.inicio < m ? v.inicio : m; }, ctx.dataSimulacao);
    var atual = tempos(ctx, ctx.dataSimulacao);

    var resultados = REGRAS.map(function (regra) {
      var apl = regra.aplicavel(ctx);
      var r = { id: regra.id, nome: regra.nome, grupo: regra.grupo, fundamento: regra.fundamento, conferir: !!regra.conferir, aplicavel: apl.ok, motivo: apl.motivo };
      if (!apl.ok) return r;

      var fimBusca = data75;
      if (regra.dataFixa) fimBusca = cfg[regra.dataFixa];
      var dataReqs = regra.dataFixa ? cfg[regra.dataFixa] : ctx.dataSimulacao;
      r.requisitos = regra.requisitos(ctx, dataReqs);
      // A regra só gera direito a partir da sua vigência (ex.: EC 140 em 16/10/2026)
      var inicioRegra = regra.vigencia && regra.vigencia > inicioBusca ? regra.vigencia : inicioBusca;
      r.dataCumprimento = inicioRegra <= fimBusca ? dataCumprimento(regra, ctx, inicioRegra, fimBusca) : null;
      r.vigencia = regra.vigencia || null;

      if (regra.dataFixa) {
        r.situacao = r.dataCumprimento ? 'cumprida' : 'nao_cumprida';
      } else if (r.dataCumprimento && r.dataCumprimento <= ctx.dataSimulacao) {
        r.situacao = 'cumprida';
      } else if (r.dataCumprimento) {
        r.situacao = 'futura';
      } else {
        r.situacao = 'nao_alcanca';
      }
      if (regra.id === 'compulsoria') { r.situacao = ctx.dataSimulacao > data75 ? 'cumprida' : 'futura'; r.dataCumprimento = D.paraIso(D.paraDia(data75) + 1); }

      if (r.dataCumprimento && r.situacao !== 'nao_cumprida') {
        var dataValor = r.dataCumprimento > ctx.dataSimulacao ? r.dataCumprimento : ctx.dataSimulacao;
        if (regra.dataFixa) dataValor = ctx.dataSimulacao;
        var v = regra.valor(ctx, dataValor, r.dataCumprimento);
        r.valor = v.valor; r.memoria = v.memoria; r.paridade = v.paridade; r.forma = v.forma;
      }
      r.daAbono = !!regra.daAbono;
      return r;
    });

    /* Regra mais vantajosa entre as já cumpridas (empate: a que tem paridade) */
    var cumpridas = resultados.filter(function (r) { return r.situacao === 'cumprida' && r.valor && r.id !== 'compulsoria'; });
    cumpridas.sort(function (a, b) { return (b.valor - a.valor) || ((b.paridade ? 1 : 0) - (a.paridade ? 1 : 0)); });
    var melhor = cumpridas[0] || null;

    /* Próxima regra a ser cumprida */
    var futuras = resultados.filter(function (r) { return r.situacao === 'futura' && r.id !== 'compulsoria'; })
      .sort(function (a, b) { return a.dataCumprimento < b.dataCumprimento ? -1 : 1; });

    /* Abono de permanência: desde o cumprimento dos requisitos */
    var abonoRegras = resultados.filter(function (r) { return r.daAbono && r.dataCumprimento && (r.situacao === 'cumprida' || r.situacao === 'futura'); })
      .sort(function (a, b) { return a.dataCumprimento < b.dataCumprimento ? -1 : 1; });
    var abono = null;
    if (abonoRegras.length) {
      var ab = abonoRegras[0];
      var inicioAbono = ab.dataCumprimento;
      var meses = 0;
      if (inicioAbono <= ctx.dataSimulacao) {
        var i = inicioAbono.split('-').map(Number), f = ctx.dataSimulacao.split('-').map(Number);
        meses = Math.max(0, (f[0] - i[0]) * 12 + (f[1] - i[1]));
      }
      var mesesCobraveis = Math.min(meses, cfg.prescricaoMeses);
      var mensal = +dados.contribuicaoMensal || 0;
      abono = {
        regra: ab.nome, desde: inicioAbono, jaDevido: inicioAbono <= ctx.dataSimulacao,
        meses: meses, mesesCobraveis: mesesCobraveis, mensal: mensal,
        estimativa: mensal ? C.arred(mensal * mesesCobraveis) : null
      };
    }

    return {
      ctx: { sexo: ctx.sexo, nascimento: ctx.nascimento, dataSimulacao: ctx.dataSimulacao, idade: D.idade(ctx.nascimento, ctx.dataSimulacao),
        professor: ctx.professor, acs: ctx.acs, ingresso: ctx.ingresso, ingressoCalculado: ctx.ingressoCalculado,
        remuneracao: ctx.remuneracao, media: ctx.media, mediaDetalhe: ctx.mediaDetalhe, sujeitoTetoRPC: ctx.sujeitoTetoRPC,
        data75: data75, emAtividade: T.emAtividade(ctx.vinculos) },
      tempos: atual, regras: resultados, melhor: melhor, proxima: futuras[0] || null, abono: abono, cfg: cfg
    };
  }

  /**
   * Aposentadoria por invalidez (incapacidade permanente).
   * causa: "comum" | "grave" (acidente em serviço, moléstia profissional ou doença grave da LC 73, art. 24)
   *        | "acs_trabalho" (ACS/ACE com acidente ou doença do trabalho — EC 140, art. 5º)
   */
  function invalidez(dados, dataIncapacidade, causa) {
    var base = analisar(dados);
    var cfg = base.cfg;
    var ctx = {
      sexo: dados.sexo, nascimento: dados.nascimento, professor: !!dados.professor, acs: !!dados.acs,
      vinculos: dados.vinculos || [], cfg: cfg, _cache: {},
      ingresso: base.ctx.ingresso, remuneracao: base.ctx.remuneracao, media: base.ctx.media,
      promocaoRecente: 0, sujeitoTetoRPC: base.ctx.sujeitoTetoRPC
    };
    var m = [];
    var t = tempos(ctx, dataIncapacidade);
    var integral = causa === 'grave' || causa === 'acs_trabalho';
    var ate2003 = ctx.ingresso && ctx.ingresso <= cfg.dataEC41;
    var r;

    m.push('Lei aplicável: a da data de início da incapacidade fixada no laudo, ' + D.formatar(dataIncapacidade) + ' (Portaria, art. 176).');
    m.push('Tempo de contribuição nessa data: ' + D.amdTexto(t.contribuicao) + '.');

    if (causa === 'acs_trabalho' && ctx.acs && ctx.ingresso && ctx.ingresso <= cfg.dataEC140) {
      r = resultadoIntegral(ctx, m.concat(['Agente comunitário ou de endemias, invalidez por acidente ou doença do trabalho: integralidade e paridade (EC 140/2026, art. 5º).']), false);
      r.fundamento = 'EC 140/2026, art. 5º';
      return r;
    }
    if (ate2003) {
      m.push('Ingresso até 31/12/2003: cálculo sobre a remuneração do cargo, com paridade (EC 41, art. 6º-A, incluído pela EC 70/2012; Anexo II, art. 13).');
      var b = baseIntegral(ctx, false, m);
      var v = b;
      if (!integral) {
        var f = fracao(ctx, t.contribuicao, m);
        v = C.arred(b * f);
        m.push('Valor proporcional: ' + moeda(b) + ' × ' + pct(f) + ' = ' + moeda(v));
      } else {
        m.push('Causa grave, acidente em serviço ou moléstia profissional: proventos integrais (LC 73/2004, art. 24).');
      }
      r = { valor: limitesFinais(ctx, v, m), memoria: m, paridade: true, forma: integral ? 'Remuneração integral e paridade' : 'Remuneração proporcional e paridade' };
      r.fundamento = 'CF, art. 40, § 1º, I (redação EC 41); EC 41/2003, art. 6º-A (EC 70/2012); LC 73/2004, arts. 24 e 27; Anexo II, arts. 1º, I, e 13';
      return r;
    }
    m.push('Ingresso a partir de 01/01/2004: cálculo pela média, reajuste anual sem paridade (Lei 10.887/2004; Anexo II, arts. 10 e 11).');
    if (integral) m.push('Causa grave, acidente em serviço ou moléstia profissional: 100% da média (LC 73/2004, art. 24).');
    r = resultadoMedia(ctx, m, dataIncapacidade, !integral);
    r.fundamento = 'CF, art. 40, § 1º, I (redação EC 41); Lei 10.887/2004; LC 73/2004, arts. 24 e 27; Anexo II, arts. 1º, I, e 10';
    return r;
  }

  A.regras = { REGRAS: REGRAS, analisar: analisar, invalidez: invalidez, moeda: moeda, pct: pct };
})(typeof window !== 'undefined' ? (window.APMA = window.APMA || {}) : (globalThis.APMA = globalThis.APMA || {}));
