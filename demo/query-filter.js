// Query constraints are compiled independently of the user's profile.
const queryStopWords = new Set(
  ('a an the and or of in on for to with from by about as at into how what which why when ' +
   'can could would should do does is are was were be been being I me my we our you your s ' +
   'find search show tell explain compare use uses using used apply applied application applications ' +
   'improve improving help study studies research paper papers work works article articles ' +
   'recent latest new review survey since after before between during until please').toLowerCase().split(' '));
const queryFilterCache = new Map();
const queryModifiers = {
  '提示注入': 'prompt injection', '越狱攻击': 'jailbreak', '安全': 'security',
  '隐私': 'privacy', '医疗': 'medicine', '临床': 'clinical', '诊断': 'diagnosis',
};

function constraintQueryText(query) {
  const exact = topicByAlias.get(normalizeTerms(query));
  if (exact) return exact;
  let text = query;
  const translations = Object.entries({...topicSearchTranslations, ...queryModifiers})
    .sort(([a], [b]) => b.length - a.length);
  for (const [phrase, translated] of translations) text = text.replaceAll(phrase, ' ' + translated + ' ');
  return text.replace(/有哪些|有什么|请帮我|请问|我想了解|如何|怎样|怎么|关于|相关的|相关|最新的|最新|近年的|研究进展|研究|论文|综述|应用|中的|方面/g, ' ');
}

function queryTokens(value) {
  return normalizeTerms(value).split(' ').filter(token =>
    token && !queryStopWords.has(token) && !/^\d{4}$/.test(token));
}

function compileQueryConstraints(query) {
  const aligned = constraintQueryText(query);
  const normalized = normalizeTerms(aligned);
  const cacheKey = normalized + '|' + taxonomyByTerm.size;
  if (queryFilterCache.has(cacheKey)) return queryFilterCache.get(cacheKey);
  let remaining = normalized;
  const constraints = [];
  const aliases = [...topicByAlias.entries(), ['security', 'cybersecurity'], ['medical', 'Medicine'], ['historical', 'History'], ['educational', 'Education']]
    .sort(([a], [b]) => b.length - a.length);
  for (const [alias, canonical] of aliases) {
    if (!termOccurs(remaining, alias)) continue;
    // Generic one-word query syntax belongs to the parser, not a subject.
    if (queryStopWords.has(alias)) continue;
    const entity = taxonomyByTerm.get(normalizeTerms(canonical));
    const term = topicAliases.has(canonical) ? canonical : entity?.id || canonical;
    if (!constraints.some(item => item.term === term)) {
      constraints.push({term, label: canonical});
    }
    remaining = (' ' + remaining + ' ').replaceAll(alias, ' ').trim();
  }
  remaining = remaining.replace(/(^|\s)[的在与和及对中有是吗]+(?=\s|$)/g, ' ');
  const tokens = queryTokens(remaining);
  if (tokens.length) constraints.push({tokens, label: tokens.join(' ')});
  queryFilterCache.set(cacheKey, constraints);
  return constraints;
}

function queryRelevance(item, query) {
  const constraints = compileQueryConstraints(query);
  if (!constraints.length) return {accepted: false, evidence: []};
  const paper = paperFields(item);
  const fields = paper.slice(0, 3);
  fields.taxonomyIds = paper.taxonomyIds;
  const normalizedFields = fields.map(normalizeTerms);
  const evidence = [];
  for (const constraint of constraints) {
    if (constraint.term) {
      const matches = matchedInterests(fields, [{term: constraint.term}]);
      if (!matches.length) return {accepted: false, evidence};
      evidence.push({...matches[0], label: constraint.label});
      continue;
    }
    // All remaining content words must be supported by paper text. Query
    // instruction words and years were removed before this step.
    const supported = constraint.tokens.every(token =>
      normalizedFields.some(field => termOccurs(field, token)));
    if (!supported) return {accepted: false, evidence};
    evidence.push({label: constraint.label, field: 'text'});
  }
  return {accepted: true, evidence};
}

function queryFilteredResults(row, query) {
  const candidates = row.results || [];
  const results = candidates.filter(item => queryRelevance(item, query).accepted);
  return {results, total: candidates.length, excluded: candidates.length - results.length};
}
