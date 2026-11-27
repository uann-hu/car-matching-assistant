const STORAGE = 'car-assistant-selection-v1';
export const vehicleKey = car => `${car.catalog}:${car.id}`;
export function readSelection(storage) {
  try {
    const data = JSON.parse(storage.getItem(STORAGE));
    const clean = value => [...new Set(Array.isArray(value) ? value.filter(id=>typeof id === 'string') : [])];
    return {saved:clean(data?.saved),compare:clean(data?.compare).slice(0,4)};
  } catch { return {saved:[],compare:[]}; }
}
export function comparisonRows(cars) {
  const rawFields = ['配置核验说明','车长（mm）','车宽（mm）','车高（mm）','轴距（mm）','后备厢容积原文（L）','后备厢测量条件','最大功率（kW）','系统综合功率（kW）','电动机总功率（kW）','最大扭矩（N·m）','官方0-100km/h加速（s）','加速条件原文','WLTP纯电续航（km）','快充时间（分钟）','快充起始电量（%）','快充结束电量（%）','快充条件原文','主动刹车AEB','巡航系统','泊车影像','前排座椅加热','前排座椅通风','后排座椅加热','后排座椅通风','座椅功能原文'];
  const fields = [
    ['指导价（万元）',c=>(Number.isFinite(c.priceYuan) ? (c.priceYuan/10000).toFixed(2) : '未公布')],['动力',c=>c.powerRaw],['车身',c=>c.body],['标准座位数',c=>c.seats],['在售状态',c=>c.saleStatus],
    ['电池租用',c=>c.batteryRental ? '电池租用版，另付租金；金额及条款待确认' : '未标注为电池租用版'],
    ...['CLTC','WLTC','NEDC'].map(s=>[`${s}纯电续航（km）`,c=>c.range?.[s] ?? (c.fieldStates?.[`${s}纯电续航（km）`] === '不适用' ? '不适用' : '未收录')]),
    ...rawFields.map(k=>[k,c=>c.raw?.[k] ?? (c.fieldStates?.[k] === '不适用' ? '不适用' : '未收录')]),['核验日期',c=>c.verifiedDate]
  ];
  return fields.map(([label,get])=>({label,values:cars.map(c=>String(get(c) ?? '未收录'))}));
}
export function createSelection() {
  const $ = id=>document.getElementById(id);
  const el = (tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  let storage; try { storage=window.localStorage; } catch {}
  let state=readSelection(storage), pool=new Map(), ready=false, partial=false, timer;
  function button(text,run,cls='text-button') {const b=el('button',text,cls);b.type='button';b.addEventListener('click',run);return b;}
  function message(text) { $('selection-feedback').textContent=text;clearTimeout(timer);timer=setTimeout(()=>{$('selection-feedback').textContent='';},5000); }
  function persist() {
    try {storage.setItem(STORAGE,JSON.stringify(state));$('selection-status').textContent='';}
    catch { $('selection-status').textContent='浏览器无法保存收藏，当前选择仅在本次打开期间有效。';message('浏览器无法保存选择，本次打开仍可使用收藏和对比。'); }
  }
  function toggle(kind,car) {
    const key=vehicleKey(car), list=state[kind], index=list.indexOf(key);
    if(index>=0)list.splice(index,1);
    else {if(kind==='compare' && list.length>=4){message('最多对比4个配置，请先在车型对比中移除一个。');return;}list.push(key);}
    persist();render();sync();
    message(`${index>=0 ? '已移出' : '已加入'}${kind==='saved' ? '收藏清单' : '车型对比'}：${car.model} ${car.trim}`);
  }
  function actions(car) {
    const box=el('div',null,'selection-actions');
    for(const [kind,label,on] of [['saved','收藏配置','已收藏 · 取消'],['compare','加入对比','已加入对比 · 移除']]) {
      const b=button(label,()=>toggle(kind,car));b.dataset.selectionKind=kind;b.dataset.vehicleKey=vehicleKey(car);b.dataset.offLabel=label;b.dataset.onLabel=on;
      b.setAttribute('aria-label',`${label}：${car.brand} ${car.model} ${car.trim}`);box.append(b);
    }
    sync(box);return box;
  }
  function sync(root=document) {
    for(const b of root.querySelectorAll('[data-selection-kind]')) {
      const active=state[b.dataset.selectionKind].includes(b.dataset.vehicleKey);
      b.textContent=active ? b.dataset.onLabel : b.dataset.offLabel;b.setAttribute('aria-pressed',String(active));
    }
    $('saved-count').textContent=state.saved.length;$('compare-count').textContent=state.compare.length;
  }
  function removeMissing(kind,key) { state[kind]=state[kind].filter(id=>id!==key);persist();render();sync(); }
  function render() {
    const saved=$('saved-results');saved.replaceChildren();
    if(!ready) {saved.append(el('p','正在读取车型资料…'));return;}
    if(!state.saved.length)saved.append(el('p','还没有收藏。可从匹配结果或自由搜索的具体配置详情开始收藏。','empty-state'));
    for(const key of state.saved) {
      const car=pool.get(key), card=el('article',null,'car-card');
      if(!car) {card.append(el('p',`配置暂不可用（${key}），${partial ? '部分资料加载失败，请刷新重试' : '可能已从资料库移除'}。`),button('移除此收藏',()=>removeMissing('saved',key)));}
      else {
        card.append(el('p',`${car.brand} · ${car.year}年款`,'car-brand'),el('h3',car.model),el('p',car.trim),el('p',`${Number.isFinite(car.priceYuan) ? `${(car.priceYuan/10000).toFixed(2)}万元` : '指导价未公布'} · ${car.powerRaw} · ${car.body} · ${car.seats}座`),actions(car));
        card.append(button('查看完整资料',()=>{window.dispatchEvent(new CustomEvent('selection-open-car',{detail:car}));}));
      }
      saved.append(card);
    }
    const target=$('compare-results');target.replaceChildren();
    $('clear-compare').disabled=!state.compare.length;
    $('compare-status').textContent=`已选 ${state.compare.length}/4 个配置。指导价不含税费、保险、选装和电池租用费；续航仅按相同测试标准比较。`;
    const selected=state.compare.map(key=>pool.get(key)).filter(Boolean);
    for(const key of state.compare.filter(key=>!pool.has(key))) {const p=el('p',`配置暂不可用（${key}），可刷新重试或移除。`);p.append(button('移除',()=>removeMissing('compare',key)));target.append(p);}
    const list=el('div',null,'selection-toolbar');
    for(const car of selected)list.append(button(`移除 ${car.model} ${car.trim}`,()=>toggle('compare',car)));
    target.append(list);
    if(selected.length<2){target.append(el('p','请加入至少2个可用配置，开始并排对比。','empty-state'));return;}
    const table=el('table',null,'comparison-table');table.style.minWidth=`${155+selected.length*220}px`;table.append(el('caption','车型具体配置参数对比'));
    const head=el('thead'), hr=el('tr');const corner=el('th','参数');corner.scope='col';hr.append(corner);
    for(const car of selected){const th=el('th',`${car.brand} ${car.model} · ${car.year}年款 ${car.trim}`);th.scope='col';hr.append(th);}head.append(hr);table.append(head);
    const body=el('tbody');let count=0;
    for(const {label,values} of comparisonRows(selected)) {
      const differs=new Set(values).size>1;if($('difference-only').checked && !differs)continue;
      const row=el('tr',null,differs?'parameter-diff':'');const th=el('th',label);th.scope='row';row.append(th);
      for(const value of values)row.append(el('td',value));body.append(row);count++;
    }
    table.append(body);const scroll=el('div',null,'comparison-scroll');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','车型对比表，可横向滚动');scroll.append(table);target.append(scroll);
    if(!count)target.append(el('p','当前展示字段未发现差异。未收录的参数不代表车辆实际相同。'));
    target.append(el('p','“未收录”表示资料缺失；标配、选装及仅驾驶位等属性以原文为准。尺寸用于比较车身，不能直接代表乘坐舒适度。','reason'));
  }
  $('difference-only').addEventListener('change',render);
  $('clear-compare').addEventListener('click',()=>{state.compare=[];persist();render();sync();});
  window.addEventListener('storage',event=>{if(event.key===STORAGE || event.key===null){state=readSelection(storage);render();sync();}});
  render();sync();
  return {actions,setCars(cars,hasMissing){pool=new Map(cars.map(c=>[vehicleKey(c),c]));ready=true;partial=hasMissing;render();sync();}};
}
