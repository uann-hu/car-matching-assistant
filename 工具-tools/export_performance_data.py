"""将性能车工作簿及字段核验状态导出为网页数据。"""
import argparse
import datetime
import hashlib
import json
import math
import re
from decimal import Decimal
from pathlib import Path

from export_data import POWER, ROOT, read_rows

DEFAULT_SOURCE = ROOT.parent / '数据源-data-source/性能车资料.xlsx'


def numeric(value):
    if value is None:
        return None
    result = float(value)
    if not math.isfinite(result):
        raise ValueError('数据包含非有限数值')
    return result


def export(source):
    states = {}
    for row in read_rows(source, '字段核验记录'):
        if row.get('配置唯一键') and row.get('字段名'):
            states.setdefault(row['配置唯一键'], {})[row['字段名']] = row['核验结论']
    cars = []
    ids = set()
    for row in read_rows(source, '性能车配置'):
        identity = row.get('配置唯一键')
        if not any(row.values()):
            continue
        required = ['配置唯一键', '车系ID', '品牌', '车型', '配置版本', '厂商指导价（万元）', '动力类型', '车身类型', '座位数', '在售状态', '数据来源', '核验日期', '性能系列']
        if any(not row.get(key) for key in required):
            raise ValueError(f'性能配置缺少核心字段 {identity}')
        if identity in ids:
            raise ValueError(f'配置唯一键重复 {identity}')
        ids.add(identity)
        price = Decimal(row['厂商指导价（万元）']) * 10000
        seats = numeric(row['座位数'])
        doors = numeric(row['车门数'])
        if price < 350000 or price != price.to_integral_value():
            raise ValueError(f'性能车价格超出收录口径 {identity}')
        if row['动力类型'] not in POWER or row['车身类型'] not in ['轿车', 'SUV', '跑车'] or row['在售状态'] not in ['在产在售', '停产在售']:
            raise ValueError(f'性能车型枚举异常 {identity}')
        if not seats or not seats.is_integer() or not doors or not doors.is_integer():
            raise ValueError(f'性能车型座位或车门异常 {identity}')
        cars.append({
            'id': identity,
            'seriesId': row['车系ID'],
            'brand': row['品牌'],
            'model': row['车型'],
            'trim': row['配置版本'],
            'year': row['年款'],
            'priceYuan': int(price),
            'power': POWER[row['动力类型']],
            'powerRaw': row['动力类型'],
            'body': row['车身类型'],
            'seats': int(seats),
            'doors': int(doors),
            'saleStatus': row['在售状态'],
            'catalog': 'performance',
            'performanceSeries': row['性能系列'],
            'acceleration': numeric(row['官方0-100km/h加速（s）']),
            'maxPower': numeric(row['最大功率（kW）']),
            'maxTorque': numeric(row['最大扭矩（N·m）']),
            'range': {standard: numeric(row.get(f'{standard}纯电续航（km）')) for standard in ['CLTC', 'WLTC', 'NEDC', 'WLTP']},
            'batteryRental': bool(re.search(r'电池租用|车电分离|BaaS', row['配置版本'], re.I)),
            'batteryRentalFee': None,
            'verifiedDate': row['核验日期'][:10],
            'sourceUrl': row['数据来源'],
            'fieldStates': states.get(identity, {}),
            'raw': row,
        })
    if not cars:
        raise ValueError('性能车工作簿中没有可导出配置')
    dates = sorted(car['verifiedDate'] for car in cars)
    metadata = {
        'version': hashlib.sha256(source.read_bytes()).hexdigest(),
        'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'configCount': len(cars),
        'seriesCount': len({car['seriesId'] for car in cars}),
        'brandCount': len({car['brand'] for car in cars}),
        'dateFrom': dates[0],
        'dateTo': dates[-1],
        'importErrors': [],
    }
    destination = ROOT / '车型数据-data/performance-cars.json'
    temporary = destination.with_suffix('.tmp')
    temporary.write_text(json.dumps({'meta': metadata, 'cars': cars}, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(destination)
    print(json.dumps(metadata, ensure_ascii=False))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', type=Path, default=DEFAULT_SOURCE)
    export(parser.parse_args().source)
