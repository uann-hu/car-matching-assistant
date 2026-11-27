"""从正式工作簿生成网页数据。仅使用 Python 标准库。"""
from pathlib import Path
import datetime
import hashlib
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from decimal import Decimal

ROOT = Path(__file__).resolve().parents[1] / '网站-site'
SOURCE = ROOT.parent / '数据源-data-source' / '购车资料.xlsx'
NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
POWER = {'汽油': 'gasoline', '柴油': 'gasoline', '汽油+48V轻混系统': 'gasoline', '油电混合': 'hev', '纯电动': 'bev', '插电式混合动力': 'phev', '增程式': 'reev', '甲醇混动': 'other'}

def read_rows(source=SOURCE, sheet_name='已核验配置'):
    with zipfile.ZipFile(source) as archive:
        shared = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            shared = [''.join(node.itertext()) for node in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('s:si', NS)]
        workbook = ET.fromstring(archive.read('xl/workbook.xml'))
        sheet = next(s for s in workbook.findall('s:sheets/s:sheet', NS) if s.get('name') == sheet_name)
        rid = sheet.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
        relations = ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))
        target = next(r.get('Target') for r in relations if r.get('Id') == rid)
        target = target.lstrip('/') if target.startswith('/') else 'xl/' + target
        rows = ET.fromstring(archive.read(target)).findall('s:sheetData/s:row', NS)
        result = []
        for row in rows:
            values = {}
            for cell in row:
                col = re.sub(r'\d', '', cell.get('r'))
                value = cell.findtext('s:v', default='', namespaces=NS)
                if cell.get('t') == 's':
                    value = shared[int(value)]
                elif cell.get('t') == 'inlineStr':
                    value = ''.join(cell.find('s:is', NS).itertext())
                values[col] = value or None
            result.append(values)
        headers = result[0]
        return [{headers[col]: values.get(col) for col in headers} for values in result[1:]]

def export():
    cars, errors, ids = [], [], set()
    required = ['配置唯一键', '车系ID', '品牌', '车型', '配置版本', '厂商指导价（万元）', '动力类型', '车身类型', '座位数', '在售状态', '数据来源', '核验日期']
    for rownum, row in enumerate(read_rows(), 2):
        if not any(row.values()):
            continue
        if any(row.get(key) is None for key in required):
            errors.append({'row': rownum, 'error': '缺少核心字段'})
            continue
        identity = row['配置唯一键']
        if identity in ids:
            raise ValueError(f'配置唯一键重复 {identity}，停止导出')
        ids.add(identity)
        price = Decimal(row['厂商指导价（万元）']) * 10000
        power = POWER.get(row['动力类型'])
        if price != price.to_integral_value() or Decimal(row['厂商指导价（万元）']).as_tuple().exponent < -2:
            raise ValueError(f'价格精度超出现行规则 {identity}')
        if not power or not 50000 <= price <= 250000 or row['座位数'] != '5' or row['车身类型'] not in ['轿车', 'SUV'] or row['在售状态'] not in ['在产在售', '停产在售']:
            errors.append({'row': rownum, 'error': '范围或枚举异常'})
            continue
        if not re.match(r'^https?://[^\s/]+', row['数据来源']):
            errors.append({'row': rownum, 'error': '来源地址异常'})
            continue
        ranges = {}
        for standard in ['CLTC', 'WLTC', 'NEDC']:
            value = row.get(f'{standard}纯电续航（km）')
            ranges[standard] = float(value) if value and float(value) > 0 else None
        rental = bool(re.search(r'电池租用|车电分离|BaaS', row['配置版本'], re.I))
        cars.append({'id': identity, 'seriesId': row['车系ID'], 'brand': row['品牌'], 'model': row['车型'], 'trim': row['配置版本'], 'year': row['年款'], 'priceYuan': int(price), 'power': power, 'powerRaw': row['动力类型'], 'body': row['车身类型'], 'seats': 5, 'saleStatus': row['在售状态'], 'range': ranges, 'batteryRental': rental, 'batteryRentalBasis': '配置名称' if rental else None, 'batteryRentalFee': None, 'verifiedDate': row['核验日期'][:10], 'sourceUrl': row['数据来源'], 'raw': row})
    dates = sorted(c['verifiedDate'] for c in cars)
    metadata = {'version': hashlib.sha256(SOURCE.read_bytes()).hexdigest(), 'generatedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'configCount': len(cars), 'seriesCount': len({c['seriesId'] for c in cars}), 'brandCount': len({c['brand'] for c in cars}), 'dateFrom': dates[0], 'dateTo': dates[-1], 'rangeCoverage': {s: sum(c['range'][s] is not None for c in cars) for s in ['CLTC', 'WLTC', 'NEDC']}, 'importErrors': errors}
    (ROOT / '车型数据-data/cars.json').write_text(json.dumps({'meta': metadata, 'cars': cars}, ensure_ascii=False, indent=2), encoding='utf-8')
    (ROOT / '车型数据-data/import-report.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(metadata, ensure_ascii=False))

if __name__ == '__main__':
    export()
