const fs=require('fs'),vm=require('vm');
let s=fs.readFileSync(process.argv[2],'utf8'), rules=[];
let document={head:{appendChild(){}},createElement(){return {sheet:{insertRule(r){rules.push(r)}}}},querySelectorAll(){return []},defaultView:{}};
let context={document,navigator:{userAgent:'Mozilla/5.0'},location:{href:'https://car.autohome.com.cn/config/series/7793.html'},decodeURIComponent};context.window=context;
for (let m of s.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) if(m[1].includes('$GetClassName$')) { try{vm.runInNewContext(m[1],context,{timeout:3000})}catch(e){console.error(e.message)} }
let dict={}; for(let r of rules){let m=r.match(/\.([\w]+)::before\s*\{\s*content:\s*"(.*?)"/); if(m)dict[m[1]]=m[2]}
console.log(JSON.stringify(dict));
