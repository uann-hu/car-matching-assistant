"""从保留来源的补充车型快照导出网页数据，不依赖原有工作簿。"""
from pathlib import Path
from decimal import Decimal
import datetime, hashlib, json, re
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'数据源-data-source/补充车型/autohome-snapshot.json'
MAPPING={'厂商':'厂商','上市时间':'上市时间','车身结构原文':'车身结构原文','电池能量（kWh）':'电池能量(kWh)','电池类型':'电池类型','快充功能':'快充功能','快充功率（kW）':'快充功率(kW)','百公里耗电量（kWh/100km）':'百公里耗电量(kWh/100km)','车长（mm）':'长度(mm)','车宽（mm）':'宽度(mm)','车高（mm）':'高度(mm)','轴距（mm）':'轴距(mm)','后备厢容积原文（L）':'后备厢容积(L)','最大功率（kW）':'最大功率(kW)','系统综合功率（kW）':'系统综合功率(kW)','电动机总功率（kW）':'电动机总功率(kW)','最大扭矩（N·m）':'最大扭矩(N·m)','官方0-100km/h加速（s）':'官方0-100km/h加速(s)','最高车速（km/h）':'最高车速(km/h)','整备质量（kg）':'整备质量(kg)','驱动方式':'驱动方式','变速箱':'简称','前悬架类型':'前悬架类型','后悬架类型':'后悬架类型','前制动器类型':'前制动器类型','后制动器类型':'后制动器类型','前轮胎规格':'前轮胎规格','后轮胎规格':'后轮胎规格','WLTC综合油耗（L/100km）':'WLTC综合油耗(L/100km)','WLTC最低荷电油耗（L/100km）':'最低荷电状态油耗(L/100km)WLTC'}
def export():
    snapshot=json.loads(SOURCE.read_text());cars=[]
    for series in snapshot['series']:
        for config in series['configs']:
            params=config['parameters']
            def value(name):
                values=[v['value'] for v in params.get(name,[]) if v['optionType']==1 and v['value'] not in ('','-')]
                return ' / '.join(dict.fromkeys(values)) or None
            def num(name):
                v=value(name)
                return float(v) if v and re.fullmatch(r'\d+(?:\.\d+)?',v) else None
            name=value('车型名称');model=series['model'];trim=name[len(model):].strip();year=re.search(r'\d{4}',trim).group()
            price=value('厂商指导价(元)');price=int(Decimal(price.removesuffix('万'))*10000) if price and price.endswith('万') else None
            status={10:'未上市',20:'在产在售',30:'停售'}[config['specState']]
            body=value('车身结构');body='轿车' if body in ('三厢车','掀背车') else body
            seats=int(num('座位数(个)'));doors=int(num('车门数(个)'))
            power=value('能源类型');sid=str(config['specId']);url=f'https://car.autohome.com.cn/config/spec/{sid}.html'
            catalog='supplemental'
            if status=='在产在售' and price and 50000<=price<=250000 and seats==5 and body in ('轿车','SUV'):catalog='family'
            if status=='在产在售' and price and price>=350000 and ('高性能' in trim or '四驱GT' in trim):catalog='performance'
            ranges={s:num(f'{s}纯电续航里程(km)') for s in ['CLTC','WLTC','NEDC']}
            raw={k:value(v) for k,v in MAPPING.items()}
            raw.update({'品牌':'小米汽车' if '小米' in model else '特斯拉','车型':model,'配置版本':trim,'年款':year,'厂商指导价（万元）':str(Decimal(price)/10000) if price else None,'配置唯一键':f'autohome_{sid}','来源配置ID':sid,'来源平台':'汽车之家','车系ID':series['seriesId'],'数据来源':url,'参数数据来源':series['sourceUrl'],'核验日期':series['verifiedDate'],'在售状态':status,'动力类型':power,'车身类型':body,'座位数':str(seats),'车门数':str(doors)})
            for s,v in ranges.items():raw[f'{s}纯电续航（km）']=str(v) if v else None
            charge=num('电池快充时间(分钟)')
            if charge is None and num('电池快充时间(小时)') is not None:charge=round(num('电池快充时间(小时)')*60,2)
            raw['快充时间（分钟）']=str(charge) if charge is not None else None
            interval=value('电池快充电量范围(%)');parts=re.fullmatch(r'(\d+)-(\d+)',interval or '')
            raw['快充起始电量（%）']=parts[1] if parts else None;raw['快充结束电量（%）']=parts[2] if parts else None
            raw['快充条件原文']=f'来源标注电量区间{interval}%。温度及设备条件未收录。' if interval else '来源未标注充电电量区间、温度及设备条件。'
            optional=[v['value'] for v in params.get('座位数(个)',[]) if v['optionType']==2]
            raw['座位选装说明']='可选'+ '、'.join(optional)+'座；选装费用待确认。' if optional else None
            options=config.get('options',{})
            for target,source in {'主动刹车AEB':'主动刹车/主动安全系统','巡航系统':'巡航系统','泊车影像':'驾驶辅助影像','可变悬架功能':'可变悬架功能','限滑差速器或差速锁':'限滑差速器/差速锁'}.items():
                raw[target]=options.get(source)
            for target,source,feature in [('前排座椅加热','前排座椅功能','加热'),('前排座椅通风','前排座椅功能','通风'),('后排座椅加热','第二排座椅功能','加热'),('后排座椅通风','第二排座椅功能','通风')]:
                text=options.get(source) or ''
                raw[target]=' / '.join(x for x in text.split(' / ') if feature in x) or None
            raw['座椅功能原文']='；'.join(f'{k}：{options[k]}' for k in ['前排座椅功能','第二排座椅功能','第三排座椅功能'] if options.get(k)) or None
            raw['配置核验说明']='汽车之家当前配置表；最大功率与电动机总功率分别按来源口径保留。'
            if status=='停售':raw['配置核验说明']+='品牌目录标注停售；指导价仅为历史参考，不参与在售筛选。'
            if price is None:raw['配置核验说明']+='未取得国内厂商指导价，仅供参数查询，不参与预算筛选；续航测试标准按来源标注保留，尚未跨平台核验。'
            cars.append({'id':f'autohome_{sid}','seriesId':series['seriesId'],'brand':raw['品牌'],'model':model,'trim':trim,'searchAliases':'Cybertruck 赛博皮卡' if series['seriesId']=='5535' else '', 'year':year,'priceYuan':price,'power':{'纯电动':'bev','增程式':'reev'}[power],'powerRaw':power,'body':body,'seats':seats,'doors':doors,'saleStatus':status,'catalog':catalog,'range':ranges,'acceleration':num('官方0-100km/h加速(s)'),'maxPower':num('最大功率(kW)'),'maxTorque':num('最大扭矩(N·m)'),'performanceSeries':'高性能版' if catalog=='performance' else None,'batteryRental':False,'batteryRentalFee':None,'verifiedDate':series['verifiedDate'],'sourceUrl':url,'raw':raw})
    assert len({c['id'] for c in cars})==len(cars)
    meta={'version':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'configCount':len(cars),'seriesCount':len(snapshot['series']),'brandCount':2,'dateFrom':snapshot['verifiedDate'],'dateTo':snapshot['verifiedDate'],'importErrors':[]}
    dest=ROOT/'网站-site/车型数据-data/supplemental-cars.json';dest.write_text(json.dumps({'meta':meta,'cars':cars},ensure_ascii=False,indent=2)+'\n');print(json.dumps(meta,ensure_ascii=False))
if __name__=='__main__':export()
