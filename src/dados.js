'use strict';
// DADOS FIXOS: 42 subtemas, transversais, símbolos, glossário e sensores.
// Linha da tabela: [orig, pt, linha, status, assunto, simbolos, en[], ptk[], fraco?]
const CATEGORIAS = [
  { n: 1, nome: 'Séries Banidas — Enxergando no Escuro', nota: 'O VÍDEO da série não entra (não temos acesso). Entram o ASSUNTO, o TEMA, os SÍMBOLOS e as PALAVRAS-CHAVE, usados como sementes para caçar matérias atuais em fontes públicas, traduzidas e com prova.' },
  { n: 2, nome: 'Sociedades Secretas', nota: 'Algumas existem de verdade (documentadas); outras só aparecem em alegações. Cada ficha diz qual é o caso.' },
  { n: 3, nome: 'Contaminação do Sistema', nota: 'Mistura de fatos científicos, debates reais e boatos. Separe sempre FATO, SINAL e HIPÓTESE.' },
  { n: 4, nome: 'Transvetigation — Agenda de Confusão de Gênero', nota: 'Tema monitorado só para observar como o assunto aparece na mídia e nas fontes. Não é afirmação do painel.' },
  { n: 5, nome: 'Controle Mental', nota: 'Um caso é documentado (MK Ultra). Os outros são alegações. O painel mostra a diferença.' },
  { n: 6, nome: 'Prelúdios do Fim', nota: 'Iniciativas oficiais reais lado a lado com interpretações. Compare com o documento oficial.' },
  { n: 7, nome: 'Conhecimento Oculto', nota: 'Tradições, números e monumentos. Alguns são reais e datados; a leitura simbólica é interpretação.' },
];

const T = [
  // ---------- 1 Séries Banidas ----------
  [1, 'Pizzagate', 'Pizzagate', 'Teoria de 2016 sobre uma rede de abuso ligada a políticos e uma pizzaria; polícia e imprensa não acharam prova.', 'SEM COMPROVAÇÃO', 'Palavras comuns (pizza, queijo, massa) lidas como código secreto em e-mails vazados de 2016.', ['pizza', 'olho que tudo vê', 'mapa de pizza'], ['pizzagate', 'pizza code', 'cheese pizza', 'Comet Ping Pong', 'coded language emails'], ['pizzagate', 'código da pizza', 'pizzaria conspiração']],
  [1, 'Pedovore', 'Pedovore', 'Termo usado na série para ligar abuso e suposto ritual de poderosos; não há definição pública confirmada.', 'TERMO NÃO CONFIRMADO', 'Alegações de ritual e abuso envolvendo elite.', ['ritual'], ['pedovore', 'elite ritual abuse', 'satanic ritual abuse claims'], ['pedovore', 'abuso ritual elite', 'ritual satânico acusação']],
  [1, 'Frazzledrip', 'Frazzledrip', 'Alegação viral de 2018 sobre um suposto vídeo de crime com políticos; nenhuma prova pública.', 'SEM COMPROVAÇÃO', 'Suposto vídeo citado em redes; nunca apresentado.', ['vídeo'], ['frazzledrip', 'frazzledrip claim'], ['frazzledrip']],
  [1, 'AdrenoChrome', 'Adrenocromo', 'Substância real (adrenalina oxidada). A ideia de que serve para rejuvenescer é boato sem prova.', 'MISTO', 'Substância química real vs. boato de "colheita" em pessoas.', ['frasco', 'sangue'], ['adrenochrome', 'adrenochrome harvesting claim'], ['adrenocromo', 'adrenocromo boato']],
  [1, 'SRC USA', 'SRC USA', 'Termo da série; definição pública não confirmada. Entra só como palavra-semente.', 'TERMO NÃO CONFIRMADO', 'Rede/sigla citada na série; sem fonte pública que explique.', [], ['SRC USA', 'ritual abuse network USA'], ['SRC USA', 'rede de abuso ritual EUA']],
  [1, 'PedoGate', 'Pedogate', 'Rótulo guarda-chuva (derivado de Pizzagate) para redes de abuso de poderosos. Casos reais existem (ex.: Epstein), mas o rótulo mistura fato e boato.', 'MISTO', 'Casos judiciais reais misturados com rumores.', ['olho que tudo vê'], ['pedogate', 'Epstein network', 'Epstein files', 'elite child trafficking'], ['pedogate', 'rede Epstein', 'arquivos Epstein', 'tráfico de crianças elite']],
  // ---------- 2 Sociedades Secretas ----------
  [2, 'Red Shoes Club', 'Clube do Sapato Vermelho', 'Suposto clube secreto de elite que só aparece em alegações, sem prova pública.', 'SEM COMPROVAÇÃO', 'Sapato vermelho como "sinal" de pertencimento.', ['sapato vermelho'], ['red shoes club', 'red shoes elite', 'red shoes symbol'], ['clube do sapato vermelho', 'sapato vermelho elite']],
  [2, 'Black Eye Club', 'Clube do Olho Roxo', 'Suposto clube de elite ligado a famosos com "olho roxo"; só alegações, sem prova pública.', 'SEM COMPROVAÇÃO', 'Olho roxo/machucado em famosos lido como sinal.', ['olho roxo'], ['black eye club', 'black eye symbol', 'bruised eye celebrity'], ['clube do olho roxo', 'olho roxo celebridade']],
  [2, 'Skull and Bones', 'Caveira e Ossos', 'Sociedade estudantil REAL da Universidade Yale, fundada em 1832.', 'DOCUMENTADO', 'Sociedade real; rituais e influência são pouco públicos.', ['caveira', '322', 'ossos cruzados'], ['skull and bones', 'Skull & Bones Yale', 'Yale secret society'], ['skull and bones', 'caveira e ossos', 'sociedade secreta yale']],
  [2, 'Bohemian Grove', 'Bosque Boêmio', 'Retiro anual REAL de um clube masculino na Califórnia, frequentado por gente poderosa.', 'DOCUMENTADO', 'Encontro anual com cerimônia "Cremation of Care".', ['coruja', 'cerimônia'], ['bohemian grove', 'Cremation of Care', 'Bohemian Club'], ['bohemian grove', 'bosque boêmio', 'clube boêmio']],
  [2, 'Maçonaria', 'Maçonaria', 'Fraternidade REAL com séculos de história, rituais e símbolos próprios.', 'DOCUMENTADO', 'Esquadro, compasso, piso xadrez, graus (até o 33).', ['esquadro e compasso', 'piso xadrez', 'olho que tudo vê', '33'], ['freemasonry', 'freemasons', 'masonic lodge', 'Grand Lodge'], ['maçonaria', 'maçons', 'loja maçônica', 'grande oriente']],
  [2, 'Illuminati', 'Illuminati', 'Ordem REAL da Baviera (1776), extinta por volta de 1785. Existência hoje não tem prova.', 'MISTO', 'Nome histórico usado hoje como rótulo para "elite oculta".', ['olho que tudo vê', 'pirâmide', 'um olho tampado'], ['illuminati', 'bavarian illuminati', 'new world order elite'], ['illuminati', 'iluminatis', 'nova ordem mundial']],
  // ---------- 3 Contaminação do Sistema ----------
  [3, 'Contaminados', 'Contaminados', 'Assunto geral: substâncias reais ou alegadas em comida, água, ar e remédios. Cada caso precisa de checagem.', 'MISTO', 'Contaminação alimentar, ambiental e de produtos.', [], ['contaminated food', 'toxic additives', 'glyphosate', 'contamination cover-up'], ['contaminados', 'alimento contaminado', 'água contaminada', 'agrotóxico'], true],
  [3, 'Black Gloo', 'Gosma Preta', 'Termo da série ligado à ideia de "gosma preta" (black goo); definição pública não confirmada.', 'TERMO NÃO CONFIRMADO', 'Substância escura citada em relatos; sem estudo público.', [], ['black goo', 'black gloo', 'morgellons'], ['gosma preta', 'black gloo', 'black goo']],
  [3, 'Flúor na Água', 'Flúor na Água', 'A fluoretação da água é REAL; órgãos de saúde apoiam em doses recomendadas, e há debate científico sobre doses.', 'DEBATE REAL', 'Fluoretação da água de abastecimento.', [], ['water fluoridation', 'fluoride in water', 'fluoride IQ study'], ['flúor na água', 'fluoretação', 'fluoreto água']],
  [3, 'Chemtrails', 'Rastros Químicos', 'O que se vê no céu são rastros de condensação; não há prova de programa secreto de pulverização.', 'SEM COMPROVAÇÃO', 'Riscos brancos no céu; geoengenharia é pesquisa real, separada do boato.', ['riscos no céu'], ['chemtrails', 'geoengineering spraying', 'stratospheric aerosol injection'], ['chemtrails', 'rastros químicos', 'geoengenharia', 'aerossol estratosférico']],
  [3, 'HAARP', 'HAARP', 'Instalação REAL de pesquisa da ionosfera no Alasca. Controle do clima não tem prova.', 'MISTO', 'Antenas de pesquisa vs. alegação de controle de clima/mente.', ['antenas'], ['HAARP', 'ionosphere research', 'weather modification'], ['haarp', 'ionosfera', 'modificação do clima']],
  [3, 'Poison Food', 'Comida Envenenada', 'Alegação de que ingredientes e aditivos prejudicam de propósito. Aditivos regulados existem; a intenção não tem prova.', 'MISTO', 'Aditivos, corantes, ultraprocessados.', [], ['poison food', 'food additives ban', 'ultra-processed food', 'food dyes ban'], ['comida envenenada', 'aditivos alimentares', 'ultraprocessados', 'corantes proibidos']],
  // ---------- 4 Transvetigation ----------
  [4, 'Agenda Trans', 'Agenda Trans', 'Tema monitorado: debate sobre identidade de gênero em leis, escolas, esporte e mídia. Só observamos como o assunto aparece.', 'DEBATE REAL', 'Leis, escolas, esporte e mídia.', [], ['trans agenda', 'gender identity law', 'gender policy schools', 'trans athletes ban'], ['agenda trans', 'identidade de gênero lei', 'ideologia de gênero', 'atletas trans']],
  [4, 'Segredos da Indústria', 'Segredos da Indústria', 'Termo da série sobre bastidores do entretenimento; sem prova pública geral.', 'TERMO NÃO CONFIRMADO', 'Bastidores de música, cinema e moda.', ['olho tampado'], ['industry secrets entertainment', 'music industry exposed', 'Hollywood secrets'], ['segredos da indústria', 'indústria musical bastidores', 'hollywood segredos'], true],
  [4, 'Invertidos', 'Invertidos', 'Termo da série para inversões de símbolos e valores; definição pública não confirmada.', 'TERMO NÃO CONFIRMADO', 'Símbolos de cabeça para baixo (ex.: cruz invertida).', ['cruz invertida'], ['inverted symbols', 'inversion symbolism', 'upside down cross'], ['símbolos invertidos', 'inversão simbólica', 'cruz invertida'], true],
  [4, 'Ritual de Baphomet', 'Ritual de Baphomet', 'Baphomet é figura simbólica do ocultismo; a estátua do Templo Satânico é real, e aparições em shows e moda são citadas.', 'MISTO', 'Estátua, bode, pentagrama em shows e moda.', ['chifre', 'pentagrama', 'bode'], ['baphomet', 'baphomet ritual', 'satanic temple statue', 'goat symbol'], ['baphomet', 'ritual de baphomet', 'templo satânico', 'bode símbolo']],
  [4, 'Agenda Cruzada', 'Agenda Cruzada', 'Termo da série: pautas de gênero, mídia e moda vistas como ligadas. É interpretação.', 'INTERPRETAÇÃO', 'Ligação entre pautas diferentes.', [], ['crossed agenda', 'coordinated narrative', 'gender media agenda'], ['agenda cruzada', 'pauta coordenada'], true],
  [4, 'Infected Fashion', 'Moda Infectada', 'Moda com símbolos ocultos ou provocativos em desfiles, clipes e premiações; observação cultural.', 'INTERPRETAÇÃO', 'Símbolos em desfiles e Met Gala.', ['chifre', 'olho tampado'], ['infected fashion', 'fashion occult symbols', 'met gala occult'], ['moda infectada', 'moda símbolos ocultos', 'desfile polêmico']],
  // ---------- 5 Controle Mental ----------
  [5, 'Escravos da Indústria', 'Escravos da Indústria', 'Termo da série: artistas supostamente controlados. Contratos abusivos existem; controle mental total não tem prova.', 'MISTO', 'Contratos, tutela, exploração de artistas.', ['borboleta Monarch'], ['industry slaves', 'artist exploitation contract', 'conservatorship celebrity'], ['escravos da indústria', 'artistas exploração contrato', 'tutela celebridade'], true],
  [5, 'MK Ultra', 'MK Ultra', 'Programa REAL da CIA (1953–73) com drogas e testes em pessoas; revelado em 1975 pela comissão Church.', 'DOCUMENTADO', 'Documentos da CIA liberados ao público.', ['borboleta Monarch'], ['MK Ultra', 'MKUltra', 'CIA mind control', 'Project MKUltra documents'], ['mk ultra', 'mkultra', 'controle mental cia']],
  [5, 'MK Beta Kitten', 'MK Beta Kitten', 'Alegação de "programação sexual", ligada a relatos de uma autora; sem prova independente.', 'SEM COMPROVAÇÃO', 'Relatos pessoais sem confirmação externa.', [], ['MK Beta Kitten', 'beta programming', 'kitten programming'], ['mk beta kitten', 'programação beta', 'beta kitten']],
  [5, 'MK Delta', 'MK Delta', 'MKDELTA existiu como programa da CIA para uso no exterior (documentado). A versão "programar assassinos" é alegação.', 'MISTO', 'Documento real vs. lenda do "candidato manchuriano".', [], ['MK Delta', 'MKDELTA', 'assassin programming claims', 'manchurian candidate'], ['mk delta', 'programação de assassinos', 'candidato manchuriano']],
  [5, 'Programação Controlada', 'Programação Controlada', 'Ideia de que pessoas ou públicos são moldados por condicionamento. Psicologia de massas é real; intenção oculta não tem prova.', 'INTERPRETAÇÃO', 'Condicionamento, propaganda, psicologia de massas.', [], ['mind control programming', 'behavioral conditioning', 'mass psychology'], ['programação controlada', 'condicionamento mental', 'controle da mente', 'psicologia de massas'], true],
  [5, 'Programação Preditiva', 'Programação Preditiva', 'Hipótese de que filmes e séries "preparam" o público para eventos futuros. Coincidências existem; intenção não tem prova.', 'INTERPRETAÇÃO', 'Ficção que "previu" fatos (ex.: Simpsons).', ['Simpsons'], ['predictive programming', 'Simpsons predicted', 'movie predicted event'], ['programação preditiva', 'simpsons previram', 'filme previu']],
  // ---------- 6 Prelúdios do Fim ----------
  [6, 'Apocalipse Orquestrado', 'Apocalipse Orquestrado', 'Ideia de que crises seriam planejadas para mudar o mundo. É interpretação; compare com documentos.', 'INTERPRETAÇÃO', 'Crises ligadas como se fossem um plano único.', [], ['orchestrated apocalypse', 'planned collapse', 'engineered crisis'], ['apocalipse orquestrado', 'colapso planejado', 'crise planejada']],
  [6, 'O Grande Reset', 'O Grande Reset', 'Great Reset: iniciativa REAL do Fórum Econômico Mundial (2020) para "recomeçar" a economia pós-pandemia.', 'DOCUMENTADO', 'Documento e site oficiais do WEF.', ['WEF', 'Davos'], ['great reset', 'WEF great reset', 'build back better', 'davos agenda'], ['grande reset', 'great reset', 'fórum econômico mundial', 'reconstruir melhor']],
  [6, 'Acordo Pandêmico', 'Acordo Pandêmico', 'Tratado da OMS negociado desde 2021 para respostas a pandemias. O texto oficial está no site da OMS.', 'DOCUMENTADO', 'Tratado, regulamento sanitário e soberania.', ['OMS'], ['pandemic agreement', 'WHO pandemic treaty', 'IHR amendments', 'pandemic accord'], ['acordo pandêmico', 'tratado pandêmico', 'tratado da oms', 'regulamento sanitário internacional']],
  [6, 'Robôs Humanoides', 'Robôs Humanoides', 'Robôs com forma humana: tecnologia REAL em expansão (fábricas, casas).', 'DOCUMENTADO', 'Optimus, Figure, Unitree e similares.', [], ['humanoid robots', 'humanoid robot', 'Optimus robot', 'Unitree humanoid'], ['robôs humanoides', 'robô humanoide', 'optimus', 'robô doméstico']],
  [6, '4th Revolution', '4ª Revolução', 'Quarta Revolução Industrial: conceito do livro de Klaus Schwab (2016) sobre fusão de IA, biotecnologia e mundo digital.', 'DOCUMENTADO', 'Livro e discursos oficiais do WEF.', ['WEF'], ['fourth industrial revolution', '4IR', 'Klaus Schwab'], ['quarta revolução industrial', '4ª revolução', 'klaus schwab']],
  [6, 'Transhumanismo', 'Transhumanismo', 'Movimento filosófico e tecnológico REAL sobre aprimorar o humano com tecnologia.', 'DOCUMENTADO', 'Chips cerebrais, implantes, fusão homem-máquina.', ['chip'], ['transhumanism', 'brain chip', 'neuralink', 'human enhancement', 'brain-computer interface'], ['transhumanismo', 'chip cerebral', 'neuralink', 'implante cerebral', 'aprimoramento humano']],
  // ---------- 7 Conhecimento Oculto ----------
  [7, 'Gematria', 'Gematria', 'Prática antiga de dar valor numérico a letras; hoje usada para "ligar" palavras e datas. A leitura é interpretação.', 'MISTO', 'Números de palavras, datas e nomes.', ['33', '322', '666'], ['gematria', 'numerology news', 'date numerology'], ['gematria', 'numerologia', 'valor numérico letras']],
  [7, 'Frequência', 'Frequência', 'Ideia de que sons e frequências (432 Hz, 528 Hz) afetam corpo e mente. Acústica é real; efeitos fortes não têm prova.', 'INTERPRETAÇÃO', 'Hertz, afinação, infrassom.', [], ['432 Hz', 'frequency mind control', 'infrasound', 'solfeggio frequencies'], ['frequência 432', 'infrassom', 'frequências solfeggio'], true],
  [7, 'Conhecimento Antigo', 'Conhecimento Antigo', 'Civilizações antigas e mistérios históricos reais, com leituras simbólicas por cima.', 'MISTO', 'Sítios antigos, textos e monumentos.', ['pirâmide'], ['ancient knowledge', 'lost civilization', 'Gobekli Tepe', 'ancient astronaut'], ['conhecimento antigo', 'civilização perdida', 'göbekli tepe', 'sabedoria antiga'], true],
  [7, 'Georgia Guidestones', 'Pedras Guias da Geórgia', 'Monumento REAL (1980) com 10 "guias" em várias línguas; danificado por explosão e demolido em 2022.', 'DOCUMENTADO', 'Texto gravado pedindo população de 500 milhões.', ['pedras'], ['georgia guidestones', 'guidestones demolished', '500 million population'], ['pedras guias da geórgia', 'georgia guidestones', 'guidestones']],
  [7, 'Fallen Angels', 'Anjos Caídos', 'Tradição religiosa (Livro de Enoque, Gênesis 6) sobre seres que desceram à Terra.', 'DOCUMENTADO', 'Nefilins e "vigilantes" em textos antigos.', ['asas'], ['fallen angels', 'Nephilim', 'Book of Enoch', 'watchers angels'], ['anjos caídos', 'nefilins', 'livro de enoque', 'vigilantes']],
  [7, 'The Enigma', 'O Enigma', 'Termo da série para códigos e mistérios que unem os temas; sem definição pública.', 'TERMO NÃO CONFIRMADO', 'Códigos, números e símbolos ocultos.', ['olho tampado'], ['hidden codes', 'cryptic symbols'], ['códigos ocultos', 'símbolos ocultos'], true],
];

// Perguntas-guia por categoria (Modo Entender)
const PERGUNTAS = {
  1: ['Quem afirma isso e qual a PRIMEIRA data em que apareceu?', 'Existe documento, decisão judicial ou investigação oficial — ou só repetição entre redes?', 'Se mais 5 fontes repetem, elas viram do mesmo lugar (cópia) ou são independentes?', 'Que parte é fato verificável e que parte é interpretação?'],
  2: ['A sociedade é documentada (registro, fundação, sede) ou só alegada?', 'O símbolo aparece também em contextos comuns sem relação? (probabilidade de coincidência)', 'Quem se beneficia de ligar este símbolo a esta sociedade?', 'Qual a fonte primária mais antiga que cita isso?'],
  3: ['Qual é o estudo, a norma ou o laudo (nome e data)?', 'A dose/quantidade importa? Cite o número, não só a palavra.', 'O que órgãos oficiais e cientistas independentes dizem — e onde discordam?', 'A notícia fala de um caso real ou generaliza para "tudo"?'],
  4: ['Estou separando o que é lei/política pública do que é opinião?', 'Que fontes de lados diferentes falam do mesmo fato?', 'A notícia trata de pessoas reais com respeito, ou só de rótulos?', 'O que é fato datado e o que é interpretação?'],
  5: ['Existe documento liberado (data, órgão) ou só relato pessoal?', 'O caso real documentado prova o caso alegado? (um não prova o outro)', 'Que explicações simples (contrato, marketing, moda) também servem?', 'O relato foi confirmado por alguém independente?'],
  6: ['O que diz o documento oficial (ONU, OMS, WEF, lei)? Leia o trecho original.', 'A notícia cita o texto ou só a opinião de alguém sobre ele?', 'O que já aconteceu de verdade e o que é só proposta/negociação?', 'Que data e que lugar? Iniciativa real não é o mesmo que "plano secreto".'],
  7: ['O monumento/texto existe e tem data? (fato) E o significado? (interpretação)', 'Se eu trocasse o número ou a letra, a "ligação" ainda aconteceria? (apofenia)', 'Quantas coincidências eu ignorei até achar esta?', 'Qual fonte antiga ou acadêmica trata disso?'],
};
const PERGUNTAS_GERAIS = [
  'Parecido NÃO é confirmado: o que falta para confirmar?',
  'O que mudaria minha opinião? Procure ativamente por isso.',
];

const TRANSVERSAIS = [
  ['Agenda 2030', 'Agenda 2030 (ONU)', 'Plano REAL da ONU (2015) com 17 Objetivos de Desenvolvimento Sustentável até 2030.', 'DOCUMENTADO', 'ODS, metas, relatórios nacionais.', ['ODS'], ['Agenda 2030', '2030 Agenda', 'SDG goals', 'sustainable development goals'], ['agenda 2030', 'ods', 'objetivos de desenvolvimento sustentável']],
  ['Agenda 21', 'Agenda 21 (ONU)', 'Plano REAL da ONU de 1992 (Rio-92) para desenvolvimento sustentável.', 'DOCUMENTADO', 'Rio-92 e planos locais.', [], ['Agenda 21', 'UN Agenda 21'], ['agenda 21']],
  ['Agenda globalista', 'Agenda globalista contra a humanidade', 'Interpretação de que órgãos internacionais agem contra os povos. Compare com documentos e leis reais.', 'INTERPRETAÇÃO', 'Governança global, tratados, soberania.', [], ['globalist agenda', 'globalism', 'new world order', 'global governance'], ['agenda globalista', 'globalismo', 'governança global', 'nova ordem mundial']],
  ['The Economist World Ahead', 'Capas da The Economist — The World Ahead', 'Edição anual REAL da revista The Economist com previsões; leitores procuram símbolos nas capas ano a ano.', 'DOCUMENTADO', 'Capas e ilustrações de The World Ahead.', ['olho tampado', 'pirâmide'], ['The Economist World Ahead', 'Economist cover symbols', 'The World Ahead cover'], ['the economist the world ahead', 'capa da economist', 'capa the world ahead']],
  ['Simpsons', 'Os Simpsons e desenhos (temporada + episódio + ano)', 'Série REAL. Só vale citar com temporada, episódio e ano; sem isso não é prova.', 'MISTO', 'Episódios que "previram" fatos.', [], ['Simpsons predicted', 'Simpsons episode predicted', 'Simpsons prediction'], ['simpsons previram', 'simpsons previu', 'os simpsons episódio']],
  ['Subliminar na cultura', 'Subliminar em propaganda, filme, clipe, premiação e show', 'Observação de símbolos em peças de cultura que depois aparecem em notícias. Interpretação precisa de data e prova.', 'INTERPRETAÇÃO', 'Clipes, comerciais, premiações, halftime, moda.', ['olho que tudo vê', 'chifre'], ['hidden symbolism', 'subliminal message', 'music video symbolism', 'halftime show symbolism', 'Grammy occult', 'Oscars symbolism', 'Met Gala symbols'], ['mensagem subliminar', 'simbolismo oculto', 'simbolismo clipe', 'simbolismo premiação', 'show do intervalo símbolos']],
  ['15 minute city', 'Cidade de 15 minutos', 'Conceito REAL de urbanismo (tudo a 15 min a pé/bike); críticos o ligam a controle de circulação.', 'DEBATE REAL', 'Zonas de baixa emissão, planejamento urbano.', [], ['15-minute city', '15 minute cities', 'low traffic neighbourhood', 'ULEZ'], ['cidade de 15 minutos', 'cidades de 15 minutos', 'zona de baixa emissão']],
  ['CBDC', 'Dinheiro digital de banco central (CBDC / Drex)', 'Moeda digital emitida por bancos centrais, em teste em vários países (no Brasil: Drex).', 'DOCUMENTADO', 'Pilotos de CBDC, privacidade, programabilidade.', [], ['CBDC', 'central bank digital currency', 'digital euro', 'digital dollar', 'digital yuan'], ['cbdc', 'moeda digital de banco central', 'drex', 'real digital', 'euro digital']],
  ['Identidade digital', 'Identidade digital', 'Documentos e carteiras digitais oficiais em expansão (ex.: UE, Brasil).', 'DOCUMENTADO', 'Carteira digital, biometria, reconhecimento facial.', [], ['digital identity', 'digital ID', 'EU digital identity wallet', 'facial recognition law', 'biometric ID'], ['identidade digital', 'carteira de identidade digital', 'documento digital', 'reconhecimento facial', 'biometria obrigatória']],
  ['Carbon credit', 'Crédito de carbono', 'Mercado REAL de compensação de emissões; debate sobre controle individual de consumo ("carbon footprint").', 'DEBATE REAL', 'Mercado de carbono, cotas, rastreio de emissões.', [], ['carbon credit', 'carbon credits', 'personal carbon allowance', 'carbon footprint tracking'], ['crédito de carbono', 'créditos de carbono', 'mercado de carbono', 'pegada de carbono']],
  ['Insect food', 'Comida de inseto', 'Insetos como alimento: aprovados em alguns países (ex.: UE aprovou alguns), tema de debate.', 'DEBATE REAL', 'Aprovações regulatórias e farinha de inseto.', [], ['insect food', 'edible insects', 'cricket flour', 'eat bugs'], ['comida de inseto', 'insetos comestíveis', 'farinha de grilo', 'comer insetos']],
  ['You will own nothing', 'Você não terá nada', 'Frase REAL de um vídeo/artigo do WEF (2016) "você não terá nada e será feliz"; discutida como previsão ou slogan.', 'DOCUMENTADO', 'Economia de assinatura/compartilhamento.', ['WEF'], ['you will own nothing', 'own nothing and be happy', 'sharing economy ownership'], ['você não terá nada', 'não terá nada e será feliz']],
];

const SIMBOLOS = [
  ['All-Seeing Eye', 'Olho que tudo vê', 'Olho num triângulo; aparece na nota de dólar e na maçonaria. Também em clipes e capas.', ['all-seeing eye', 'eye of providence', 'eye in triangle'], ['olho que tudo vê', 'olho da providência', 'olho no triângulo']],
  ['Pyramid', 'Pirâmide', 'Forma usada em logos, capas e shows; sentido varia muito.', ['pyramid symbol', 'pyramid stage show'], ['pirâmide símbolo', 'pirâmide palco']],
  ['One Covered Eye', 'Um olho tampado', 'Gesto de tampar um olho em fotos e clipes; interpretação popular de "sinal".', ['one eye covered', 'covered eye pose', 'hiding one eye'], ['olho tampado', 'um olho tampado', 'tampando um olho']],
  ['Checkered Floor', 'Piso xadrez', 'Piso preto e branco; ligado à maçonaria, mas existe em milhares de lugares comuns.', ['checkered floor', 'checkerboard floor', 'masonic floor'], ['piso xadrez', 'chão xadrez']],
  ['Horns', 'Chifre', 'Sinal de "chifres" com a mão; comum em rock, esporte e cultura pop.', ['horns sign', 'devil horns hand', 'sign of the horns'], ['sinal do chifre', 'gesto de chifre']],
  ['666', '666', 'Número ligado ao Apocalipse; aparece em datas, preços e placas por acaso.', ['666', 'number of the beast'], ['666', 'número da besta']],
  ['33', '33', 'Grau mais alto do Rito Escocês da maçonaria; também número comum.', ['33rd degree', 'number 33 masonic'], ['33 maçonaria', 'grau 33']],
  ['322', '322', 'Número ligado a Skull and Bones; também número comum.', ['322 skull and bones', 'number 322'], ['322 skull and bones']],
  ['Monarch Butterfly', 'Borboleta Monarch', 'Ligada ao projeto Monarch (alegação de programação mental).', ['monarch butterfly', 'monarch programming'], ['borboleta monarch', 'programação monarch']],
  ['Red Shoe', 'Sapato vermelho', 'Sapato vermelho como sinal alegado de elite.', ['red shoe', 'red shoes'], ['sapato vermelho', 'sapatos vermelhos']],
  ['Black Eye', 'Olho roxo', 'Olho roxo em famosos lido como sinal.', ['black eye celebrity', 'bruised eye'], ['olho roxo']],
];

// Glossário [en, pt, pronúncia, explicação 1 linha, kwEN, kwPT]
const GLOSSARIO = [
  ['pattern', 'padrão', 'pá-térn', 'Algo que se repete e pode ser comparado entre fontes.', 'pattern recognition', 'padrão, repetição'],
  ['apophenia', 'apofenia', 'a-po-FÊ-ni-a', 'Tendência humana de ver ligações onde só há acaso. Todo caçador de padrões precisa conhecer.', 'apophenia pattern', 'apofenia, coincidência'],
  ['confirmation bias', 'viés de confirmação', 'con-fer-mêi-chon bái-as', 'Procurar só o que confirma o que já se acredita.', 'confirmation bias', 'viés de confirmação'],
  ['primary source', 'fonte primária', 'prái-mé-ri sórs', 'Documento ou registro original (lei, ata, patente, estudo), não um comentário sobre ele.', 'primary source document', 'fonte primária, documento original'],
  ['fact-check', 'checagem de fatos', 'fékt-tchék', 'Verificar uma afirmação em fontes independentes.', 'fact check', 'checagem de fatos'],
  ['debunk', 'desmentir', 'di-BÂNK', 'Mostrar com provas que uma afirmação é falsa.', 'debunked', 'desmentido'],
  ['rumor', 'rumor', 'RU-mor', 'Informação sem confirmação. Nunca é tratada como fato no painel.', 'rumor unconfirmed', 'rumor, boato'],
  ['hoax', 'farsa / boato', 'rôuks', 'Boato criado ou espalhado como se fosse verdade.', 'hoax', 'boato, farsa'],
  ['cover-up', 'encobrimento', 'CÂ-ver-âp', 'Esforço de esconder algo; precisa de prova do esforço, não só suspeita.', 'cover-up', 'encobrimento'],
  ['whistleblower', 'denunciante', 'uís-ul-BLÔ-uer', 'Pessoa de dentro que revela algo; checar documentos que apresenta.', 'whistleblower', 'denunciante'],
  ['leak', 'vazamento', 'lík', 'Documento ou dado que sai sem autorização.', 'leaked documents', 'documentos vazados'],
  ['all-seeing eye', 'olho que tudo vê', 'ól-SI-ing ái', 'Símbolo de um olho num triângulo.', 'all-seeing eye', 'olho que tudo vê'],
  ['checkered floor', 'piso xadrez', 'tchék-erd flór', 'Piso preto e branco, associado à maçonaria.', 'checkered floor', 'piso xadrez'],
  ['predictive programming', 'programação preditiva', 'pri-DIK-tiv PRÔU-gram-ing', 'Hipótese de que a ficção prepara o público para fatos futuros.', 'predictive programming', 'programação preditiva'],
  ['great reset', 'Grande Reset', 'grêit RÍ-set', 'Iniciativa do Fórum Econômico Mundial (2020) para repensar a economia.', 'great reset', 'grande reset'],
  ['georgia guidestones', 'Pedras Guias da Geórgia', 'JÓR-ja GAID-stounz', 'Monumento americano de 1980, demolido em 2022.', 'georgia guidestones', 'pedras guias da geórgia'],
  ['black eye', 'olho roxo', 'blék ái', 'Olho machucado; no painel, também símbolo alegado de clube.', 'black eye', 'olho roxo'],
  ['red shoes', 'sapatos vermelhos', 'réd chúz', 'Sapato vermelho como sinal alegado.', 'red shoes', 'sapato vermelho'],
  ['poison food', 'comida envenenada', 'PÓI-zon fúd', 'Alegação de alimentos nocivos de propósito.', 'poison food', 'comida envenenada'],
  ['mind control', 'controle mental', 'máind con-TRÔUL', 'Tentativa de moldar pensamento. Um programa real existiu (MK Ultra).', 'mind control', 'controle mental'],
  ['secret society', 'sociedade secreta', 'SÍ-cret so-SAI-e-ti', 'Grupo com regras e rituais reservados aos membros.', 'secret society', 'sociedade secreta'],
  ['subliminal', 'subliminar', 'sab-LÍ-mi-nal', 'Mensagem fora da percepção consciente; efeito forte é discutido na ciência.', 'subliminal message', 'mensagem subliminar'],
  ['easter egg', 'ovo de páscoa (detalhe escondido)', 'ÍS-ter ég', 'Detalhe escondido de propósito em filme, jogo ou clipe.', 'easter egg', 'detalhe escondido'],
  ['gematria', 'gematria', 'ge-MÁ-tri-a', 'Dar valor numérico a letras e somar palavras.', 'gematria', 'gematria'],
  ['CBDC', 'moeda digital de banco central', 'sí-bi-di-SI', 'Dinheiro digital emitido por banco central (no Brasil: Drex).', 'CBDC', 'cbdc, drex'],
  ['digital ID', 'identidade digital', 'DÍ-ji-tal ai-DI', 'Documento oficial em formato digital.', 'digital ID', 'identidade digital'],
  ['carbon credit', 'crédito de carbono', 'CÁR-bon CRÉ-dit', 'Título que compensa emissão de gases.', 'carbon credit', 'crédito de carbono'],
  ['15-minute city', 'cidade de 15 minutos', 'fif-TÍN MÍ-nit SÍ-ti', 'Planejamento para tudo estar a 15 minutos a pé ou de bicicleta.', '15-minute city', 'cidade de 15 minutos'],
  ['you will own nothing', 'você não terá nada', 'iu uíl ôun NÂ-thing', 'Frase de um artigo/vídeo do WEF (2016) sobre economia de compartilhamento.', 'own nothing happy', 'não terá nada'],
  ['Agenda 2030', 'Agenda 2030', 'a-JEN-da', 'Plano da ONU com 17 objetivos de desenvolvimento sustentável.', 'agenda 2030', 'agenda 2030'],
  ['globalism', 'globalismo', 'GLÔU-bal-iz-m', 'Ideia de decisões acima dos países; usado como crítica ou descrição.', 'globalism', 'globalismo'],
  ['transhumanism', 'transhumanismo', 'trans-RHIÚ-ma-niz-m', 'Aprimorar o humano com tecnologia.', 'transhumanism', 'transhumanismo'],
  ['humanoid robot', 'robô humanoide', 'RHIÚ-ma-nói-d RÔU-bót', 'Robô com forma humana.', 'humanoid robot', 'robô humanoide'],
  ['fourth industrial revolution', 'quarta revolução industrial', 'fórth in-DÂS-tri-al rév-o-LU-chon', 'Termo de Klaus Schwab (WEF) para a fusão digital-físico-biológica.', 'fourth industrial revolution', 'quarta revolução industrial'],
  ['pandemic agreement', 'acordo pandêmico', 'pan-DÉ-mik a-GRI-ment', 'Tratado da OMS sobre respostas a pandemias.', 'pandemic agreement', 'acordo pandêmico'],
  ['chemtrails', 'rastros químicos', 'KÉM-treilz', 'Crença de que os rastros de avião espalham substâncias de propósito.', 'chemtrails', 'chemtrails'],
  ['fluoridation', 'fluoretação', 'flu-ri-DÊI-chon', 'Adição de flúor à água de abastecimento.', 'water fluoridation', 'fluoretação'],
  ['adrenochrome', 'adrenocromo', 'a-DRÍ-no-króum', 'Substância da oxidação da adrenalina; mitos sem prova.', 'adrenochrome', 'adrenocromo'],
  ['deep state', 'Estado profundo', 'dip stêit', 'Ideia de poder oculto dentro do governo.', 'deep state', 'estado profundo'],
  ['new world order', 'Nova Ordem Mundial', 'niú uôrld ÓR-der', 'Expressão usada para falar de ordem global; vários sentidos.', 'new world order', 'nova ordem mundial'],
  ['occult', 'oculto', 'o-CÂLT', 'Conhecimento ou prática reservada, ligada a esoterismo.', 'occult', 'ocultismo'],
  ['Baphomet', 'Baphomet', 'BÁ-fo-mét', 'Figura simbólica do ocultismo, muitas vezes com cabeça de bode.', 'baphomet', 'baphomet'],
  ['Nephilim', 'nefilins', 'NÉ-fi-lim', 'Seres citados em Gênesis 6 e no Livro de Enoque.', 'Nephilim', 'nefilins'],
  ['MK Ultra', 'MK Ultra', 'ém-quêi-ÂL-tra', 'Programa real da CIA (1953–73) de testes com drogas e controle mental.', 'MKUltra', 'mk ultra'],
  ['Skull and Bones', 'Caveira e Ossos', 'scól énd bôunz', 'Sociedade estudantil secreta de Yale.', 'skull and bones', 'caveira e ossos'],
  ['Bohemian Grove', 'Bosque Boêmio', 'bo-RRÍ-mi-an grôuv', 'Retiro anual de um clube masculino na Califórnia.', 'bohemian grove', 'bosque boêmio'],
  ['Monarch', 'Monarca (borboleta)', 'MÔ-nark', 'Borboleta usada como símbolo no tema de programação mental.', 'monarch programming', 'borboleta monarch'],
  ['base rate', 'taxa-base', 'bêis rêit', 'Quão comum algo é por acaso. Sem isso, toda coincidência parece especial.', 'base rate fallacy', 'taxa-base'],
  ['false positive', 'falso positivo', 'fóls PÓ-zi-tiv', 'Achar um "padrão" que não existe.', 'false positive', 'falso positivo'],
];

// ---------- SENSORES ----------
const SENSORES_NACIONAIS = [
  { id: 'g-thiago', nome: 'Thiago Lima', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'despertar, agendas, fim dos tempos', fontes: [
    { kind: 'youtube', ref: 'UCul7RtuTpGhIW1m3sXfzuEw' }, { kind: 'youtube', ref: '@despertethiagolima' }, { kind: 'youtube', ref: '@DESPERTARFINAL_ThiagoLima' },
    { kind: 'telegram', ref: null, nota: 'Telegram público informado sem endereço — sem verificação' }] },
  { id: 'g-ambiente', nome: 'Ambiente de Conhecimento', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'conhecimento oculto e história', fontes: [{ kind: 'youtube', ref: '@AmbienteDeConhecimento' }] },
  { id: 'g-fimtempos', nome: 'Fim dos Tempos', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'profecia e agendas', fontes: [{ kind: 'rss', ref: 'https://fimdostemposacademy.com/feed/' }, { kind: 'telegram', ref: 'fimdostemposbrasil' }] },
  { id: 'g-globalismo', nome: 'GlobalismoNOM2030', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'globalismo, Agenda 2030, Nova Ordem', fontes: [{ kind: 'telegram', ref: 'GlobalismoNOM2030' }, { kind: 'facebook', ref: 'facebook.com/apocalipse1c19reset2020novaordemdespertem', nota: 'Facebook exige login — sem verificação' }] },
  { id: 'g-especulando', nome: 'Especulando os Fatos — Minutos da Mente', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'saúde mental e estrutura do pensamento', fontes: [{ kind: 'telegram', ref: 'EspeculandoOsFatosMinutosdaMente' }] },
  { id: 'g-antinova', nome: 'Anti Nova Ordem', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'antiglobalismo', fontes: [{ kind: 'telegram', ref: 'antinovaordemoficial' }] },
  { id: 'g-canalsecreto', nome: 'Canal Secreto (só taxonomia)', camada: 'nacional', pais: 'BR', idioma: 'pt', espec: 'temas públicos da página usados como taxonomia', fontes: [{ kind: 'taxonomia', ref: 'canalsecreto.com.br', nota: 'Só temas públicos como taxonomia; sem login, sem área paga, vídeo não entra' }] },
];

const SENSORES_INTERNACIONAIS = [
  { id: 'i-vigilant', nome: 'Vigilant Citizen', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'simbolismo em música, filme, TV, premiações, propaganda', cultura: true, fontes: [{ kind: 'rss', ref: 'https://vigilantcitizen.com/feed/' }] },
  { id: 'i-reallygraceful', nome: 'reallygraceful', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'história, sociedades secretas e agendas, com fontes', fontes: [{ kind: 'rss', ref: 'https://reallygraceful.com/feed/' }] },
  { id: 'i-corbett', nome: 'The Corbett Report', camada: 'internacional', pais: 'JP', idioma: 'en', espec: 'notícia alternativa com fontes e transcrições', fontes: [{ kind: 'rss', ref: 'https://www.corbettreport.com/feed/' }] },
  { id: 'i-truthstream', nome: 'Truthstream Media', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'engenharia social, controle mental, transumanismo', fontes: [{ kind: 'rss', ref: 'https://truthstreammedia.com/feed/' }] },
  { id: 'i-iceage', nome: 'Ice Age Farmer', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'comida, agricultura, clima, identidade digital', fontes: [{ kind: 'rss', ref: 'https://www.iceagefarmer.com/feed/' }] },
  { id: 'i-hangout', nome: 'Unlimited Hangout (Whitney Webb)', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'investigação sobre poder, finanças e vigilância', fontes: [{ kind: 'rss', ref: 'https://unlimitedhangout.com/feed/' }] },
  { id: 'i-tlav', nome: 'The Last American Vagabond', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'notícia alternativa e geopolítica', fontes: [{ kind: 'rss', ref: 'https://www.thelastamericanvagabond.com/feed/' }] },
  { id: 'i-ukcolumn', nome: 'UK Column', camada: 'internacional', pais: 'GB', idioma: 'en', espec: 'notícia alternativa britânica', fontes: [{ kind: 'rss', ref: 'https://www.ukcolumn.org/rss.xml' }, { kind: 'rss', ref: 'https://www.ukcolumn.org/feed' }] },
  { id: 'i-offguardian', nome: 'Off-Guardian', camada: 'internacional', pais: 'GB', idioma: 'en', espec: 'contra-narrativa e mídia', fontes: [{ kind: 'rss', ref: 'https://off-guardian.org/feed/' }] },
  { id: 'i-geopolitics', nome: 'Geopolitics & Empire', camada: 'internacional', pais: 'US', idioma: 'en', espec: 'geopolítica e poder', fontes: [{ kind: 'rss', ref: 'https://geopoliticsandempire.com/feed/' }] },
];

const SENSORES_FORUNS = [
  { id: 'f-lemmy', nome: 'Lemmy c/conspiracy (fórum aberto)', camada: 'forum', pais: 'INT', idioma: 'en', espec: 'fórum público — rumor bruto', fontes: [{ kind: 'rss', ref: 'https://lemmy.world/feeds/c/conspiracy.xml?sort=New' }, { kind: 'rss', ref: 'https://lemmy.ml/feeds/c/conspiracy.xml?sort=New' }] },
  { id: 'f-reddit-con', nome: 'Reddit r/conspiracy', camada: 'forum', pais: 'US', idioma: 'en', espec: 'fórum público — rumor bruto', fontes: [{ kind: 'rss', ref: 'https://www.reddit.com/r/conspiracy/.rss' }] },
  { id: 'f-reddit-sym', nome: 'Reddit r/Illuminati e r/occult', camada: 'forum', pais: 'US', idioma: 'en', espec: 'fórum público — rumor bruto', fontes: [{ kind: 'rss', ref: 'https://www.reddit.com/r/occult/.rss' }, { kind: 'rss', ref: 'https://www.reddit.com/r/Illuminati/.rss' }] },
  { id: 'f-ats', nome: 'Above Top Secret', camada: 'forum', pais: 'US', idioma: 'en', espec: 'fórum público — rumor bruto', fontes: [{ kind: 'rss', ref: 'https://www.abovetopsecret.com/rss/rss.xml' }, { kind: 'rss', ref: 'https://www.abovetopsecret.com/forum/rss.php' }] },
];

const SENSORES_OFICIAIS = [
  { id: 'o-onu', nome: 'ONU News', camada: 'oficial', pais: 'INT', idioma: 'en', espec: 'organização internacional', fontes: [{ kind: 'rss', ref: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml' }] },
  { id: 'o-onu-pt', nome: 'ONU News em português', camada: 'oficial', pais: 'INT', idioma: 'pt', espec: 'organização internacional', fontes: [{ kind: 'rss', ref: 'https://news.un.org/feed/subscribe/pt/news/all/rss.xml' }] },
  { id: 'o-oms', nome: 'OMS / WHO', camada: 'oficial', pais: 'INT', idioma: 'en', espec: 'saúde global, acordo pandêmico', fontes: [{ kind: 'rss', ref: 'https://www.who.int/rss-feeds/news-english.xml' }] },
  { id: 'o-wef', nome: 'Fórum Econômico Mundial (WEF)', camada: 'oficial', pais: 'INT', idioma: 'en', espec: 'Grande Reset, 4ª Revolução', fontes: [{ kind: 'rss', ref: 'https://www.weforum.org/feed/' }, { kind: 'rss', ref: 'https://www.weforum.org/agenda/feed/' }] },
  { id: 'o-govbr', nome: 'Portal gov.br', camada: 'oficial', pais: 'BR', idioma: 'pt', espec: 'governo federal', fontes: [{ kind: 'rss', ref: 'https://www.gov.br/rss.xml' }] },
  { id: 'o-camara', nome: 'Agência Câmara', camada: 'oficial', pais: 'BR', idioma: 'pt', espec: 'leis e projetos', fontes: [{ kind: 'rss', ref: 'https://www.camara.leg.br/noticias/rss/ultimas-noticias' }] },
  { id: 'o-senado', nome: 'Agência Senado', camada: 'oficial', pais: 'BR', idioma: 'pt', espec: 'leis e projetos', fontes: [{ kind: 'rss', ref: 'https://www12.senado.leg.br/noticias/feed/rss' }] },
  { id: 'o-ec', nome: 'Comissão Europeia — notícias', camada: 'oficial', pais: 'EU', idioma: 'en', espec: 'leis e regulamentos da UE', fontes: [{ kind: 'rss', ref: 'https://ec.europa.eu/commission/presscorner/api/rss?language=en' }] },
  { id: 'o-whitehouse', nome: 'Federal Register (EUA)', camada: 'oficial', pais: 'US', idioma: 'en', espec: 'leis e regras federais dos EUA', fontes: [{ kind: 'rss', ref: 'https://www.federalregister.gov/api/v1/documents.rss?conditions%5Btype%5D%5B%5D=PRESDOCU' }] },
];

// Sementes para a varredura aberta (busca pública por notícia): [rótulo, en, pt]
const CONSULTAS_ABERTAS_EXTRA = [
  'subliminal symbolism music video', 'hidden symbolism halftime show', 'Simpsons predicted', 'The World Ahead Economist cover',
  'CBDC digital currency pilot', 'digital identity wallet law', 'Great Reset WEF', 'WHO pandemic agreement', 'humanoid robot factory',
];

// Leitura "se a tese se confirmar": texto geral por categoria (não é afirmação sobre a matéria; é o que a tese costuma dizer)
const IMPACTO = {
  1: { global: 'Redes de poder protegidas da Justiça em vários países.', individual: 'Vítimas reais seriam crianças e famílias; também há risco de pessoas inocentes serem acusadas por boato.', sociedade: 'Desconfiança em polícia, Justiça e imprensa.', futuro: 'Mais leis de proteção à infância e mais investigações — ou mais polarização por boatos.' },
  2: { global: 'Decisões políticas e econômicas influenciadas por grupos fechados.', individual: 'Quem está dentro ganha acesso e proteção; quem está fora não enxerga o jogo.', sociedade: 'Perda de transparência e de igualdade de acesso.', futuro: 'Mais pedidos de abertura de registros e de listas de membros.' },
  3: { global: 'Saúde e meio ambiente de populações inteiras (água, comida, ar).', individual: 'A sua saúde, a da sua família e o que você consome todo dia.', sociedade: 'Debate sobre quem regula e quem lucra com o que se vende e se bebe.', futuro: 'Novas regras, proibições ou estudos que mudam o que chega à sua mesa.' },
  4: { global: 'Mudanças de leis e de padrões culturais em muitos países ao mesmo tempo.', individual: 'Como cada pessoa é tratada na escola, no esporte, no trabalho e na lei.', sociedade: 'Divisão de opinião sobre família, educação e direitos.', futuro: 'Normas novas moldando escola, esporte e mídia.' },
  5: { global: 'Técnicas de influência usadas por serviços de inteligência, mídia e entretenimento.', individual: 'A sua atenção, as suas emoções e as suas decisões.', sociedade: 'Opinião pública moldada por propaganda e cultura pop.', futuro: 'IA e dados pessoais deixando a influência mais precisa.' },
  6: { global: 'Tratados e planos internacionais que mudam economia, saúde e tecnologia.', individual: 'O seu dinheiro, o seu emprego, a sua saúde e a sua liberdade de escolha.', sociedade: 'Quem decide: governos nacionais ou órgãos internacionais.', futuro: 'Moeda digital, identidade digital, robôs e IA entrando na rotina.' },
  7: { global: 'Leitura de símbolos e números em eventos do mundo todo.', individual: 'Como você interpreta coincidências (cuidado com a apofenia: ver padrão onde só há acaso).', sociedade: 'Interesse crescente por saberes antigos e mistérios.', futuro: 'Mais conteúdo cruzando símbolos, datas e notícias.' },
  0: { global: 'Planos e padrões adotados por vários países ao mesmo tempo.', individual: 'O seu dinheiro, a sua cidade, a sua comida e os seus documentos.', sociedade: 'Debate entre eficiência/sustentabilidade e liberdade/privacidade.', futuro: 'Regras novas que viram rotina.' },
  '-1': { global: 'Símbolos repetidos em eventos e produtos do mundo todo.', individual: 'O que você acha que vê — e o que de fato está documentado.', sociedade: 'Cultura pop e política se misturando.', futuro: 'Mais ligações entre símbolos e notícias; confira sempre a data da peça.' },
  g: { global: 'Decisões de órgãos internacionais que valem para muitos países.', individual: 'Regras que podem chegar até a sua vida (saúde, dinheiro, dados).', sociedade: 'Quem manda: o país ou o órgão internacional.', futuro: 'Tratados e metas que ficam cada vez mais concretos.' },
};
const AGENDA = {
  1: 'Ligação indireta: a tese diz que elites globais se protegem entre si. Não há prova de um plano único.',
  2: 'Na leitura dos críticos, sociedades fechadas seriam o braço informal da agenda globalista. Isso é interpretação.',
  3: 'Ligação com ONU/OMS: normas de saúde, água e alimento também são definidas por órgãos internacionais.',
  4: 'Críticos ligam o tema a pautas de organismos internacionais; apoiadores veem direitos humanos. O debate é real.',
  5: 'Ligação com a ideia de moldar a opinião em escala global (mídia, dados, IA).',
  6: 'Ligação DIRETA: são iniciativas oficiais de ONU, OMS ou Fórum Econômico Mundial que os críticos chamam de agenda globalista.',
  7: 'Ligação fraca: símbolos e números antigos usados para amarrar eventos à agenda.',
  0: 'Ligação DIRETA com planos de ONU/WEF e governos (agenda 2030, moeda e identidade digital, cidade de 15 minutos).',
  '-1': 'Ligação indireta: símbolo usado para dizer que um evento pertence à agenda.',
  g: 'ONU, OMS e WEF são os órgãos centrais da agenda globalista na visão dos críticos. Compare com o documento oficial.',
};
const CONFERIR = { 'DOCUMENTADO': 'Existe registro oficial: leia o documento original.', 'DEBATE REAL': 'O assunto é real e há debate: veja o que dizem os dois lados e os números.', 'MISTO': 'Mistura de fato e alegação: separe o que tem documento do que é boato.', 'SEM COMPROVAÇÃO': 'Sem prova pública até agora: trate como alegação, não como fato.', 'TERMO NÃO CONFIRMADO': 'O próprio termo não tem definição pública confirmada: procure a fonte original.', 'INTERPRETAÇÃO': 'É uma leitura/interpretação: confira o que é fato e o que é opinião.', 'SÍMBOLO': 'Símbolo: confira a data da peça e se o uso é comum (coincidência é possível).', 'REFERÊNCIA': 'Órgão/termo de referência: compare a notícia com o documento oficial.' };
const PROMO_PAGAMENTO = /(hotmart|eduzz|kiwify|monetizze|pagseguro|pagar\.me|mercadopago|mpago|paypal|patreon|apoia\.se|catarse|buymeacoffee|ko-fi|stripe\.com|checkout|pix\.|vakinha|picpay|shopee|amzn\.|amazon\.[a-z.]+\/dp|lojaintegrada|gofundme|subscribestar|donorbox)/i;

module.exports = { IMPACTO, AGENDA, CONFERIR, CATEGORIAS, T, PERGUNTAS, PERGUNTAS_GERAIS, TRANSVERSAIS, SIMBOLOS, GLOSSARIO, SENSORES_NACIONAIS, SENSORES_INTERNACIONAIS, SENSORES_FORUNS, SENSORES_OFICIAIS, CONSULTAS_ABERTAS_EXTRA, PROMO_PAGAMENTO };
