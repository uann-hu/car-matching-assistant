// 补充快照按配置 ID 覆盖旧资料；原来的两个筛选入口保留各自范围。
export function mergeCatalogs(payloads) {
  const byId = new Map();
  for (const [index,payload] of payloads.entries()) {
    if (!payload) continue;
    for (const car of payload.cars) byId.set(car.id,{...car,catalog:index < 2 ? ['family','performance'][index] : car.catalog});
  }
  return [...byId.values()];
}
export function catalogLabel(car) {
  return {family:'普通家用车',performance:'性能车',supplemental:'补充车型资料'}[car.catalog] || '车型资料';
}
export function validateCatalog(payload) {
  if (!payload?.meta || !Array.isArray(payload.cars) || !payload.cars.length || payload.cars.some(car=>!car.id || !car.seriesId || !car.raw || (car.priceYuan !== null && (!Number.isInteger(car.priceYuan) || car.priceYuan<=0)) || !['family','performance','supplemental',undefined].includes(car.catalog))) throw new Error('车型数据格式无效');
  if (new Set(payload.cars.map(car=>car.id)).size !== payload.cars.length) throw new Error('车型配置重复');
  return payload;
}
