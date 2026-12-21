# 绿茵青春物语 · V2.0 经营/训练/比赛体验重构 · Codex 美术设定与绘画任务单

> **文档路径**：`football-academy/docs/codex_art_prompts_v2.md`  
> **定位**：与原有 `docs/codex_art_prompts.md`（41 次出图 / 85 张基础资产）**完全正交、零重叠**；仅补充 V2.0 经营/训练/比赛展示升级所需的高价值视觉资产。  
> **总出图次数**：**9 次出图**（P0 必做 5 次 + P1 强烈推荐 4 次）→ 产出 **37 张** 增量游戏素材。  
> **落地原稿目录**：`football-academy/raw_ai_assets/`（与原有管线一致，严禁覆盖已有文件）。

---

## Codex 执行任务卡（一次性交付指令）

- **JOB**：按本文件「Style Lock」与 9 项 Prompt 规格，完成《绿茵青春物语》V2.0/V2.1 经营/训练/比赛增量美术原稿绘制与规范落盘（P0 5 次出图优先，随后完成 P1 4 次出图），并按目标尺寸与切图映射产出对应透明 PNG / WebP 游戏素材，确保无白边、无文字水印、画风与原版一致。
- **NEVER DO**：
  - 严禁覆盖或删除 `raw_ai_assets/` 与 `public/assets/` 中已有的 V1.0 原稿和成品资产。
  - 严禁修改 `src/`、`tests/`、`package.json` 等游戏业务代码或中断任何正在运行的其他图片补齐任务。
  - 严禁在画内生成任何文字、字母、汉字、数字、水印、对话框或网格分隔线。
- **INPUT**：
  - 本文件内全部 9 项规格与 Prompt（`V2-01` 至 `V2-09`）。
  - 风格基线参考：`football-academy/docs/codex_art_prompts.md` 与 `football-academy/raw_ai_assets/` 既有立绘/画风。
- **OUTPUT**：
  - 原稿（9 个文件，落盘 `football-academy/raw_ai_assets/`）：
    - P0：`sheets/starter_facilities_sheet.png`、`sheets/training_icons_sheet.png`、`backgrounds/locker_room.png`、`backgrounds/stadium_match.png`、`match/cutin_finisher_bg.png`
    - P1：`sheets/tournament_badges_sheet.png`、`backgrounds/training_ground.png`、`sheets/sponsor_emblems_sheet.png`、`sheets/coaches_sheet.png`
  - 切图/转换后成品（37 个文件，落盘 `football-academy/public/assets/`，详见文末「目标路径与规格映射表」）。
- **DONE MEANS**：
  - 全部 9 张原稿及 37 张成品路径、尺寸、格式、透明通道/不透明要求 100% 符合下表。
  - 所有拼图已按精确行列等分切图、无裁切残缺与相邻串色；透明 PNG 垫深色与浅色底检查均无明显绿边/白边；2.5D 旧设施（`locker / dirt / storage`）底边中心对齐 `(128, 232)`。
- **STOP AND ASK ME**：
  - 若某张原稿连续生成 2 次仍出现明显画风偏移、多人物乱入、无法去除的文字水印或透视错误，立刻停下汇报并等待确认，禁止强行凑合交付。

---

## Style Lock（严格沿用原手册画风锚点）

> Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.

---

## 一、P0 必做增量（5 次出图 → 12 张素材）

### V2-01 · `sheets/starter_facilities_sheet.png` · 初始 3 栋旧设施 2.5D 补齐（解决开局校园菱形色块痛点）
- **切图对应（3 列 × 1 行，`1536×512` 透明 PNG，单格 `512×512` → 导入 `public/assets/facilities/{locker,dirt,storage}.png` `256×256`）**：
  1. `locker` 简易更衣室（1×1）
  2. `dirt` 坑洼土地球场（3×2）
  3. `storage` 破旧器材室（1×1）

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create three separate 2.5D miniature campus management sprites in a precise three-column one-row grid on a 1536x512 transparent PNG. Use consistent 2:1 isometric axes matching a Japanese school sim, warm upper-left sunlight, cool right shadows on the base only, blue-gray outlines. Keep the entire diamond footprint within each 512px square, 8% clear margins. Readable at 96px. No people, labels, grid lines, detached shadows or scenery between cells. Left to right, slashes separate objects:
Simple old school locker shed with peeling mint paint, small bench and metal lockers / Patchy worn-out dirt football field with faded white chalk lines, tufts of grass and rusty goalposts / Small weathered brick equipment room with wooden door, stacked orange cones and a mesh bag of footballs.
```

---

### V2-02 · `sheets/training_icons_sheet.png` · 六维训练项目视觉徽章（训练中心卡片 + 1.8s 演练卡主视觉）
- **切图对应（3 列 × 2 行，`1536×1024` 透明 PNG，单格 `512×512` → 导入 `public/assets/training/{shooting,passing,speed,defense,stamina,gk}.png` `256×256`）**：
  - 第 1 行：`shooting` 射门 / `passing` 传控 / `speed` 速度
  - 第 2 行：`defense` 防守 / `stamina` 体能 / `gk` 守门

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create six separate vibrant anime sports emblem icons in a precise three-column two-row grid on a 1536x1024 transparent PNG, each centered inside a 512px square with 10% clear margins. Clean dark-brown ink outline, glossy cel-shaded sports badge aesthetic, readable at 96px. No text, no numbers, no grid lines or shadows outside objects. Read each row left to right, slashes separate icons:
Blazing football piercing a top-corner goal net with golden speed arcs / Crisp curved tactical pass trajectory connecting emerald football and orange training cones / Winged white-and-emerald football cleat sprinting across red track lanes.
Sturdy emerald-and-navy shield emblem with dynamic slide-tackle spark arc / Chrome barbell and glowing teal stamina lightning aura / Goalkeeper gloves catching a glowing football in mid-air with shockwave ring.
```

---

### V2-03 · `backgrounds/locker_room.png` · 赛前/中场更衣室战术背景（赛前战力简报 + 45′ 中场休息简报底图）
- **输出规格**：不透明 16:9 `1920×1080` PNG → 导入 `public/assets/backgrounds/locker_room.webp`（`1600×900`）

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese high school football locker room visual novel background, no people or silhouettes. Wooden benches along steel lockers with emerald-and-white jerseys hanging neatly, a magnetic football tactics board on the right wall, water bottles and a football on the bench, sunlight streaming through high transom windows. Eye-level view with clear central space for UI overlay and standing sprites, bottom fifth quiet. Opaque 1920x1080 PNG, no lettering or logos.
```

---

### V2-04 · `backgrounds/stadium_match.png` · 正式大赛球场看台与绿茵远景（赛后 MVP 结算 + 晋级签表底图）
- **输出规格**：不透明 16:9 `1920×1080` PNG → 导入 `public/assets/backgrounds/stadium_match.webp`（`1600×900`）

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied youth championship football stadium background seen from pitch-side near the corner flag, no identifiable people close up. Lush striped emerald turf, white goal net in foreground right, sweeping sunlit stadium stands with fluttering colorful school pennants in the soft-focus distance, dramatic blue summer sky with towering white clouds and stadium floodlight towers. Clear center breathing space for broadcast scoreboard and MVP card, bottom fifth quiet. Opaque 1920x1080 PNG, no text or logos.
```

---

### V2-05 · `match/cutin_finisher_bg.png` · 热血必杀 / 进球机器全屏速度线背景（进球与关键回合切入底图）
- **输出规格**：不透明 16:9 `1920×1080` PNG → 导入 `public/assets/match/cutin_finisher_bg.webp`（`1600×900`）

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
A dynamic anime sports cut-in action backdrop, no characters. Diagonal explosive speed lines radiating from left to right in rich emerald green, deep sapphire blue and luminous golden-amber streaks, scattered sparkling light motes and energy flare along the horizon, intense high-energy football super-shot atmosphere with a clean darker vignette on the left for overlaying a character portrait. Opaque 1920x1080 PNG, no lettering or symbols.
```

---

## 二、P1 强烈推荐增量（4 次出图 → 25 张素材）

### V2-06 · `sheets/tournament_badges_sheet.png` · 四大正式赛事专属徽章（赛前简报 / 记分牌 / 荣誉抬头）
- **切图对应（2 列 × 2 行，`1024×1024` 透明 PNG，单格 `512×512` → 导入 `public/assets/ui/tiers/{school_league,city_cup,national_cup,world_cup}.png` `256×256`）**：
  - 第 1 行：`school_league` 高中学校联赛 / `city_cup` 城市赛
  - 第 2 行：`national_cup` 全国赛 / `world_cup` 世界赛

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create four distinct anime football tournament crest emblems in a precise two-column two-row grid on a 1024x1024 transparent PNG, each centered in a 512px square with 10% clear margins. Polished metallic cel-shaded crests, crisp silhouettes, no text, no numbers, no grid lines. Read left to right, top to bottom, slashes separate crests:
Fresh emerald-and-silver high school shield crest with football and cherry blossom leaves / Sleek cobalt-blue and gold city championship crest with skyline silhouette and laurel wings.
Grand crimson-and-gold national championship trophy crest with radiant star rays and olive wreath / Prestigious royal-gold and turquoise world youth cup globe-and-crown football crest with celestial wings.
```

---

### V2-07 · `backgrounds/training_ground.png` · 绿茵专项特训操场底图（1.8s 训练演练过场卡专属背景）
- **输出规格**：不透明 16:9 `1920×1080` PNG → 导入 `public/assets/backgrounds/training_ground.webp`（`1600×900`）

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese high school football training pitch close-to-ground perspective, no people. Crisp sunlit emerald grass with yellow agility ladder, neatly spaced orange training cones, a mesh bag of black-and-white footballs, white goal frame and red running track in the background under bright afternoon clouds. Open center area for UI training animation cards, bottom fifth quiet. Opaque 1920x1080 PNG, no text or logos.
```

---

### V2-08 · `sheets/sponsor_emblems_sheet.png` · 12 家本土赞助商徽标拼图（部室经营赞助商卡片视觉化）
- **切图对应（4 列 × 3 行，`2048×1536` 透明 PNG，单格 `512×512` → 导入 `public/assets/sponsors/<id>.png` `256×256`）**：
  - 第 1 行：`noodle` 老王牛肉面 / `copy` 向阳图文店 / `sport` 红星体育用品 / `drink` 江城运动饮料
  - 第 2 行：`book` 新华街文教书城 / `busline` 长桥公交集团 / `lottery` 省体彩公益基金 / `factory` 江南足球制造厂
  - 第 3 行：`media` 南方校园体育周刊 / `stride` 逐风运动科技 / `star` 鸿跃民族体育 / `champion` 冠军之路青训基金

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create twelve distinct clean flat-cel anime brand emblem badges in a precise four-column three-row grid on a 2048x1536 transparent PNG, each centered inside a 512px square with 12% clear margins. Rounded badge or emblem silhouette, charming Chinese neighborhood-to-national sports sponsor aesthetic, crisp ink outlines, NO text, NO letters, NO Chinese characters, NO numbers, NO grid lines. Read each row left to right, slashes separate emblems:
Steaming ceramic noodle bowl with chopsticks and warm red badge / Bright sun emblem over folded paper and pencil / Red five-point star with crossed whistle and football / Sparkling cyan sports drink bottle with citrus splash.
Open hardcover book with golden bookmark ribbon / Friendly mint-and-white city bus silhouette over an arched bridge / Rising golden ribbon heart with sparkling star / Classic hand-stitched football with gearwheel crest.
Vintage camera lens with folded sports magazine icon / Sleek aerodynamic wing-and-lightning running shoe emblem / Soaring crimson phoenix wing over a gold star / Golden laurel crown encircling a rising football pathway.
```


---

### V2-09 · `sheets/coaches_sheet.png` · 8 位可招募主教练头像拼图（部室教练席 + 中场更衣室指挥台）
- **切图对应（4 列 × 2 行，`2048×1024` 透明 PNG，单格 `512×512` → 导入 `public/assets/portraits/coaches/<id>.png` `512×512` RGBA PNG）**：
  - 第 1 行：`lu_zhenyue` 陆震岳（进攻火炮） / `zhou_tiejun` 周铁军（体能魔鬼） / `shen_qinghe` 沈清河（传控学院） / `han_zhenshan` 韩镇山（铁血防反）
  - 第 2 行：`xu_zhixing` 许知行（青训育才） / `lin_jingming` 林景明（心理激励） / `van_der_lin` 范德林（全攻全守） / `gao_yuanzhi` 高远志（功勋名帅）

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create exactly eight distinct adult football coach head-and-shoulder portraits in a precise four-column two-row grid on a 2048x1024 transparent PNG, each centered inside a 512px square with consistent eye line, 8% clear margins and all hair inside the cell. Expressive anime coaching personalities matching a Chinese high school sports story, no grid lines, numbers, logos or shadows. Read each row left to right, slashes separate coaches:
Energetic mid-30s Chinese attacking coach with short spiky black hair, bold brows, red-and-black tracksuit jacket, silver whistle and fierce confident grin / Tanned athletic fitness coach with crisp buzz cut, square jaw, navy training polo, stopwatch lanyard and stern focused gaze / Refined tactical professor coach with silver wire-rim glasses, wavy dark-brown hair, cream cardigan over collared tie and calm wise smile / Stoic defensive veteran coach with graying temples, neat short stubble, deep navy windbreaker and sharp analytical eyes.
Warm young youth-development coach with soft chestnut hair, light teal pullover, clipboard edge and encouraging gentle smile / Charismatic motivational coach with swept-back dark hair, bright orange-and-white track jacket and inspiring upbeat grin / Distinguished European total-football master coach with swept golden-brown hair, blue eyes, charcoal turtleneck under tailored blazer and poised smile / Legendary senior national-team mentor coach with neat silver-gray hair, deep crimson-and-gold trim coaching jacket and dignified warm gaze.
```

---

## 三、目标成品路径与规格映射表（共 37 张）

| 编号 | 优先级 | 原稿路径（相对 `raw_ai_assets/`） | 切分方式 | 成品路径（相对 `public/assets/`） | 成品尺寸与格式 |
| :---: | :---: | :--- | :---: | :--- | :--- |
| **V2-01** | P0 | `sheets/starter_facilities_sheet.png` | 3×1 等分 | `facilities/{locker,dirt,storage}.png`（3 张） | `256×256` RGBA PNG（底边中心对齐 `128, 232`） |
| **V2-02** | P0 | `sheets/training_icons_sheet.png` | 3×2 等分 | `training/{shooting,passing,speed,defense,stamina,gk}.png`（6 张） | `256×256` RGBA PNG |
| **V2-03** | P0 | `backgrounds/locker_room.png` | 单图 | `backgrounds/locker_room.webp`（1 张） | `1600×900` RGB WebP（质量 88） |
| **V2-04** | P0 | `backgrounds/stadium_match.png` | 单图 | `backgrounds/stadium_match.webp`（1 张） | `1600×900` RGB WebP（质量 88） |
| **V2-05** | P0 | `match/cutin_finisher_bg.png` | 单图 | `match/cutin_finisher_bg.webp`（1 张） | `1600×900` RGB WebP（质量 88） |
| **V2-06** | P1 | `sheets/tournament_badges_sheet.png` | 2×2 等分 | `ui/tiers/{school_league,city_cup,national_cup,world_cup}.png`（4 张） | `256×256` RGBA PNG |
| **V2-07** | P1 | `backgrounds/training_ground.png` | 单图 | `backgrounds/training_ground.webp`（1 张） | `1600×900` RGB WebP（质量 88） |
| **V2-08** | P1 | `sheets/sponsor_emblems_sheet.png` | 4×3 等分 | `sponsors/{noodle,copy,sport,drink,book,busline,lottery,factory,media,stride,star,champion}.png`（12 张） | `256×256` RGBA PNG |
| **V2-09** | P1 | `sheets/coaches_sheet.png` | 4×2 等分 | `portraits/coaches/{lu_zhenyue,zhou_tiejun,shen_qinghe,han_zhenshan,xu_zhixing,lin_jingming,van_der_lin,gao_yuanzhi}.png`（8 张） | `512×512` RGBA PNG |

---

## 四、交付与交接说明（Handoff）

完成后请输出简短 4 项交接说明：
1. **已完成项**：列出已生成的原稿与成品数量（P0 / P1 分别统计）。
2. **变更文件**：列出新增的原稿与成品路径（确认未修改或覆盖任何原有 V1.0 文件与源码）。
3. **未决 / 风险项**：说明是否存在需局部重绘的格子、抠图边缘或锚点微调项。
4. **Reviewer 优先检查点**：指出最值得目视复核的 2–3 处细节（如 `dirt` 3×2 占地比例、透明边缘、16:9 下方留白）。
