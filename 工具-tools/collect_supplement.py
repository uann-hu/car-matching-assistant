"""收集汽车之家当前配置表；默认读取缓存，--fetch 才联网。需要 Node.js 渲染页面文字替换规则。"""
from pathlib import Path
import argparse, datetime, hashlib, html, json, re, subprocess, urllib.request
ROOT = Path(__file__).resolve().parents[1]
SERIES = {'5346':'Model 3','5769':'Model Y','8251':'Model Y L','2357':'Model S','2664':'Model X','5535':'赛博越野旅行车','7793':'小米YU7','8731':'小米澎程N70','8326':'小米澎程N90'}
def collect(cache, fetch=False):
    cache.mkdir(parents=True,exist_ok=True)
    result=[]
    checked=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).date().isoformat()
    for sid,model in SERIES.items():
        url=f'https://car.autohome.com.cn/config/series/{sid}.html'
        path=cache/f'{sid}.html'
        if fetch:
            request=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
            path.write_bytes(urllib.request.urlopen(request,timeout=30).read())
        source=path.read_text('utf-8-sig')
        dictionary=json.loads(subprocess.check_output(['node',str(ROOT/'工具-tools/decode_autohome.cjs'),str(path)],text=True))
        def clean(text):
            text=re.sub(r'<span class=[\'\"](hs_kw\w+)[\'\"]></span>',lambda m:dictionary[m[1]],str(text))
            if 'hs_kw' in text: raise ValueError('未完整渲染的文字')
            return html.unescape(re.sub('<[^>]+>','',text)).strip()
        config=json.JSONDecoder().raw_decode(source.split('var config = ',1)[1])[0]['result']
        records={s['specid']:{'specId':s['specid'],'specState':s['specstate'],'parameters':{}} for s in config['speclist']}
        for group in config['paramtypeitems']:
            for row in group['paramitems']:
                name=clean(row['name'])
                # 车身结构在基本参数和车身组各出现一次，保留两种口径。
                key='车身结构原文' if name=='车身结构' and group['name']=='基本参数' else name
                for item in row['valueitems']:
                    values=[]
                    if item['value']: values.append({'value':clean(item['value']),'optionType':1,'price':0})
                    for sub in item.get('sublist',[]):
                        values.append({'value':clean(sub['subvalue']),'optionType':sub['optiontype'],'price':sub.get('price'),'name':clean(sub.get('subname',''))})
                    records[item['specid']]['parameters'][key]=values
        options=json.JSONDecoder().raw_decode(source.split('var option = ',1)[1])[0]['result']
        for group in options['configtypeitems']:
            for row in group['configitems']:
                for item in row['valueitems']:
                    parts=[]
                    if item['value']: parts.append(clean(item['value']))
                    for sub in item.get('sublist',[]):
                        label={1:'标配',2:'选装',3:'无'}.get(sub['subvalue'],'来源未明')
                        price=f"，{sub['price']}元" if sub.get('price') else ''
                        parts.append(f"{clean(sub['subname'])}（{label}{price}）")
                    records[item['specid']].setdefault('options',{})[clean(row['name'])]=' / '.join(parts) or None
        result.append({'seriesId':sid,'model':model,'sourceUrl':url,'verifiedDate':checked,'pageSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'configs':list(records.values())})
    out=ROOT/'数据源-data-source/补充车型/autohome-snapshot.json'
    out.write_text(json.dumps({'verifiedDate':checked,'platform':'汽车之家','series':result},ensure_ascii=False,indent=2)+'\n')
    print(f'保存 {sum(len(s["configs"]) for s in result)} 个配置到 {out}')
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--cache',type=Path,required=True);parser.add_argument('--fetch',action='store_true');args=parser.parse_args();collect(args.cache,args.fetch)
