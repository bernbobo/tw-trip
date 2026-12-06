# 台湾行程地图

两人的台湾行程，2026 年 12 月 16–21 日。静态页面，不用构建。用浏览器打开仓库根目录的 `index.html` 即可（Leaflet 和地图瓦片从 CDN 加载，需要联网）。底图是 OpenStreetMap：CARTO Positron / Voyager 现在会返回 “API key required” 水印，所以没有用那一层。

種草清單來自表裡的「食物種草」和「購物種草」。單一門市在地圖的種草層，連鎖茶飲和日用品只在清單裡。

页面带 `noindex`，这是私人行程，不希望被搜索引擎收录。

## 开启 GitHub Pages

站点就在仓库根目录（`index.html` 和 `assets/`）。

1. 把 `main` 推到 GitHub。
2. 打开仓库的 **Settings → Pages**。
3. 在 **Build and deployment** 里，把 **Source** 设为 **Deploy from a branch**。
4. **Branch** 选 `main`，文件夹选 **`/ (root)`**。
5. 保存。部署完成后，地址是 `https://<user>.github.io/tw-trip/`。

仓库里有 `.nojekyll`，Pages 会按原样提供这些文件，不会走 Jekyll。

只改文件不会自动打开 Pages，需要在 **Settings → Pages → Source** 里选好分支和根目录。
