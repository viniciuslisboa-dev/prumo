# Prumo

**SaaS que calcula a aposentadoria do servidor estadual do Maranhão, regra por regra, com o fundamento legal de cada valor.**

🔗 **Acesse:** https://prumo-ma.netlify.app

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)
![Netlify](https://img.shields.io/badge/Netlify-00C7B7?style=flat&logo=netlify&logoColor=white)

## O problema

Calcular a aposentadoria de um servidor estadual exige testar várias regras de transição, contar o tempo em dias e montar a média salarial desde 1994. Feito à mão ou em planilha, leva horas e é fácil errar. O Prumo nasceu do pedido de uma advogada previdenciarista que precisava desse cálculo com segurança e documentado.

## Como funciona

1. **Servidor:** sexo, nascimento, cargo e órgão (com casos especiais, como professor da educação básica)
2. **Vínculos:** cada período no Estado, em outros entes ou no INSS, com licenças e tempo insalubre
3. **Remuneração:** verbas do contracheque e histórico de contribuições desde julho de 1994
4. **Resultado:** quadro de regras, valores, abono de permanência e relatório em PDF

## Destaques

- **15 regras** do regime próprio (RPPS) do Maranhão testadas em cada caso, com as datas de corte de 1998, 2003 e 2019
- Situação de cada regra: cumprida, a cumprir em data certa ou fora de alcance
- Média dos 80% maiores salários, integralidade, proporcionalidade e redutores, passo a passo
- Abono de permanência e estimativa de atrasados
- **Relatório em PDF** com a lei ao lado de cada número, pronto para anexar ao requerimento
- **Privacidade:** o cálculo roda no navegador; os dados do servidor não são enviados a nenhum servidor
- Contas de usuário (Supabase Auth) e planos avulso, mensal e anual
- Atualizado com a EC 140, de outubro de 2026

## Para quem

Advogados previdenciaristas, sindicatos e associações, setores de RH dos órgãos e os próprios servidores.

## Tecnologias

| Camada | Ferramenta |
| --- | --- |
| Interface | HTML, CSS, JavaScript (sem framework) |
| Motor de cálculo | JavaScript: contagem de tempo em dias, regras e médias |
| Contas e acesso | Supabase (Auth + PostgreSQL com RLS) |
| Hospedagem | Netlify |

## Estrutura do código

~~~
index.html, simulador.html, planos.html ...  # páginas do site
css/estilo.css                              # estilos
js/simulador.js                             # fluxo do simulador em 4 etapas
js/regras.js                                # as regras de aposentadoria
js/tempo.js, js/datas.js                    # contagem de tempo em dias
js/calculo.js, js/tabelas.js                # médias e valores
js/relatorio.js                             # relatório em PDF
js/conta.js, js/paginas-conta.js            # login, cadastro e plano
js/supabase-config.js                       # URL e chave pública do Supabase
~~~

## Aviso

O resultado é uma estimativa para apoio ao atendimento e não substitui a análise do órgão previdenciário.

## Autor

**Vinicius Gabriel Lisboa Silva** · [LinkedIn](https://www.linkedin.com/in/viniciuslisboa-dev/) · [GitHub](https://github.com/viniciuslisboa-dev) · vinicius.lisboa.dev@gmail.com
