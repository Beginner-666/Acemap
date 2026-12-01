/* SVG evidence map: stable positions, readable titles, original relation data. */
window.renderNeighborhoodGraph = function ({svg, query, expansions, edges, papers, activeLabel, lang, onSelect}) {
  const ns = 'http://www.w3.org/2000/svg';
  const zh = lang === 'zh';
  const width = Math.max(560, svg.clientWidth || 640);
  const cardWidth = Math.min(300, (width - 108) / 2);
  const left = 26, right = width - 26 - cardWidth;
  const normalize = value => String(value || '').trim().toLowerCase();
  const relation = value => String(value || 'RelatedTo').split('/').filter(Boolean).pop();
  const make = (name, attrs = {}, parent = svg) => {
    const node = document.createElementNS(ns, name);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    parent.appendChild(node); return node;
  };
  const text = (value, x, y, cls, parent = svg) => {
    const node = make('text', {x, y, class: cls}, parent); node.textContent = value; return node;
  };
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  measure.font = '500 13px "Segoe UI", "Microsoft YaHei", sans-serif';
  function wrap(value, maxWidth) {
    const words = String(value).match(/[\u3400-\u9fff]|[^\s\u3400-\u9fff]+\s*/g) || [''];
    const lines = []; let line = '';
    for (const word of words) {
      if (measure.measureText(line + word).width > maxWidth && line) { lines.push(line.trim()); line = ''; }
      // Long identifiers also wrap, rather than escaping the card.
      for (const char of word) {
        if (measure.measureText(line + char).width > maxWidth && line) { lines.push(line.trim()); line = ''; }
        line += char;
      }
    }
    if (line.trim()) lines.push(line.trim());
    return lines.length ? lines : [''];
  }
  svg.replaceChildren();
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', zh ? '查询、扩展概念与检索论文。可用 Tab 和回车选择节点。' : 'Query, expanded concepts and retrieved papers. Use Tab and Enter to select nodes.');
  const edgeLayer = make('g', {'aria-hidden': 'true'});
  const nodeLayer = make('g');
  const concepts = expansions.slice(0, 5).filter((item, index, all) =>
    normalize(item.term) !== normalize(query) && all.findIndex(other => normalize(other.term) === normalize(item.term)) === index);
  const rootWidth = Math.min(340, width - 60);
  const rootLines = wrap(query, rootWidth - 38);
  const root = {label: query, kind: 'query', x: (width - rootWidth) / 2, y: 16, w: rootWidth,
    h: 46 + rootLines.length * 18, lines: rootLines, caption: zh ? '研究问题' : 'RESEARCH QUESTION'};
  const headingY = root.y + root.h + 38;
  const startY = headingY + 20;
  function column(items, kind, x) {
    let y = startY;
    return items.map((item, index) => {
      const label = kind === 'concept' ? item.term : item.title;
      const lines = wrap(label, cardWidth - 36);
      const relations = edges.filter(edge =>
        (normalize(edge.subject) === normalize(query) && normalize(edge.object) === normalize(label)) ||
        (normalize(edge.object) === normalize(query) && normalize(edge.subject) === normalize(label)));
      const rels = [...new Set(relations.map(edge => relation(edge.relation)))];
      const caption = kind === 'paper' ? `${zh ? '检索论文' : 'RETRIEVED PAPER'}  ${String(index + 1).padStart(2, '0')}` :
        (rels.join(' · ') || (zh ? '查询扩展' : 'QUERY EXPANSION'));
      const captionLines = wrap(caption, cardWidth - 36);
      const result = {label, kind, x, y, w: cardWidth, h: 30 + captionLines.length * 15 + lines.length * 18,
        lines, captionLines, caption, relations, item};
      y += result.h + 14;
      return result;
    });
  }
  const conceptNodes = column(concepts, 'concept', left);
  const paperNodes = column(papers.slice(0, 4), 'paper', right);
  const nodes = [root, ...conceptNodes, ...paperNodes];
  const height = Math.max(startY + 85, ...nodes.map(node => node.y + node.h)) + 43;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.style.aspectRatio = `${width} / ${height}`;
  text(`${zh ? '扩展概念' : 'EXPANDED CONCEPTS'}  ${conceptNodes.length}`, left, headingY, 'map-heading');
  text(`${zh ? '论文候选' : 'RETRIEVED PAPERS'}  ${paperNodes.length}`, right, headingY, 'map-heading');
  const defs = make('defs');
  const marker = make('marker', {id:'map-arrow', viewBox:'0 0 6 6', refX:5, refY:3, markerWidth:5, markerHeight:5, orient:'auto-start-reverse'}, defs);
  make('path', {d:'M0 0 L6 3 L0 6', fill:'#c2b7a6'}, marker);
  function path(d, description, dashed = false, direction = '') {
    const node = make('path', {d, class:`map-edge${dashed ? ' paper-link' : ''}`}, edgeLayer);
    if (direction) node.setAttribute(`marker-${direction}`, 'url(#map-arrow)');
    const title = make('title', {}, node); title.textContent = description;
  }
  for (const node of [...conceptNodes, ...paperNodes]) {
    const isConcept = node.kind === 'concept';
    const targetX = isConcept ? node.x + node.w : node.x;
    const targetY = node.y + node.h / 2;
    const middle = width / 2 + (isConcept ? -10 : 10);
    const d = `M${width/2} ${root.y+root.h} C${middle} ${root.y+root.h+24},${middle} ${targetY},${targetX} ${targetY}`;
    if (isConcept && node.relations.length) {
      // One visual path per node pair; every underlying relation stays in the label and evidence panel.
      const out = node.relations.some(edge => normalize(edge.subject) === normalize(query));
      const into = node.relations.some(edge => normalize(edge.object) === normalize(query));
      path(d, node.relations.map(edge => `${edge.subject} → ${relation(edge.relation)} → ${edge.object}`).join('\n'), false, out ? 'end' : 'start');
      if (out && into) edgeLayer.lastChild.setAttribute('marker-start', 'url(#map-arrow)');
    } else {
      path(d, isConcept ? (zh ? '查询扩展' : 'Query expansion') : (zh ? '检索结果' : 'Retrieved result'), true, 'end');
    }
  }
  // Keep relations between visible expansion concepts, when present in the source.
  edges.forEach(edge => {
    const from = conceptNodes.find(node => normalize(node.label) === normalize(edge.subject));
    const to = conceptNodes.find(node => normalize(node.label) === normalize(edge.object));
    if (!from || !to || from === to) return;
    path(`M${left} ${from.y+from.h/2} C4 ${from.y+from.h/2},4 ${to.y+to.h/2},${left} ${to.y+to.h/2}`,
      `${edge.subject} → ${relation(edge.relation)} → ${edge.object}`, false, 'end');
  });
  for (const node of nodes) {
    const group = make('g', {class:`map-node ${node.kind}${normalize(node.label) === normalize(activeLabel || query) ? ' selected' : ''}`,
      tabindex:0, role:'button', 'aria-pressed':String(normalize(node.label) === normalize(activeLabel || query)),
      'aria-label':`${node.label} — ${node.caption}`, 'data-label':node.label}, nodeLayer);
    const title = make('title', {}, group); title.textContent = node.label;
    make('rect', {x:node.x, y:node.y, width:node.w, height:node.h, rx:9}, group);
    const captionLines = node.captionLines || [node.caption];
    captionLines.forEach((line, index) => text(line, node.x+18, node.y+21+index*15, 'map-caption', group));
    node.lines.forEach((line, index) => text(line, node.x+18, node.y+25+captionLines.length*15+index*18, 'map-label', group));
    const activate = () => onSelect(node.label, node.kind, node.item);
    group.addEventListener('click', activate);
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {event.preventDefault();activate();
        [...svg.querySelectorAll('.map-node')].find(el => el.dataset.label === node.label)?.focus({preventScroll:true});}
    });
  }
  if (!conceptNodes.length) text(zh ? '暂无扩展概念' : 'No expanded concepts', left, startY + 25, 'map-note');
  if (!paperNodes.length) text(zh ? '暂无检索论文' : 'No retrieved papers', right, startY + 25, 'map-note');
  text(zh ? '点击节点查看证据 · 虚线表示检索 / 扩展连接' : 'Select a node for evidence · Dashed lines: retrieval / expansion', left, height-15, 'map-note');
};
