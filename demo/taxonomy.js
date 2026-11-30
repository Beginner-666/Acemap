const fieldTranslations = {
  'Agricultural and Biological Sciences': '农业与生物科学',
  'Arts and Humanities': '艺术与人文学科',
  'Biochemistry, Genetics and Molecular Biology': '生物化学、遗传学与分子生物学',
  'Business, Management and Accounting': '商业、管理与会计',
  'Chemical Engineering': '化学工程',
  'Chemistry': '化学',
  'Computer Science': '计算机科学',
  'Decision Sciences': '决策科学',
  'Dentistry': '口腔医学',
  'Earth and Planetary Sciences': '地球与行星科学',
  'Economics, Econometrics and Finance': '经济学、计量经济学与金融',
  'Energy': '能源',
  'Engineering': '工程学',
  'Environmental Science': '环境科学',
  'Health Professions': '健康专业',
  'Immunology and Microbiology': '免疫学与微生物学',
  'Materials Science': '材料科学',
  'Mathematics': '数学',
  'Medicine': '医学',
  'Neuroscience': '神经科学',
  'Nursing': '护理学',
  'Pharmacology, Toxicology and Pharmaceutics': '药理学、毒理学与药剂学',
  'Physics and Astronomy': '物理学与天文学',
  'Psychology': '心理学',
  'Social Sciences': '社会科学',
  'Veterinary': '兽医学',
};

const fieldChineseAliases = {
  'Medicine': ['医疗', '临床', '诊断', '医生'],
  'Social Sciences': ['教育', '教学', '法律', '社会学', '政治学'],
  'Arts and Humanities': ['历史', '文学', '哲学', '艺术', '考古'],
  'Economics, Econometrics and Finance': ['经济', '金融', '计量经济'],
  'Agricultural and Biological Sciences': ['农业', '生物', '植物', '生态'],
  'Biochemistry, Genetics and Molecular Biology': ['基因', '分子生物', '遗传'],
  'Business, Management and Accounting': ['管理', '商业', '会计'],
  'Materials Science': ['材料', '纳米材料'],
  'Engineering': ['机械', '土木', '工程'],
  'Environmental Science': ['环境', '气候'],
  'Physics and Astronomy': ['物理', '天文'],
  'Pharmacology, Toxicology and Pharmaceutics': ['药物', '制药'],
  'Immunology and Microbiology': ['免疫', '微生物'],
};

// Confirmable bilingual search hints; the user selects the resulting topic.
const topicSearchTranslations = {
  '教育': 'education', '教学': 'teaching', '医学教育': 'medical education',
  '临床诊断': 'clinical diagnosis', '癌症': 'cancer', '肿瘤': 'oncology',
  '医疗问答': 'medical question answering', '历史': 'history',
  '法律': 'law', '经济': 'economics', '金融': 'finance',
  '气候变化': 'climate change', '能源材料': 'energy materials',
  '心理健康': 'mental health', '农业': 'agriculture', '护理': 'nursing',
  '社会学': 'sociology', '药物研发': 'drug discovery',
};

const taxonomyByTerm = new Map();
let taxonomyFields = [];
let taxonomySubfields = [];
let taxonomyTopics = [];

function initializeTaxonomy(snapshot) {
  taxonomyFields = snapshot.fields || [];
  taxonomySubfields = snapshot.subfields || [];
  taxonomyTopics = snapshot.topics || [];
  for (const entity of [...taxonomyFields, ...taxonomySubfields, ...taxonomyTopics]) {
    const label = entity.display_name;
    taxonomyByTerm.set(entity.id, entity);
    taxonomyByTerm.set(normalizeTerms(label), entity);
    const translated = fieldTranslations[label];
    const legacyTerm = normalizeTerms(label);
    const aliases = [label, ...(entity.aliases || []), ...(topicAliases.get(legacyTerm) || []), ...(translated ? [translated] : [])];
    researchSignals[entity.id] = [...(researchSignals[legacyTerm] || []), ...(fieldChineseAliases[label] || [])];
    topicAliases.set(entity.id, aliases);
    for (const alias of aliases) {
      // The exact query keeps the entity's specific name.
      if (!topicByAlias.has(normalizeTerms(alias))) topicByAlias.set(normalizeTerms(alias), label);
    }
  }
}

function resolveProfileTerm(term) {
  if (topicAliases.has(term) && !term.startsWith('https://')) return term;
  return taxonomyByTerm.get(term)?.id || term;
}

function taxonLabel(entity, language) {
  return language === 'zh' ? fieldTranslations[entity.display_name] || entity.display_name : entity.display_name;
}

function searchTaxonomy(query, fieldIds) {
  const normalized = normalizeTerms(query);
  const translated = topicSearchTranslations[query.trim()] || alignResearchQuery(query);
  const tokens = normalizeTerms(translated).split(' ').filter(Boolean);
  const fields = new Set(fieldIds);
  const candidates = [...taxonomySubfields, ...taxonomyTopics].filter(entity => !fields.size || fields.has(entity.field?.id));
  const ranked = candidates.map(entity => {
    const name = normalizeTerms(entity.display_name);
    const keywords = normalizeTerms((entity.keywords || []).join(' '));
    const direct = name === normalized ? 10 : name.includes(normalized) && normalized ? 5 : 0;
    const score = direct + tokens.reduce((sum, token) => sum + (termOccurs(name, token) ? 2 : termOccurs(keywords, token) ? 0.5 : 0), 0);
    return {entity, score};
  });
  return ranked.filter(item => !normalized || item.score > 0)
    .sort((a, b) => b.score - a.score || a.entity.display_name.localeCompare(b.entity.display_name))
    .slice(0, 40).map(item => item.entity);
}

function taxonomyEvidence(fields, interest) {
  const entity = taxonomyByTerm.get(interest.term) || taxonomyByTerm.get(normalizeTerms(interest.term));
  if (!entity) return null;
  if (fields.taxonomyIds?.has(entity.id)) return {strength: 1, alias: entity.display_name, field: 'taxonomy'};
  const nameTokens = normalizeTerms(entity.display_name).split(' ')
    .filter(token => token.length > 2 && !['and', 'the', 'for', 'with', 'from'].includes(token));
  if (nameTokens.length < 2) return null;
  let best = null;
  fields.forEach((field, index) => {
    const text = normalizeTerms(field);
    const coverage = nameTokens.filter(token => termOccurs(text, token)).length / nameTokens.length;
    if (coverage < 0.6) return;
    const strength = coverage * (index < 2 ? 0.9 : index === 2 ? 0.2 : 0.7);
    if (!best || best.strength < strength) best = {strength, alias: entity.display_name, field: index < 2 ? 'title' : index === 2 ? 'abstract' : 'metadata'};
  });
  return best;
}

researchRoles.push(
  [['医生', 'physician'], ['medicine']],
  [['教师', 'teacher'], ['education']],
  [['经济与金融从业者', 'economist'], ['economics econometrics and finance']],
  [['法律从业者', 'legal professional'], ['law']],
  [['历史与人文研究者', 'humanities researcher'], ['history', 'arts and humanities']],
  [['环境与能源工程师', 'environmental engineer'], ['environmental science', 'energy']],
  [['材料工程师', 'materials engineer'], ['materials science']],
  [['农业从业者', 'agricultural professional'], ['agricultural and biological sciences']],
  [['护理人员', 'nurse'], ['nursing']],
  [['心理健康从业者', 'mental health professional'], ['psychology']],
  [['研究人员或学生', 'researcher or student'], []],
);
roleSearchTerms.push('medicine', 'education', 'economics', 'law', 'history',
  'environmental science', 'materials science', 'agriculture', 'nursing', 'psychology', '');

// Subject terms supplement broad fields when paper metadata has no taxonomy ID.
const additionalSignals = {
  medicine: ['clinical', 'patient', 'patients', 'diagnosis', 'healthcare', '临床', '患者', '诊断'],
  education: ['teaching', 'learning outcomes', 'students', 'classroom', 'tutoring', '教学', '学生', '课堂'],
  law: ['legal', 'judicial', 'legislation', '法律', '司法', '立法'],
  history: ['historical', 'historiography', 'archaeology', '历史', '考古'],
  'arts and humanities': ['literature', 'philosophy', 'historical', '文学', '哲学'],
  'economics econometrics and finance': ['economic', 'financial', 'econometric', '经济', '金融'],
  'environmental science': ['climate', 'pollution', 'sustainability', '环境', '气候', '污染'],
  'materials science': ['material', 'materials', 'nanomaterials', '材料', '纳米材料'],
  nursing: ['nurses', 'nursing care', '护理', '护士'],
  psychology: ['psychological', 'mental health', '心理', '心理健康'],
  energy: ['renewable energy', 'solar energy', 'wind energy', 'batteries', '能源', '电池', '可再生能源'],
  'agricultural and biological sciences': ['agriculture', 'agricultural', 'crop', 'crops', 'plant science', '农业', '农作物', '植物科学'],
};

function registerTaxonomySignals() {
  for (const [term, aliases] of Object.entries(additionalSignals)) {
    const key = resolveProfileTerm(term);
    if (!topicAliases.has(key)) topicAliases.set(key, [term]);
    researchSignals[key] = [...(researchSignals[key] || []), ...aliases];
  }
}
