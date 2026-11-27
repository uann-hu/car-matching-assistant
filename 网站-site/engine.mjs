export const powerNames = {any:'不限动力',gasoline:'燃油',hev:'油电混合',bev:'纯电',phev:'插混',reev:'增程',other:'其他动力'};
export const useNames = {commute:'通勤',family:'家庭出行',long_distance:'长途'};
const standards = ['CLTC','WLTC','NEDC'];
export function validate(input, brands, catalog = 'family') {
  const errors = {};
  const known = ['budget','power','body','brand','minRange','rangeStandard','charging','uses','sort'];
  if (catalog === 'performance') known.push('seats','doors','maxAccel');
  if (Object.keys(input).some(key => !known.includes(key))) errors.budget = '存在未知输入字段';
  const budget = typeof input.budget === 'string' ? input.budget.trim() : input.budget;
  const minimumBudget = catalog === 'performance' ? 35 : 5;
  const maximumBudget = catalog === 'performance' ? Number.MAX_SAFE_INTEGER / 10000 : 25;
  if (!['string','number'].includes(typeof budget) || !/^\d+(\.\d{1,2})?$/.test(String(budget)) || !Number.isFinite(Number(budget)) || Number(budget)<minimumBudget || Number(budget)>maximumBudget) errors.budget = catalog === 'performance' ? '请输入35万元及以上的有效预算，最多两位小数' : '请输入5—25万元的数字，最多两位小数';
  const value = {budget:Number(budget),power:'any',body:'any',brand:null,minRange:null,rangeStandard:null,charging:'unknown',uses:[],sort:'price_asc',...input};
  value.budget = Number(budget);
  value.brand = value.brand || null;
  value.rangeStandard = value.rangeStandard || null;
  if (typeof value.minRange === 'string') value.minRange = value.minRange.trim();
  value.minRange = value.minRange === '' || value.minRange == null ? null : value.minRange;
  if (!Object.hasOwn(powerNames,value.power)) errors.power = '动力选项无效';
  const bodies = catalog === 'performance' ? ['any','轿车','SUV','跑车'] : ['any','轿车','SUV'];
  if (!bodies.includes(value.body)) errors.body = '车身选项无效';
  if (value.brand !== null && !brands.includes(value.brand)) errors.brand = '品牌选项无效';
  if (value.rangeStandard !== null && !standards.includes(value.rangeStandard)) errors.rangeStandard = '续航测试标准无效';
  if (value.minRange !== null && (!['number','string'].includes(typeof value.minRange) || !/^\d+$/.test(String(value.minRange).trim()) || !Number.isSafeInteger(Number(value.minRange)) || Number(value.minRange)<=0)) errors.minRange = '最低续航须为正整数';
  if (value.minRange !== null && !value.rangeStandard) errors.rangeStandard = '请选择续航测试标准';
  const sorts = catalog === 'performance' ? ['price_asc','range_desc','acceleration_asc'] : ['price_asc','range_desc'];
  if (!sorts.includes(value.sort)) errors.sort = '排序选项无效';
  if (value.sort === 'range_desc' && !value.rangeStandard) errors.rangeStandard = '按续航排序须选择测试标准';
  if ((value.minRange !== null || value.sort === 'range_desc') && ['gasoline','hev','other'].includes(value.power)) errors.power = '当前动力与纯电续航筛选或排序冲突，请修改条件';
  if (!['yes','no','unknown'].includes(value.charging)) errors.charging = '充电条件无效';
  if (!Array.isArray(value.uses) || value.uses.some(use=>!Object.hasOwn(useNames,use))) errors.uses = '用途选项无效';
  if (catalog === 'performance') {
    value.seats = String(value.seats ?? 'any');
    value.doors = String(value.doors ?? 'any');
    value.maxAccel = typeof value.maxAccel === 'string' ? value.maxAccel.trim() : value.maxAccel;
    if (!['any','2','4','5','6','7'].includes(value.seats)) errors.seats = '座位数选项无效';
    if (!['any','2','3','4','5'].includes(value.doors)) errors.doors = '车门数选项无效';
    if (value.maxAccel === '' || value.maxAccel == null) value.maxAccel = null;
    else if (!['number','string'].includes(typeof value.maxAccel) || !/^\d+(\.\d{1,2})?$/.test(String(value.maxAccel)) || !Number.isFinite(Number(value.maxAccel)) || Number(value.maxAccel)<=0) errors.maxAccel = '加速上限须为正数，最多两位小数';
    else value.maxAccel = Number(value.maxAccel);
  }
  if (Object.keys(errors).length) return {errors};
  value.minRange = value.minRange === null ? null : Number(value.minRange);
  value.uses = [...new Set(value.uses)];
  return {value,errors};
}
const compareText = (a,b) => a < b ? -1 : a > b ? 1 : 0;
export function matchCars(cars, input, catalog = 'family') {
  const budgetYuan = Math.round(input.budget*10000);
  const base = cars.filter(car=>{
    const inScope = catalog === 'performance'
      ? car.catalog === 'performance' && car.priceYuan>=350000 && car.seats>0
      : car.seats===5 && car.priceYuan>=50000 && car.priceYuan<=250000 && ['轿车','SUV'].includes(car.body);
    return inScope && ['在产在售','停产在售'].includes(car.saleStatus) && car.priceYuan<=budgetYuan && (input.power==='any' || car.power===input.power) && (input.body==='any' || car.body===input.body) && (!input.brand || car.brand===input.brand)
      && (catalog!=='performance' || ((input.seats==='any' || car.seats===Number(input.seats)) && (input.doors==='any' || car.doors===Number(input.doors))));
  });
  const coverage = {base:base.length,known:0,missing:0,inapplicable:0};
  const rangeActive = input.minRange!==null || input.sort==='range_desc';
  let matching = base;
  if (rangeActive) {
    matching = base.filter(car=>{
      if (!['bev','phev','reev'].includes(car.power)) { coverage.inapplicable++; return false; }
      const range = car.range[input.rangeStandard];
      if (!Number.isFinite(range) || range<=0) { coverage.missing++; return false; }
      coverage.known++;
      return input.minRange===null || range>=input.minRange;
    });
  }
  const accelerationActive = catalog === 'performance' && (input.maxAccel!==null || input.sort==='acceleration_asc');
  const accelerationCoverage = {base:matching.length,known:0,missing:0};
  if (accelerationActive) {
    matching = matching.filter(car=>{
      if (!Number.isFinite(car.acceleration) || car.acceleration<=0) { accelerationCoverage.missing++; return false; }
      accelerationCoverage.known++;
      return input.maxAccel===null || car.acceleration<=input.maxAccel;
    });
  }
  matching.sort((a,b)=>{
    if (input.sort==='range_desc') {
      const difference = b.range[input.rangeStandard]-a.range[input.rangeStandard];
      if (difference) return difference;
    }
    if (input.sort==='acceleration_asc' && a.acceleration!==b.acceleration) return a.acceleration-b.acceleration;
    return a.priceYuan-b.priceYuan || compareText(a.brand,b.brand) || compareText(a.model,b.model) || compareText(a.id,b.id);
  });
  const groups = new Map();
  for (const car of matching) {
    if (!groups.has(car.seriesId)) groups.set(car.seriesId,[]);
    groups.get(car.seriesId).push(car);
  }
  return {matching,groups:[...groups.values()],coverage,rangeActive,accelerationActive,accelerationCoverage};
}
export const money = yuan => Number.isFinite(yuan) ? (yuan/10000).toFixed(2).replace(/\.?0+$/,'') : '未公布';
export function reasons(car,input) {
  const text = [`该配置指导价${money(car.priceYuan)}万元，在${input.budget}万元预算内，差额${money(Math.round(input.budget*10000)-car.priceYuan)}万元。`];
  if (input.power!=='any') text.push(`动力为${car.powerRaw}，符合你的${powerNames[input.power]}选择。`);
  if (input.body!=='any') text.push(`车身为${car.body}，符合你的车身偏好。`);
  if (input.brand) text.push(`品牌为${car.brand}，符合你的品牌选择。`);
  if (input.minRange!==null) text.push(`${input.rangeStandard}纯电续航${car.range[input.rangeStandard]}km，达到最低${input.minRange}km要求。`);
  if (input.maxAccel != null) text.push(`来源官方0—100km/h加速${car.acceleration}秒，符合${input.maxAccel}秒以内的要求，测试条件见配置详情。`);
  return text;
}
export function usageNotes(car,input) {
  const notes = [];
  if (['bev','phev','reev'].includes(car.power)) {
    notes.push({yes:'你已选择有固定充电条件，请进一步确认停车位供电及安装条件。',no:'你已选择无固定充电条件，请核实常用地点公共充电的可达性及费用。',unknown:'购车前建议确认固定或公共补能条件。'}[input.charging]);
  }
  const rangeStandard = input.rangeStandard || standards.find(s=>car.range[s]);
  if (input.uses.includes('commute') && rangeStandard && car.range[rangeStandard]) notes.push(`通勤参考：${rangeStandard}纯电续航${car.range[rangeStandard]}km，实际续航受路况、温度及驾驶方式影响。`);
  if (input.uses.includes('family')) notes.push(`家庭出行参考：标准${car.seats}座，车长${car.raw['车长（mm）'] || '未收录'}mm，轴距${car.raw['轴距（mm）'] || '未收录'}mm。乘坐空间及儿童座椅适用性请实车确认。`);
  if (input.uses.includes('long_distance')) notes.push(car.power==='bev' ? '长途出行请结合续航、快充数据核实沿途补能，高速实际续航尚未收录。' : '长途参考油耗请查看参数详情，并留意综合油耗与最低荷电油耗口径。');
  return notes;
}

function normalizeSearch(value) {
  return value.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[^\p{L}\p{N}]/gu,'');
}

export function searchCars(cars, keyword = '', brand = '') {
  const tokens = keyword.trim().split(/\s+/u).map(normalizeSearch).filter(Boolean);
  const matching = cars.filter(car => {
    if (brand && car.brand !== brand) return false;
    const text = normalizeSearch(`${car.brand} ${car.model} ${car.trim} ${car.performanceSeries || ''} ${car.searchAliases || ''}`);
    return tokens.every(token => text.includes(token));
  });
  matching.sort((a,b) => compareText(a.brand,b.brand) || compareText(a.model,b.model) || (a.priceYuan ?? Infinity)-(b.priceYuan ?? Infinity) || compareText(a.id,b.id));
  const groups = new Map();
  for (const car of matching) {
    if (!groups.has(car.seriesId)) groups.set(car.seriesId,[]);
    groups.get(car.seriesId).push(car);
  }
  return {matching,groups:[...groups.values()]};
}
