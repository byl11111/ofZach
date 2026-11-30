'use strict';
const catalog = lessonCatalog;
const groups = {
  basic: '1_drawingWithTime_1 basic line(1)',
  avsys2012: 'avsys2012',
  'drawing-examples-master': 'drawing-examples-master'
};
const onPage = id => document.getElementById(id);
const nav = onPage('directory'), search = onPage('search');
const player = onPage('player'), sourceSelect = onPage('source-select');
let current = catalog[0];
let cleanupScene = () => {};

const special = {
  basic: {
    title: '点与线',
    usage: '按下并拖动。右侧滑块逐点查看坐标差与距离。',
    principle: '原程序把坐标依次放进一个列表。下一次落笔仍会连接上一笔的末点。原始代码没有为数组中的点记录时间。',
    formulas: ['P(λ) = (1 − λ)Pᵢ₋₁ + λPᵢ，0 ≤ λ ≤ 1', 'dᵢ = √((xᵢ − xᵢ₋₁)² + (yᵢ − yᵢ₋₁)²)'],
    steps: ['按下和拖动事件各添加一个点。', '从第二个点开始画黑圆，连接它和前一点。'],
    note: '内嵌此前完成的静音原版及有声扩展。有声绘图使用随课件提供的原音。'
  },
  unavailable: {
    title: '只有工程配置',
    usage: '展开下方「查看原始工程配置」可查看文件实际内容。',
    principle: '这个目录和对应压缩包仅包含 IDE 工程文件。工程名能提示主题，但配置没有定义可核对的交互、公式或算法。',
    formulas: [], steps: []
  }
};
function chapterName(entry) { return entry.chapter === 'temp' ? 'temp · 早期副本' : entry.chapter; }
function spec(entry) {
  if (entry.unavailable) return special.unavailable;
  if (entry.kind === 'basic') return special.basic;
  const lesson = lessons.get(entry.kind);
  const draft = entry.chapter === 'temp' && draftLessons.get(entry.kind);
  return draft ? { ...lesson, ...draft } : lesson;
}
function route(entry) { return '#' + entry.id.split('/').map(encodeURIComponent).join('/'); }
function routeEntry() {
  try { return catalog.find(entry => entry.id === decodeURIComponent(location.hash.slice(1))) || catalog[0]; }
  catch { return catalog[0]; }
}
function folderDetails(name, classname, expanded) {
  const list = elements('details', null, classname);
  list.open = expanded;
  list.append(elements('summary', name));
  return list;
}
function redrawNav() {
  const previous = new Map(Array.from(nav.querySelectorAll('details[data-path]'), el => [el.dataset.path, el.open]));
  const term = search.value.trim().toLowerCase();
  const filtered = catalog.filter(entry => [entry.name, entry.folder, chapterName(entry), spec(entry)?.title].join(' ').toLowerCase().includes(term));
  onPage('case-count').textContent = term ? filtered.length + ' / ' + catalog.length : catalog.length + ' 个条目';
  nav.replaceChildren();
  if (!filtered.length) { nav.append(elements('p', '没有匹配的案例。', 'empty-result')); return; }
  for (const group of Object.keys(groups)) {
    const entries = filtered.filter(entry => entry.group === group);
    if (!entries.length) continue;
    const parent = folderDetails(groups[group] + ' · ' + entries.length, 'folder', Boolean(term) || group === current.group || previous.get(group) === true);
    parent.dataset.path = group;
    const distinct = [...new Set(entries.map(entry => entry.chapter))];
    for (const chapter of distinct) {
      const chapterPath = group + '/' + chapter;
      const branch = chapter !== groups[group] ? folderDetails(chapterName({ chapter }), 'chapter', Boolean(term) || (current.group === group && current.chapter === chapter) || previous.get(chapterPath) === true) : parent;
      if (branch !== parent) { branch.dataset.path = chapterPath; parent.append(branch); }
      for (const entry of entries.filter(item => item.chapter === chapter)) {
        const link = elements('a', null, 'case-link');
        link.href = route(entry);
        if (entry === current) link.setAttribute('aria-current', 'page');
        link.append(elements('strong', entry.unavailable ? '工程配置' : spec(entry)?.title || entry.name), elements('small', entry.name));
        branch.append(link);
      }
    }
    nav.append(parent);
  }
}
function switchCase() {
  cleanupScene();
  cleanupScene = () => {};
  current = routeEntry();
  const details = spec(current);
  const index = catalog.indexOf(current);
  onPage('prev').disabled = index === 0;
  onPage('next').disabled = index === catalog.length - 1;
  onPage('title').textContent = current.unavailable ? current.name : details.title;
  onPage('case-id').textContent = current.name;
  onPage('crumb').textContent = groups[current.group] + (current.chapter === groups[current.group] ? '' : ' / ' + chapterName(current));
  document.title = onPage('title').textContent + ' · 创意编程课件';
  onPage('instructions').textContent = details.usage;
  onPage('principle').textContent = details.principle;
  onPage('formulas').replaceChildren(...details.formulas.map(s => elements('code', s)));
  onPage('formulas').hidden = !details.formulas.length;
  onPage('algorithm').replaceChildren(...details.steps.map(s => elements('li', s)));
  onPage('algorithm').hidden = !details.steps.length;
  const note = typeof details.note === 'function' ? details.note(current) : details.note;
  onPage('adaptation').textContent = note || '';
  onPage('adaptation').hidden = !note;
  sourceSelect.replaceChildren(...Object.keys(current.code).map(filename => elements('option', filename)));
  if (current.code['src/testApp.cpp']) sourceSelect.value = 'src/testApp.cpp';
  onPage('source-label').textContent = current.unavailable ? '查看原始工程配置' : '查看原始 C++ 源码';
  onPage('source').open = false;
  onPage('source-code').textContent = current.code[sourceSelect.value] || '';
  onPage('folder').textContent = '课件 / ' + current.folder;
  player.replaceChildren();
  if (current.kind === 'basic') {
    const frame = elements('iframe', null, 'case-frame');
    frame.src = 'basic.html'; frame.title = '点与线绘图实验'; frame.allow = 'autoplay';
    player.append(frame);
  } else if (current.unavailable) {
    const box = elements('div', null, 'placeholder');
    box.append(elements('p', '缺少实现源码，无法核对原程序的效果。该条目保留在原章节内。'));
    player.append(box);
  } else {
    cleanupScene = mountScene(player, current, details);
  }
  redrawNav();
}
sourceSelect.addEventListener('change', () => { onPage('source-code').textContent = current.code[sourceSelect.value] || ''; });
search.addEventListener('input', redrawNav);
onPage('prev').addEventListener('click', () => { location.hash = route(catalog[catalog.indexOf(current) - 1]); });
onPage('next').addEventListener('click', () => { location.hash = route(catalog[catalog.indexOf(current) + 1]); });
onPage('jump-math').addEventListener('click', () => onPage('explanation').scrollIntoView({ block: 'start' }));
window.addEventListener('hashchange', () => { switchCase(); window.scrollTo(0,0); });
switchCase();
