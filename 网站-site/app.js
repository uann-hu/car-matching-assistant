import {mergeCatalogs,catalogLabel,validateCatalog} from './catalog.mjs';
import {createSelection} from './selection.mjs';
import {observeReveal} from './motion.mjs';
import {validate,matchCars,money,reasons,usageNotes,powerNames,useNames,searchCars} from './engine.mjs';
const $ = id => document.getElementById(id);
let cars = [];
const catalogData = {family:null,performance:null};
const selection = createSelection();
function element(tag,text,className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function safeLink(label,url) {
  try {
    const parsed = new URL(url);
    if (!['http:','https:'].includes(parsed.protocol)) return null;
    const link = element('a',`${label} ↗`);
    link.href = parsed.href; link.target='_blank'; link.rel='noopener noreferrer';
    return link;
  } catch { return null; }
}
function appendLink(parent,label,url) { const link = safeLink(label,url); if (link) parent.append(link); }
function detail(car, expanded = false) {
  const container = element('details'); container.open = expanded; container.append(element('summary','查看参数与资料来源'));
  const list = element('dl',null,'spec-list');
  const entries = [];
  for (const standard of ['CLTC','WLTC','NEDC']) entries.push([`${standard}纯电续航`,car.range[standard] ? `${car.range[standard]} km` : car.fieldStates?.[`${standard}纯电续航（km）`] === '不适用' ? '不适用' : '未收录']);
  const raw = car.raw;
  if (raw['未标测试标准纯电续航（km）']) entries.push(['未标标准续航',`${raw['未标测试标准纯电续航（km）']} km，测试标准未收录`]);
  const chargeTime = raw['快充时间（分钟）'];
  const start = raw['快充起始电量（%）'], end = raw['快充结束电量（%）'];
  entries.push(['快充时间',car.fieldStates?.['快充时间（分钟）'] === '不适用' ? '不适用' : chargeTime ? `${chargeTime} 分钟，${start && end ? `${start}%—${end}%` : '充电电量区间未收录'}` : '快充时间未收录']);
  entries.push(['快充条件',raw['快充条件原文'] || (car.fieldStates?.['快充条件原文'] === '不适用' ? '不适用' : '温度及设备条件未收录')]);
  const specs = ['座位选装说明','电池能量（kWh）','电池容量口径','快充功能','快充功率（kW）','WLTC综合油耗（L/100km）','WLTC最低荷电油耗（L/100km）','NEDC最低荷电油耗（L/100km）','CLTC最低荷电油耗（L/100km）','未标标准最低荷电油耗（L/100km）','百公里耗电量（kWh/100km）','电耗测试标准','车长（mm）','车宽（mm）','车高（mm）','轴距（mm）','后备厢容积原文（L）','后备厢测量条件','主动刹车AEB','巡航系统','泊车影像','前排座椅加热','前排座椅通风','后排座椅加热','后排座椅通风','座椅功能原文'];
  if (car.catalog === 'performance') specs.unshift('性能系列','性能定位');
  if (car.catalog === 'performance' || car.raw['配置核验说明']) specs.unshift('车门数','车身结构原文','最大功率（kW）','系统综合功率（kW）','电动机总功率（kW）','最大扭矩（N·m）','官方0-100km/h加速（s）','加速条件原文','最高车速（km/h）','整备质量（kg）','驱动方式','变速箱','前悬架类型','后悬架类型','可变悬架功能','限滑差速器或差速锁','前制动器类型','后制动器类型','前轮胎规格','后轮胎规格','WLTP纯电续航（km）','收录依据','配置核验说明');
  for (const key of specs) {
    let value = raw[key] ?? (car.fieldStates?.[key] === '不适用' ? '不适用' : '未收录');
    value = String(value);
    if (value.includes('选装') && !/\d+元/.test(value)) value += '，选装费用待确认';
    entries.push([key,value]);
  }
  for (const [label,value] of entries) list.append(element('dt',label),element('dd',value));
  container.append(list);
  const links = element('div',null,'links');
  appendLink(links,'配置资料',car.sourceUrl);
  appendLink(links,'参数来源',raw['参数数据来源']);
  appendLink(links,'官方介绍',raw['官方车型介绍页']);
  appendLink(links,'官方试驾',raw['官方试驾入口']);
  if (car.catalog === 'performance') appendLink(links,'性能依据',raw['性能依据来源']);
  container.append(links,element('p',`核验日期 ${car.verifiedDate} · 配置编号 ${car.id}`,'verified'));
  if (!raw['官方车型介绍页'] || !raw['官方试驾入口']) container.append(element('small','部分官方入口未收录，可通过已有资料来源继续查阅。'));
  return container;
}
function rentalWarning(car) {
  return element('p','电池租用版。指导价按来源记录展示，另需承担电池租用费用。电池租金待确认，具体租金及条款请向渠道确认。','rental-warning');
}
function card(group, submitted) {
  const car = group[0], article = element('article',null,'car-card'); article.dataset.id = car.id;
  const head = element('div',null,'car-head'), identity = element('div');
  identity.append(element('p',`${car.brand} · ${car.year}年款`,'car-brand'),element('h3',car.model),element('p',car.trim,'trim'));
  const price = element('div',money(car.priceYuan),'price'); price.append(element('small','万元 · 厂商指导价'));
  if (car.batteryRental) price.append(element('span','电池租用','rental-badge'));
  head.append(identity,price); article.append(head);
  const tags = element('div',null,'vehicle-tags');
  for (const tag of [car.powerRaw,car.body,`标准${car.seats}座`,car.saleStatus]) tags.append(element('span',tag));
  article.append(tags);
  if (car.batteryRental) article.append(rentalWarning(car));
  const reasonBlock = element('div',null,'reasons');
  for (const reason of reasons(car,submitted)) reasonBlock.append(element('p',reason,'reason'));
  article.append(reasonBlock);
  const preferred = submitted.rangeStandard || ['CLTC','WLTC','NEDC'].find(s=>car.range[s]);
  const metrics = element('div',null,'metrics');
  let values = [[preferred && car.range[preferred] ? `${car.range[preferred]} km` : '未收录',preferred ? `${preferred} 纯电续航` : '纯电续航'],[car.raw['快充时间（分钟）'] ? `${car.raw['快充时间（分钟）']} 分钟` : '未收录',car.raw['快充起始电量（%）'] && car.raw['快充结束电量（%）'] ? `快充 ${car.raw['快充起始电量（%）']}%—${car.raw['快充结束电量（%）']}%` : '快充 · 电量区间未收录'],[`${car.raw['轴距（mm）'] || '未收录'} mm`,'轴距']];
  if (car.catalog === 'performance') values = [[car.acceleration ? `${car.acceleration} 秒` : '未收录','官方 0—100km/h'],[car.maxPower ? `${car.maxPower} kW` : '未收录','最大功率 · 来源口径'],[car.maxTorque ? `${car.maxTorque} N·m` : '未收录','最大扭矩 · 来源口径']];
  for (const [value,label] of values) { const metric=element('div',null,'metric'); metric.append(element('strong',value),element('span',label)); metrics.append(metric); }
  article.append(metrics);
  for (const note of usageNotes(car,submitted)) article.append(element('p',note,'reason'));
  if (car.saleStatus==='停产在售') article.append(element('p','来源标注停产在售，实际库存及可订购性需向渠道确认。','notice'));
  article.append(selection.actions(car),detail(car));
  const others = element('details'); others.append(element('summary',`其他符合条件配置（${group.length-1}个）`));
  if (group.length===1) others.append(element('p','该车系当前仅此配置符合已提交条件。','reason'));
  for (const other of group.slice(1)) {
    const item = element('section',null,'other-trim');
    item.append(element('p',`${other.trim} · ${money(other.priceYuan)}万元`),element('p',`${other.powerRaw} · ${other.body} · 标准${other.seats}座 · ${other.saleStatus}`));
    if (other.batteryRental) item.append(rentalWarning(other));
    for (const reason of reasons(other,submitted)) item.append(element('p',reason,'reason'));
    for (const note of usageNotes(other,submitted)) item.append(element('p',note,'reason'));
    item.append(selection.actions(other),detail(other)); others.append(item);
  }
  article.append(others,element('p',`资料核验 ${car.verifiedDate}`,'verified'));
  return article;
}
function emptyState(title,description) {
  const node = element('div',null,'empty-state');
  node.append(element('h3',title),element('p',description));
  return node;
}

function setupFinder(catalog,prefix) {
  const get = name => $(prefix+name);
  const form = get('filters');
  get('reset').disabled = true;
  const isPerformance = catalog === 'performance';
  const fields = isPerformance
    ? ['budget','power','body','brand','seats','doors','maxAccel','sort']
    : ['budget','power','body','brand','minRange','rangeStandard','charging','sort'];
  let pool = [], brands = [], submitted = null, current = null, showAll = false;

  function reset(focus = false) {
    form.reset();
    clearErrors();
    submitted = null;
    current = null;
    showAll = false;
    for (const id of ['summary','stale','coverage','show-all']) get(id).hidden = true;
    get('results-title').textContent = isPerformance ? '探索你的驾驶热爱' : '为你的下一程做选择';
    get('status').textContent = isPerformance ? '35万元及以上性能车，按具体配置匹配。' : '5—25万元五座家用车，按预算与偏好匹配。';
    get('results').replaceChildren(emptyState(isPerformance ? '从你的性能偏好开始' : '从你的预算开始',isPerformance ? '填写预算，可选择跑车、车门、座位与加速上限。每个结果保留具体配置和性能资料来源。' : '填写预算和偏好，匹配有资料依据的车型配置。'));
    if (focus) get('budget').focus();
  }

  function clearErrors() {
    for (const node of form.querySelectorAll('.error')) node.textContent = '';
    for (const node of form.querySelectorAll('[aria-invalid]')) node.removeAttribute('aria-invalid');
  }

  function render() {
    const {matching,groups,coverage,rangeActive,accelerationActive,accelerationCoverage} = current;
    const sorting = submitted.sort === 'range_desc' ? `${submitted.rangeStandard}纯电续航降序` : submitted.sort === 'acceleration_asc' ? '官方0—100km/h加速从快到慢' : '指导价升序';
    get('results-title').textContent = groups.length ? isPerformance ? '与你相遇的性能车' : '与你的需求相遇' : '调整条件，继续探索';
    get('status').textContent = `符合条件的配置 ${matching.length} 个，涉及车系 ${groups.length} 款，当前展示 ${showAll ? groups.length : Math.min(3,groups.length)} 款。按${sorting}排列。`;
    const notes = [];
    if (rangeActive) notes.push(`符合基本条件的${coverage.base}个配置中，${coverage.known}个具备${submitted.rangeStandard}纯电续航，${coverage.missing}个因该项缺失无法判断，${coverage.inapplicable}个动力类型不适用。`);
    if (accelerationActive) notes.push(`加速操作前${accelerationCoverage.base}个配置中，${accelerationCoverage.known}个有官方加速数据，${accelerationCoverage.missing}个因缺失无法判断。不同车型测试条件请查看详情。`);
    get('coverage').hidden = !notes.length;
    get('coverage').textContent = notes.join(' ');
    get('results').replaceChildren(...groups.slice(0,showAll ? groups.length : 3).map(group=>card(group,submitted)));
    if (!matching.length) get('results').append(emptyState('当前资料库内暂无匹配','请结合已提交条件及资料覆盖说明，调整需求后重新匹配。'));
    get('show-all').hidden = groups.length <= 3;
    get('show-all').textContent = showAll ? '收起为首屏三款' : `查看全部匹配车系（${groups.length}款）`;
    observeReveal(get('results'));
  }

  form.addEventListener('submit',event=>{
    event.preventDefault();
    clearErrors();
    const data = new FormData(form);
    const input = Object.fromEntries(fields.map(key=>[key,data.get(key)]));
    if (!isPerformance) input.uses = data.getAll('uses');
    const result = validate(input,brands,catalog);
    if (Object.keys(result.errors).length) {
      for (const [key,message] of Object.entries(result.errors)) {
        get(`${key}-error`).textContent = message;
        get(key)?.setAttribute('aria-invalid','true');
      }
      get(Object.keys(result.errors)[0])?.focus();
      if (submitted) {
        get('stale').textContent = '输入有误，以下结果对应上次提交条件。修正后请重新匹配。';
        get('stale').hidden = false;
      }
      return;
    }
    submitted = result.value;
    current = matchCars(pool,submitted,catalog);
    showAll = false;
    get('stale').hidden = true;
    const chips = [`${submitted.budget}万元以内`,powerNames[submitted.power],submitted.body === 'any' ? '不限车身' : submitted.body,submitted.brand || '不限品牌'];
    if (isPerformance) {
      if (submitted.seats !== 'any') chips.push(`${submitted.seats}座`);
      if (submitted.doors !== 'any') chips.push(`${submitted.doors}门`);
      if (submitted.maxAccel !== null) chips.push(`0—100km/h ≤ ${submitted.maxAccel}秒`);
    } else {
      if (submitted.rangeStandard) chips.push(`${submitted.rangeStandard}${submitted.minRange!==null ? ` ≥ ${submitted.minRange} km` : ''}`);
      chips.push({yes:'有固定充电',no:'无固定充电',unknown:'充电条件待确认'}[submitted.charging],...submitted.uses.map(use=>useNames[use]));
    }
    get('summary').replaceChildren(...chips.map(text=>element('span',text,'pill')));
    get('summary').hidden = false;
    render();
    if (window.innerWidth <= 640) get('results-title').closest('.results-panel').scrollIntoView({block:'start',behavior:'smooth'});
  });
  form.addEventListener('input',()=>{
    if (!submitted) return;
    get('stale').textContent = '条件已修改，以下结果对应上次提交条件。请重新匹配。';
    get('stale').hidden = false;
  });
  get('reset').addEventListener('click',event=>reset(event.isTrusted));
  get('show-all').addEventListener('click',()=>{showAll = !showAll;render();});

  return {
    setData(payload) {
      pool = payload.cars;
      brands = [...new Set(pool.map(car=>car.brand))].sort();
      for (const brand of brands) {
        const option = element('option',brand);
        option.value = brand;
        get('brand').append(option);
      }
      get('submit').disabled = false;
      get('reset').disabled = false;
      reset();
    },
    showError() {
      get('status').textContent = '车型数据暂时无法加载，请重新加载页面后重试。';
      get('results').replaceChildren(emptyState('车型资料加载失败','请检查本地启动方式后重新加载。'));
      const retry = element('button','重新加载资料','button secondary');
      retry.type = 'button';
      retry.addEventListener('click',()=>location.reload());
      get('results').append(retry);
    }
  };
}

const finders = {family:setupFinder('family',''),performance:setupFinder('performance','perf-')};

async function load() {
  const paths = ['./车型数据-data/cars.json','./车型数据-data/performance-cars.json','./车型数据-data/supplemental-cars.json'];
  const results = await Promise.allSettled(paths.map(async path=>{
    const response = await fetch(path);
    if (!response.ok) throw new Error('数据读取失败');
    return validateCatalog(await response.json());
  }));
  const descriptions = [], missing = [];
  results.forEach((result,index)=>{
    if (result.status !== 'fulfilled') missing.push(['家用车','性能车','补充车型'][index]);
  });
  cars = mergeCatalogs(results.map(result=>result.status === 'fulfilled' ? result.value : null));
  for (const catalog of ['family','performance']) {
    const pool = cars.filter(car=>car.catalog === catalog);
    if (pool.length) {
      const payload = {meta:{configCount:pool.length,seriesCount:new Set(pool.map(car=>car.seriesId)).size},cars:pool};
      catalogData[catalog] = payload;
      finders[catalog].setData(payload);
      descriptions.push(`${catalog === 'family' ? '家用车' : '性能车'} ${payload.meta.configCount} 个配置 / ${payload.meta.seriesCount} 个车系`);
    } else finders[catalog].showError();
  }
  const extra = cars.filter(car=>car.catalog === 'supplemental');
  if (extra.length) descriptions.push(`补充资料 ${extra.length} 个配置`);
  selection.setCars(cars,missing.length > 0);
  $('scope-count').textContent = descriptions.join(' · ') || '车型资料暂时无法加载';
  const dates = cars.map(car=>car.verifiedDate).sort();
  $('scope-date').textContent = dates.length ? `核验 ${dates[0]}${dates.at(-1)!==dates[0] ? `—${dates.at(-1)}` : ''}` : '';
  $('search-submit').disabled = !cars.length;
  $('search-load-warning').hidden = !missing.length;
  $('search-load-warning').textContent = `${missing.join('、')}资料加载失败。当前自由搜索仅查询已成功加载的资料，可刷新页面重试。`;
  updateSearchBrands();
  if (cars.length) runSearch();
  else $('search-status').textContent = '车型数据暂时无法加载，请重新加载页面后重试。';
}

let searchResult = null;
let visibleSeries = 12;
let selectedVehicleId = null;

const modes = ['finder','performance','lookup','saved','compare'];
function changeMode(event) {
  const requested = location.hash.slice(1);
  if (requested && !modes.includes(requested)) return;
  const mode = modes.includes(requested) ? requested : 'finder';
  for (const id of modes) $(id).hidden = mode !== id;
  for (const link of document.querySelectorAll('.mode-link')) {
    const active = link.dataset.mode === mode;
    link.classList.toggle('active',active);
    if (active) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
  observeReveal($(mode));
  if (event && modes.includes(requested)) $(mode).scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',changeMode);
// Activate the section before scrolling, including clicks on the current hash.
document.addEventListener('click',event=>{
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const hash = link.getAttribute('href');
  if (!modes.includes(hash.slice(1))) return;
  event.preventDefault();
  if (location.hash !== hash) history.pushState(null,'',hash);
  changeMode(true);
});
window.addEventListener('popstate',()=>changeMode(true));
changeMode();

function renderVehicle(car) {
  selectedVehicleId = car.id;
  const article = element('article',null,'car-card query-card');
  article.dataset.id = car.id;
  const heading = element('div',null,'car-head');
  const identity = element('div');
  const title = element('h3',car.model);
  title.id = 'vehicle-detail-title';
  identity.append(element('p',`${catalogLabel(car)} · ${car.brand} · ${car.year}年款`,'car-brand'),title,element('p',car.trim,'trim'));
  const price = element('div',money(car.priceYuan),'price');
  price.append(element('small',car.priceYuan === null ? '国内指导价未公布' : car.saleStatus === '停售' ? '万元 · 历史指导价' : '万元 · 厂商指导价'));
  heading.append(identity,price);
  const tags = element('div',null,'vehicle-tags');
  for (const tag of [car.powerRaw,car.body,`标准${car.seats}座`,car.saleStatus]) tags.append(element('span',tag));
  article.append(heading,tags,selection.actions(car));
  if (car.batteryRental) article.append(rentalWarning(car));
  if (car.saleStatus === '停产在售') article.append(element('p','来源标注停产在售，实际库存及可订购性需向渠道确认。','notice'));
  if (car.raw['配置核验说明']) article.append(element('p',car.raw['配置核验说明'],'notice'));
  article.append(element('p','厂商指导价，税费、保险、选装及电池租用等费用另计。','reason'),detail(car,true));
  $('vehicle-detail').replaceChildren(article);
  observeReveal($('vehicle-detail'));
  for (const button of document.querySelectorAll('.trim-choice')) {
    const selected = button.dataset.id === selectedVehicleId;
    button.classList.toggle('selected',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
  if (window.innerWidth <= 850) $('vehicle-detail').scrollIntoView({block:'start',behavior:'smooth'});
}

function renderSearch() {
  const {matching,groups} = searchResult;
  const shown = groups.slice(0,visibleSeries);
  $('search-status').textContent = `找到 ${groups.length} 个车系、${matching.length} 个配置，当前展示 ${shown.length} 个车系。选择具体配置查看资料。`;
  const nodes = shown.map(group => {
    const first = group[0];
    const section = element('section',null,'series-result');
    const categories = [...new Set(group.map(car=>catalogLabel(car)))].join(' / ');
    section.append(element('p',`${first.brand} · ${categories}`,'car-brand'),element('h3',first.model));
    const prices = group.map(car=>car.priceYuan).filter(Number.isFinite);
    const minimum = Math.min(...prices), maximum = Math.max(...prices);
    const priceText = prices.length ? `指导价 ${money(minimum)}${minimum===maximum ? '' : `—${money(maximum)}`} 万元${prices.length < group.length ? '（部分配置未公布）' : ''}` : '国内指导价未公布';
    section.append(element('p',`${group.length} 个符合查询的配置 · ${priceText}`,'series-meta'));
    const choices = element('details');
    choices.open = groups.length===1 || group.some(car=>car.id===selectedVehicleId);
    choices.append(element('summary','选择具体配置'));
    for (const car of group) {
      const button = element('button',null,'trim-choice');
      button.type = 'button'; button.dataset.id = car.id;
      button.setAttribute('aria-pressed',String(car.id===selectedVehicleId));
      button.classList.toggle('selected',car.id===selectedVehicleId);
      button.append(element('span',car.trim),element('span',`${car.priceYuan === null ? '指导价未公布' : `${money(car.priceYuan)}万元`} · ${car.seats}座${car.batteryRental ? ' · 电池租用' : ''}`));
      button.addEventListener('click',()=>renderVehicle(car));
      choices.append(button);
    }
    section.append(choices);
    return section;
  });
  if (!groups.length) {
    const empty = element('div',null,'empty-state');
    empty.append(element('h3','当前资料库未找到该车辆'),element('p','可以缩短关键词、检查车型名称，或清除品牌条件后重试。资料库覆盖当前收录范围。'));
    nodes.push(empty);
  }
  $('search-results').replaceChildren(...nodes);
  observeReveal($('search-results'));
  $('search-more').hidden = groups.length <= visibleSeries;
  $('search-more').textContent = `显示更多车系（剩余${Math.max(0,groups.length-visibleSeries)}款）`;
}

function runSearch() {
  if (!cars.length) return;
  searchResult = searchCars(searchPool(),$('search-keyword').value,$('search-brand').value);
  visibleSeries = 12;
  selectedVehicleId = null;
  const empty = element('div',null,'empty-state');
  const title = element('h3','选择你想了解的车'); title.id='vehicle-detail-title';
  empty.append(title,element('p','展开车系列表，选择具体配置后查看完整参数与资料来源。'));
  $('vehicle-detail').replaceChildren(empty);
  renderSearch();
}
function searchPool() {
  const catalog = $('search-catalog').value;
  return catalog === 'all' ? cars : cars.filter(car=>car.catalog === catalog);
}
function updateSearchBrands() {
  const previous = $('search-brand').value;
  const brands = [...new Set(searchPool().map(car=>car.brand))].sort();
  const all = element('option','全部品牌'); all.value = '';
  $('search-brand').replaceChildren(all);
  for (const brand of brands) {
    const option = element('option',brand); option.value = brand;
    $('search-brand').append(option);
  }
  $('search-brand').value = brands.includes(previous) ? previous : '';
}
$('search-catalog').addEventListener('change',()=>{updateSearchBrands();runSearch();});
$('vehicle-search').addEventListener('submit',event=>{event.preventDefault();runSearch();});
$('search-keyword').addEventListener('input',runSearch);
$('search-brand').addEventListener('change',runSearch);
$('search-reset').addEventListener('click',()=>{$('vehicle-search').reset();updateSearchBrands();runSearch();$('search-keyword').focus();});
$('search-more').addEventListener('click',()=>{visibleSeries+=12;renderSearch();});
load();
window.addEventListener('selection-open-car',event=>{
  if (location.hash !== '#lookup') history.pushState(null,'','#lookup');
  changeMode();
  renderVehicle(event.detail);
  requestAnimationFrame(()=>$('vehicle-detail').scrollIntoView({block:'start'}));
});
document.documentElement.dataset.appReady = 'true';
