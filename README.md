# 购车需求匹配助手

《人工智能基础与应用》课程项目。基于车型资料，在浏览器中完成家用车筛选、性能车筛选、自由搜索、收藏与具体配置对比。

## 作品链接

- 在线网站：[GitHub Pages](https://uann-hu.github.io/car-matching-assistant/)
- 源代码：[uann-hu/car-matching-assistant](https://github.com/uann-hu/car-matching-assistant)
- 制作过程、技术实现与运行说明：[制作说明.md](制作说明.md)

## 主要功能

- 家用车：5—25万元，按动力、车身、品牌、纯电续航条件筛选。
- 性能车：35万元起，按座位、车门、动力和官方加速等条件筛选。
- 自由搜索：搜索品牌、车系或配置，查看具体参数、来源与核验日期。
- 收藏清单：保存具体配置，下次在同一浏览器继续查看。
- 车型对比：2—4个具体配置并排比较，支持只看差异。

当前联合资料库共951个配置：787个家用车配置、147个性能车配置及17个补充资料配置。新增特斯拉、小米YU7、澎程N70/N90资料，包含部分25—35万元及六/七座车型；该价格区间尚非全市场覆盖。停售及未上市配置仅供查询。详细来源及覆盖边界见[补充记录](文档-docs/01-数据收集-data/2026-11-27_特斯拉与小米补充说明.md)。

## 项目结构

```text
网站-site/                   网站页面、代码、图片与JSON车型数据
工具-tools/                  Excel转JSON工具
数据源-data-source/           原始车型工作簿
.github/workflows/pages.yml   GitHub Pages自动部署
制作说明.md                   制作过程与运行说明
启动网站.command              Mac本地启动入口
```

## 本地运行

需要Python 3，无需安装前端依赖。Mac可双击“启动网站.command”，保持窗口开启，在自动打开的本地网址使用。

也可在项目根目录执行（Mac、Windows均可）：

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory 网站-site
```

浏览器访问 http://127.0.0.1:8765/ 。Windows若使用`python`命令，请将`python3`改为`python`。按Control+C停止服务。不要直接双击index.html，浏览器会限制JavaScript模块和JSON数据读取。

## 更新数据

修改数据源-data-source中的工作簿后，在项目根目录执行：

```sh
python3 工具-tools/export_data.py
python3 工具-tools/export_performance_data.py
```

补充车型从独立快照重新导出：

```sh
python3 工具-tools/export_supplement_data.py
node 工具-tools/verify_catalog.mjs
```

检查导出报告后提交更新。三个数据导出工具仅使用Python标准库。重新联网采集补充车型另需Node.js，操作见上述补充记录。

## 自动发布

仓库Settings → Pages → Source设为GitHub Actions。main分支更新后，工作流自动发布网站-site目录；也可以在Actions中手动运行Deploy GitHub Pages。源工作簿和制作说明保留在仓库，不进入发布的网站。

## 验证与使用边界

已在电脑1440×900和手机390×900窗口检查主要筛选、展开、搜索、收藏、对比、重置与导航流程。收藏保存在当前网站、当前浏览器，不跨设备同步；清除浏览器数据会移除收藏。

推荐采用确定性规则与模板化说明，当前未接入大语言模型。指导价不包含税费、保险、选装和电池租用费；不同续航测试标准分别展示。缺失数据不代表未配备，实际价格、库存及性能请向官方或经销商确认。

项目使用AI辅助整理规则、生成及修改代码、编写说明与检查交互。官方品牌图片及车型数据的来源与署名保留在网页中，相关权利归各自权利人。hero.png为AI生成概念场景。
