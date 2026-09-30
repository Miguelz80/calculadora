/**
 * BM Advocacia — Revisional de Plano de Saúde
 * Backend do Google Apps Script — v3
 */

var ANTHROPIC_URL     = 'https://api.anthropic.com/v1/messages';
var ANTHROPIC_MODEL   = 'claude-sonnet-4-6';
var ANTHROPIC_VERSION = '2023-06-01';
var MAX_TOKENS        = 16000;

// ─── Instruções de autogestão embutidas no código ───────────────────
var INSTRUCOES_AUTOGESTAO =
  'MANUAL TÉCNICO — CÁLCULOS JUDICIAIS EM PLANOS DE AUTOGESTÃO (CASSI, GEAP, POSTAL SAÚDE E SIMILARES)\n\n' +
  '1. OBJETIVO JURÍDICO-PERICIAL\n' +
  'O cálculo em autogestão é: reconstrução contratual, auditoria atuarial indireta, recomposição da cadeia\n' +
  'evolutiva da mensalidade, validação jurídica dos reajustes, apuração de enriquecimento sem causa.\n' +
  'Perguntas centrais: Quais reajustes foram aplicados? Quais têm base contratual válida? Quais têm\n' +
  'suporte atuarial? Quais foram aplicados sem transparência? Qual seria a mensalidade correta?\n\n' +
  '2. TIPOS DE REAJUSTE EM AUTOGESTÃO\n' +
  'A) Reajuste anual (financeiro/atuarial) — anual\n' +
  'B) Reajuste por faixa etária — na mudança de faixa\n' +
  'C) Contribuições extraordinárias — por déficit atuarial, eventual\n\n' +
  '3. DIFERENÇA FUNDAMENTAL AUTOGESTÃO X OPERADORA COMERCIAL\n' +
  'Autogestão: ausência formal de lucro, mutualismo fechado, regras próprias, CDC normalmente afastado.\n' +
  'MAS o controle judicial permanece quanto a: transparência, previsibilidade, proporcionalidade,\n' +
  'boa-fé, vedação ao abuso, coerência atuarial, fidelidade contratual.\n\n' +
  '4. DOCUMENTOS ESSENCIAIS\n' +
  'Contrato/condições gerais: índice contratual, cláusula de reajuste, periodicidade, método atuarial,\n' +
  'faixas etárias, percentuais, FIPE-SAÚDE.\n' +
  'Histórico de mensalidades: competência, valor, data do reajuste, rubrica, código de cobrança.\n' +
  'Extrato RN 509/2022 (MAIS IMPORTANTE): VCMH, sinistralidade, metodologia, fórmula, memória\n' +
  'atuarial, período-base, composição do índice.\n\n' +
  '5. IDENTIFICAÇÃO DOS REAJUSTES\n' +
  'Reajuste anual aparece como: reajuste financeiro, reajuste técnico, VCMH, sinistralidade,\n' +
  'recomposição, equilíbrio atuarial.\n' +
  'Reajuste etário: ocorre na virada de faixa, normalmente cumulativo ao anual.\n' +
  'ARMADILHA: operadora aplica reajuste anual + reajuste etário + aumento por mudança de tabela,\n' +
  'tudo no mesmo boleto. O cálculo deve SEGREGAR rigorosamente.\n\n' +
  '6. HIPÓTESES DE ABUSIVIDADE\n' +
  'A) Ausência de percentual contratual: cláusula genérica "será reajustado por faixa etária" sem\n' +
  'percentual → nulidade do reajuste etário.\n' +
  'B) Ausência de memória atuarial: apenas "índice aprovado atuarialmente" sem cálculos, VCMH,\n' +
  'composição → fragilidade do reajuste anual.\n' +
  'C) Descumprimento do índice contratual: contrato prevê FIPE-SAÚDE mas operadora aplica\n' +
  'índice interno/VCMH próprio/percentual unilateral → recálculo completo.\n\n' +
  '7. RECONSTRUÇÃO MATEMÁTICA\n' +
  'REAJUSTES SÃO COMPOSTOS. Nunca usar soma simples, abatimento linear ou média aritmética.\n' +
  'Exemplo: base R$1.500 + reajuste anual 18% = R$1.770 + reajuste etário 45% = R$2.566,50.\n' +
  'Exclusão do etário: manter apenas R$1.770. Indébito = R$796,50/mês.\n\n' +
  '8. EFEITO CASCATA\n' +
  'Se o reajuste abusivo ocorreu em 2020, TODOS os reajustes posteriores foram contaminados.\n\n' +
  '9. CÁLCULO COM FIPE-SAÚDE\n' +
  'Identificar índice contratual, levantar FIPE-SAÚDE histórico, refazer cadeia aplicando\n' +
  'exclusivamente o índice contratual.\n\n' +
  '10. PRESCRIÇÃO E ATUALIZAÇÃO\n' +
  'Prescrição: 3 anos. Correção: desde o desembolso. Juros: desde a citação.\n\n' +
  '11. SITUAÇÕES CASSI ESPECIFICAMENTE\n' +
  'Reajuste fora do FIPE-SAÚDE: muito comum. Contrato prevê FIPE, CASSI aplica índice diverso\n' +
  '→ recálculo integral.\n' +
  'Reajustes sem transparência (sem memória, metodologia, VCMH) → forte tese revisional.\n\n' +
  '12. CONCLUSÃO\n' +
  'O cálculo em autogestão deve tratar como: auditoria contratual, reconstrução atuarial,\n' +
  'perícia matemática. O núcleo está na legalidade da metodologia, fidelidade ao contrato,\n' +
  'transparência atuarial, previsibilidade e reconstrução integral da base histórica.';

// ─── Ponto de entrada do Web App ────────────────────────────────────
function doGet() {
  return HtmlService
    .createHtmlOutputFromFile('Index')
    .setTitle('Revisional de Plano de Saúde · BM Advocacia')
    .addMetaTag('viewport', 'content=width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getApiKey_() {
  var key = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!key) {
    throw new Error(
      'Chave da API não configurada. ' +
      'Defina ANTHROPIC_API_KEY em Configurações do projeto → Propriedades do script.'
    );
  }
  return key;
}

function chamarApi_(payload) {
  var apiKey = getApiKey_();
  var response;
  try {
    response = UrlFetchApp.fetch(ANTHROPIC_URL, {
      method:  'post',
      headers: {
        'x-api-key':         apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
        'Content-Type':      'application/json'
      },
      payload:            JSON.stringify(payload),
      muteHttpExceptions: true
    });
  } catch (e) {
    throw new Error('Falha de rede ao chamar a API: ' + e.message);
  }

  var status = response.getResponseCode();
  var body   = response.getContentText();

  if (status < 200 || status >= 300) {
    try {
      var err = JSON.parse(body);
      var msg = err && err.error && err.error.message ? err.error.message : body;
      throw new Error('API retornou ' + status + ': ' + msg);
    } catch (parseErr) {
      if (parseErr.message.indexOf('API retornou') === 0) throw parseErr;
      throw new Error('API retornou ' + status + ': ' + body);
    }
  }

  var data;
  try {
    data = JSON.parse(body);
  } catch (e) {
    throw new Error('Resposta da API não é JSON válido.');
  }

  return (data.content || [])
    .filter(function(b) { return b.type === 'text'; })
    .map(function(b) { return b.text; })
    .join('');
}

/**
 * Analisa um pedaço do extrato em texto.
 * @param {string} chunkText
 * @param {number} indiceChunk
 * @param {number} totalChunks
 * @param {string} instrucoes
 * @param {string} tipoPlano  'coletivo' | 'autogestao'
 */
function analisarChunk(chunkText, indiceChunk, totalChunks, instrucoes, tipoPlano) {
  var blocoInstrucoes = instrucoes && instrucoes.trim()
    ? '\n\nINSTRUÇÕES ESPECÍFICAS DO USUÁRIO (prioridade máxima):\n' + instrucoes.trim() + '\n'
    : '';

  var blocoAutogestao = (tipoPlano === 'autogestao')
    ? '\n\nESSE PLANO É DE AUTOGESTÃO. Aplique as seguintes diretrizes (prioridade máxima):\n' +
      INSTRUCOES_AUTOGESTAO + '\n\n' +
      'INSTRUÇÕES ADICIONAIS PARA AUTOGESTÃO:\n' +
      'A. Identifique e SEGREGUE rigorosamente cada tipo de reajuste aplicado:\n' +
      '   - Reajuste anual (VCMH / sinistralidade / equilíbrio atuarial) — ocorre uma vez por ano\n' +
      '   - Reajuste por faixa etária — ocorre na mudança de faixa, pode ser cumulativo com o anual\n' +
      '   - Contribuições extraordinárias — eventuais, por déficit atuarial\n' +
      'B. Quando dois reajustes ocorrem no mesmo mês (ex: anual + etário), registre ambos separadamente.\n' +
      'C. Busque menção a: FIPE-SAÚDE, VCMH, memória atuarial, RN 509, índice contratual.\n' +
      '   Se encontrar, registre em "observacoes" do beneficiário.\n' +
      'D. REAJUSTES SÃO COMPOSTOS — nunca some percentuais, multiplique os fatores.\n' +
      'E. Efeito cascata: reajuste abusivo em um ano contamina todos os anos seguintes.\n'
    : '';

  var prompt =
    'Você é um extrator especializado em faturas de plano de saúde coletivo e autogestão.\n\n' +
    'TAREFA PRINCIPAL: Extraia os pagamentos mensais individuais de CADA beneficiário listado.\n\n' +

    '═══ REGRA ABSOLUTA — MÚLTIPLOS BENEFICIÁRIOS ═══\n' +
    'Planos coletivos cobram CADA pessoa separadamente no mesmo boleto/extrato.\n' +
    'Você DEVE identificar e separar individualmente TODOS os beneficiários.\n' +
    'Procure por: nomes completos, CPFs, matrículas, linhas de detalhe por pessoa.\n' +
    'NUNCA some ou combine valores de pessoas diferentes numa mesma entrada.\n' +
    'Tipos comuns: Titular, Cônjuge, Filho(a), Dependente, Agregado.\n' +
    'Exemplo: se há Titular + 2 Dependentes, retorne 3 objetos no array "beneficiarios".\n\n' +

    '═══ O QUE CAPTURAR ═══\n' +
    'APENAS a mensalidade base (contraprestação pecuniária / prêmio de saúde) de cada pessoa.\n' +
    'Valores que mudam uma vez por ano (no mês de aniversário do contrato) = mensalidade correta.\n\n' +

    '═══ O QUE IGNORAR COMPLETAMENTE ═══\n' +
    '- IOF (Imposto sobre Operações Financeiras) — qualquer linha com "IOF"\n' +
    '- Coparticipação — qualquer linha ou valor identificado com: "copart", "copay", "franquia",\n' +
    '  "participação", "co-participação", "coparticipação", "moderadora", "serviço utilizado",\n' +
    '  "participação nos custos", "participação em consultas", "participação em exames"\n' +
    '- Taxa de implantação, taxa de administração, taxa de adesão\n' +
    '- Acerto de fatura (AC), devolução (AD/TD), reembolso\n' +
    '- Qualquer valor de R$ 0,01 (são placeholders)\n' +
    '- Totais de fatura (não são por beneficiário)\n\n' +

    '═══ ATENÇÃO CRÍTICA — COPARTICIPAÇÃO EMBUTIDA NO VALOR ═══\n' +
    'Alguns planos SOMAM a coparticipação à mensalidade no mesmo campo de cobrança,\n' +
    'sem separar em linha própria. Isso cria variações mensais irregulares que NÃO são reajustes.\n' +
    'COMO IDENTIFICAR coparticipação embutida:\n' +
    '  1. O valor de um mês é significativamente maior (>20%) que os meses adjacentes do mesmo período\n' +
    '  2. O valor volta ao patamar anterior no mês seguinte (não é um reajuste permanente)\n' +
    '  3. Há menção a "serviços utilizados", "evento", "consulta", "exame" no mesmo campo\n' +
    'SE DETECTAR coparticipação embutida:\n' +
    '  - Extraia APENAS o valor base da mensalidade (sem a coparticipação)\n' +
    '  - Se não for possível separar com certeza, marque "coparticipacaoSuspeita": true no beneficiário\n' +
    '  - NUNCA registre um valor que inclua coparticipação como mensalidade pura\n\n' +

    '═══ REGRAS DE EXTRAÇÃO ═══\n' +
    '1. Retorne APENAS JSON válido — sem markdown, sem explicações\n' +
    '2. Chave do mês: "mês_em_português/ano" minúsculas — ex: "janeiro/2021", "março/2026"\n' +
    '3. Valor: número decimal sem formatação — ex: 418.30, 1068.55\n' +
    '4. Para reativações retroativas (RR): inclua o valor no mês indicado\n' +
    '5. Se o mesmo mês aparecer duas vezes para um beneficiário, use a vigência normal (não RR/RM)\n' +
    '6. Capture TODOS os meses disponíveis no texto — do primeiro ao último\n' +
    '7. Se um mês não puder ser identificado com certeza, OMITA. Não invente valores.\n' +
    '8. Para cada beneficiário, identifique "dataIngresso" no formato "MM/AAAA" (buscar:\n' +
    '   data de vigência, início de contrato, data de adesão, data de inclusão). Se não achar, omita.\n' +
    '9. Se detectar coparticipação embutida em algum mês, registre "coparticipacaoSuspeita": true.\n' +
    '10. FAIXA ETÁRIA: se o documento indicar mudança de faixa etária de um beneficiário (campo "faixa etária",\n' +
    '    idade/data de nascimento que cruza uma faixa, ou salto de valor fora do mês de aniversário do contrato\n' +
    '    acompanhado de menção a faixa), registre em "reajustesFaixaEtaria" o mês ("mês/ano") e o "percentual".\n' +
    '    Se o salto coincidir com o mês de aniversário, registre o percentual de faixa separado do anual, se constar.\n' +
    '11. DOWNGRADE: se o beneficiário migrou para plano/acomodação/produto mais barato (troca de plano, redução de\n' +
    '    cobertura, mudança de enfermaria/apartamento, novo código de produto com valor menor), registre em\n' +
    '    "downgrades" o mês ("mês/ano") e o "valorNovo" (mensalidade após a redução). Não confunda com\n' +
    '    devolução/acerto nem com exclusão de beneficiário. Se nada disso ocorrer, use listas vazias.\n' +
    blocoAutogestao +
    blocoInstrucoes + '\n\n' +

    'Formato de resposta:\n' +
    '{\n' +
    '  "operadora": "nome da operadora",\n' +
    '  "beneficiarios": [\n' +
    '    {\n' +
    '      "nome": "NOME COMPLETO DO TITULAR",\n' +
    '      "tipo": "Titular",\n' +
    '      "dataIngresso": "02/2021",\n' +
    '      "coparticipacaoSuspeita": false,\n' +
    '      "reajustesFaixaEtaria": [],\n' +
    '      "downgrades": [],\n' +
    '      "pagamentos": {\n' +
    '        "janeiro/2021": 418.30,\n' +
    '        "fevereiro/2021": 418.30,\n' +
    '        "março/2022": 502.15\n' +
    '      }\n' +
    '    },\n' +
    '    {\n' +
    '      "nome": "NOME COMPLETO DO DEPENDENTE",\n' +
    '      "tipo": "Dependente",\n' +
    '      "dataIngresso": "02/2021",\n' +
    '      "coparticipacaoSuspeita": false,\n' +
    '      "pagamentos": {\n' +
    '        "janeiro/2021": 350.00,\n' +
    '        "fevereiro/2021": 350.00\n' +
    '      }\n' +
    '    }\n' +
    '  ]\n' +
    '}\n\n' +
    'TEXTO DO EXTRATO — PARTE ' + indiceChunk + ' DE ' + totalChunks + ':\n' +
    chunkText;

  var raw = chamarApi_({
    model:      ANTHROPIC_MODEL,
    max_tokens: MAX_TOKENS,
    messages:   [{ role: 'user', content: prompt }]
  });

  var clean = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();

  // Extrair só o JSON se houver texto extra antes/depois
  var match = clean.match(/\{[\s\S]*\}/);
  if (match) clean = match[0];

  try {
    return JSON.parse(clean);
  } catch (e) {
    return { operadora: '', beneficiarios: [] };
  }
}

/**
 * Extrai texto de imagens via Claude Vision.
 * Todas as imagens chegam como JPEG base64 (convertidas no frontend).
 * @param {string[]} imagensBase64
 * @param {number}   indiceChunk
 * @param {number}   totalChunks
 * @param {string}   instrucoes
 * @param {string}   tipoPlano
 */
function analisarImagem(imagensBase64, indiceChunk, totalChunks, instrucoes, tipoPlano) {
  var content = imagensBase64.map(function(b64) {
    return {
      type:   'image',
      source: { type: 'base64', media_type: 'image/jpeg', data: b64 }
    };
  });

  var instrTxt = instrucoes && instrucoes.trim()
    ? '\nInstruções específicas: ' + instrucoes.trim()
    : '';

  var autogestaoTxt = (tipoPlano === 'autogestao')
    ? '\nEste é um plano de AUTOGESTÃO. Além do texto, identifique: índice contratual, memória atuarial, VCMH, sinistralidade, reajustes por faixa etária separados dos reajustes anuais. IMPORTANTE: identifique e separe coparticipação do valor da mensalidade — valores que oscilam mês a mês sem ser no mês de aniversário do contrato podem indicar coparticipação embutida.'
    : '';

  content.push({
    type: 'text',
    text: 'Extraia TODO o texto visível nestas ' + imagensBase64.length +
          ' página(s) de fatura de plano de saúde. ' +
          'Preserve com precisão absoluta: nomes completos, CPFs, valores numéricos, datas, meses, anos. ' +
          'Mantenha a estrutura tabular quando houver tabelas. ' +
          'Identifique claramente cada beneficiário e seus valores mensais separadamente. ' +
          'IMPORTANTE: NÃO inclua valores de coparticipação — apenas a mensalidade base. ' +
          'Se um valor mensal parecer anormalmente alto para o período (possível coparticipação embutida), anote isso. ' +
          'Retorne apenas o texto extraído, sem comentários ou formatação adicional. ' +
          'Lote ' + indiceChunk + ' de ' + totalChunks + '.' +
          autogestaoTxt + instrTxt
  });

  return chamarApi_({
    model:      ANTHROPIC_MODEL,
    max_tokens: MAX_TOKENS,
    messages:   [{ role: 'user', content: content }]
  });
}

function testarConfiguracao() {
  var k = PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY');
  if (!k) {
    Logger.log('❌ ANTHROPIC_API_KEY não encontrada.');
  } else {
    Logger.log('✅ ANTHROPIC_API_KEY configurada (começa com ' + k.substring(0, 10) + '...).');
  }
}
