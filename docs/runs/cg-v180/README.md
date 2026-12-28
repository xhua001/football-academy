# v1.8.0 回忆插画更新验证

保留原始标签和版本号。七张 1600×900 WebP 使用原有文件名和相册解锁 ID。展示时附加独立的图片缓存标识，避免同版本更新后继续显示旧图。毕业照片和结算卡分开显示，点照片可以放大。

[相册实测](gallery-1280.jpg) · [横屏毕业页](graduation-landscape.jpg) · [竖屏毕业页](graduation-tall.jpg) · [新版文件校验值](../../../releases/SHA256SUMS-v1.8.0.txt)

## 复核步骤与结果

1. 在隔离浏览器中运行原 v1.8.0 APK 内的 Web 游戏，用模拟档核对七个未解锁条目均禁用。预载七张旧图，保留缓存和原访问地址，切换为新构建后读取模拟解锁档。
2. 在 1280×800、844×390、390×844 下分别检查七个相册条目和全屏预览。核对实际加载的图片地址、解码尺寸和完整显示方式，逐个打开五位伙伴的剧情回忆。浏览前后存档内容及 AP 不变。单独使用手动槽中的解锁记录也能查看回忆。
3. 以高三第 52 周模拟档进入毕业典礼，关闭周报后检查合影、放大预览及相册。上述三种尺寸和 640×360 的照片均在视口内，未与结算卡重叠。
4. 执行 `npm test`，16 个文件共 166 项测试通过。`npm run build` 的 TypeScript 和 Vite 构建通过，`python -B scripts/verify_art_assets.py` 核对构建目录的 130 个资源路径通过。
5. EXE 使用 `--smoke-test` 自检通过。Android 在隔离副本中使用原签名配置和版本码 4，执行 `gradle --offline -Pandroid.builder.sdkDownload=false :app:assembleRelease -x :app:lintVitalRelease`。签名 v1/v2/v3、证书一致性和 zipalign 检查通过。双端包内 137 个 Web 文件的 SHA-256 均与最终构建相符。

未运行 Android Lint 或真机覆盖安装。升级前请先留一份手动存档。原版附件的文件名包含 Original，回退时请保留应用数据。
