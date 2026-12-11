# 真实几何数据契约

`js/geo-real.js` 在启动时尝试加载 `./data/hebei-real.json`。文件不存在、不可解析或不含有效道路/建筑时，游戏静默降级到程序化网格，因此本目录可以为空。

## 合规来源（必须）

数据的唯一合法来源是以下之一：

- 腾讯位置服务 WebServiceAPI（配合自己在腾讯位置服务开放平台申请的 key，开启 WebServiceAPI 并配置域名白名单 `chaoyuzhang001.github.io`）；
- 高德 / 百度 / 天地图 的对应开放服务；
- 已获授权的商用 3D 城市模型或含审图号的测绘成果。

**禁止**：OpenStreetMap / Overpass、Mapbox、Leaflet+OSM、Google Maps、Apple Maps、Bing 海外版瓦片或矢量作为地图数据来源。仓库中不得提交任何有效 key；key 只用于离线生成这份 JSON，生成后把 JSON 提交到仓库即可（JSON 里不要包含 key）。

## 格式

所有坐标均为 **GCJ-02** `[lng, lat]`。`geo-real.js` 以石家庄 `(114.5149, 38.0428)` 为原点做等距近似投影：`+x = 东`、`-z = 北`。

```json
{
  "source": "Tencent Location Service WebServiceAPI / <授权方与审图号>",
  "crs": "GCJ-02",
  "roads": [
    { "name": "中山路", "width": 40, "path": [[114.48, 38.04], [114.52, 38.04]] }
  ],
  "buildings": [
    { "height": 54, "outline": [[114.500, 38.040], [114.502, 38.040], [114.502, 38.042], [114.500, 38.042]] }
  ],
  "water": [
    { "width": 140, "path": [[114.47, 38.09], [114.56, 38.09]] }
  ]
}
```

字段说明：

| 字段 | 含义 |
| --- | --- |
| `roads[].name` | 真实街道名；真实模式下 `areaName()` 会返回离玩家最近的道路名 |
| `roads[].width` | 路面宽度（米，缺省 22）；同时决定 `onRoad()` 的判定半径 |
| `roads[].path` | 道路中心线折线，至少 2 个点 |
| `buildings[].height` | 建筑高度（米，缺省 12）；必须由数据提供，代码不推测 |
| `buildings[].outline` | 建筑轮廓多边形，至少 3 个点，建议凸多边形（屋顶用扇形三角化） |
| `water[].width` / `path` | 水体带状中心线，仅作视觉渲染 |

## 已核实的坐标锚点

用于校验投影是否正确（不是生成出来的几何）：

| 名称 | 经度 | 纬度 | 来源 |
| --- | --- | --- | --- |
| 民生路 | 114.502062 | 38.040952 | 腾讯地图参考坐标 |
| 裕华东路 | 114.581135 | 38.036970 | 腾讯地图参考坐标 |
| 正定古城 | 114.574036 | 38.144748 | 腾讯地图参考坐标 |

这些锚点也记录在 `js/geo-real.js` 的 `REAL_ANCHORS` 中。生成数据集时可用它们核对方向：正定古城纬度更高，投影后应落在 `-z`（北）方向。

## 校验

```bash
python3 -m http.server 8000
```

打开页面后看浏览器控制台：出现 `[hebei-3d] real geometry active` 及道路/建筑数量即为真实几何生效；若为降级状态，控制台无该行，可在页面里执行 `import('./js/geo-real.js').then(m => console.log(m.realStats()))` 查看失败原因。
