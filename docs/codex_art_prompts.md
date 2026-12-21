# 绿茵青春物语 · v4 美术生产手册

每个代码框可单独复制。先做 7 张常态，再编辑 15 张表情，最后做 8 张空景、7 张纪念图和 4 张十二宫格。41 次出图对应 85 张游戏图片。清单另外保留 5 个 UI 矢量文件和 1 个设施锚点文件。

## Style Lock

> Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.

### 出图与命名

1. 标题是相对 `raw_ai_assets/` 的文件名。推荐 PNG，也接受 JPG、JPEG、WebP。同名只留一种格式。已通过的常态原图是后续表情和 CG 的人物参考。
2. 立绘用 2:3 竖幅，优先真透明 PNG。绿幕版用纯色 `#00FF00` 铺到四边，避开地面阴影、绿色反光、渐变和棋盘格。球衣用偏蓝的深翠绿并加完整描边。尽量让手臂、发束与身体之间的空隙连到外边。封闭空隙优先在原稿中做透明处理。
3. 每次编辑都附同一张常态，只遮罩眉眼、嘴和脸颊。保持镜框、发丝、手指、肩线、服装、道具和边界一致，叠图检查切换时是否跳动。每人只做四种表情，剧情里的 `surprised` 沿用游戏回退。
4. 空景与 CG 用不透明 16:9 横图。3:2 原稿居中裁切时上下各损失约 8% 高度，人物眼睛和关键道具放在中间 80% 高度内。画面下方五分之一留给对白。
5. 拼图按四列三行等分，逐行从左到右。编号只用于文件名和定位，画内不印编号。重画单格可直接交单图，同一位置优先单图。

## 立绘 · 01–22

### 01 · `characters/lin_qingxia_normal.png` · 林清夏 · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite. Lin Qingxia, the energetic school football manager, has a chestnut high ponytail with a navy and white ribbon, amber eyes, a white sports polo with navy trim, a silver whistle and a navy clipboard with a tiny football charm. She leans in with a friendly closed-mouth smile. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

### 02 · `characters/lin_qingxia_happy.png` · 林清夏 · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached lin_qingxia_normal portrait of Lin Qingxia. Change only the facial expression to a bright open laugh, lifted cheeks and sparkling amber eyes. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 03 · `characters/lin_qingxia_shy.png` · 林清夏 · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached lin_qingxia_normal portrait of Lin Qingxia. Change only the facial expression to a sideways glance, rose cheeks and a tiny pressed smile. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 04 · `characters/lin_qingxia_serious.png` · 林清夏 · 认真

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached lin_qingxia_normal portrait of Lin Qingxia. Change only the facial expression to lowered brows, steady eyes and closed lips as she studies the last three minutes of play. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 05 · `characters/su_wanqing_normal.png` · 苏晚晴 · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite. Su Wanqing, a senior student helping in the school recovery room, has long straight violet-black hair and lavender eyes behind fine round glasses. A white lab coat over a blue school uniform, teal ribbon, stethoscope and folded notes frame her reassuring smile. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

### 06 · `characters/su_wanqing_happy.png` · 苏晚晴 · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached su_wanqing_normal portrait of Su Wanqing. Change only the facial expression to a soft laugh with crescent eyes behind the lenses. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 07 · `characters/su_wanqing_shy.png` · 苏晚晴 · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached su_wanqing_normal portrait of Su Wanqing. Change only the facial expression to warm blush under her glasses and an uncertain smile looking down. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 08 · `characters/su_wanqing_serious.png` · 苏晚晴 · 认真

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached su_wanqing_normal portrait of Su Wanqing. Change only the facial expression to a calm direct gaze and slightly knitted brows after noticing a limp. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 09 · `characters/chen_zhiyao_normal.png` · 陈知遥 · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite. Chen Zhiyao, the school newspaper photographer, has a short amber bob, a gold star clip, honey eyes and an inquisitive smile. A cream cardigan and red bow frame a black DSLR on a dark strap resting at her waist. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

### 10 · `characters/chen_zhiyao_happy.png` · 陈知遥 · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached chen_zhiyao_normal portrait of Chen Zhiyao. Change only the facial expression to an impish wide grin with one raised brow. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 11 · `characters/chen_zhiyao_shy.png` · 陈知遥 · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached chen_zhiyao_normal portrait of Chen Zhiyao. Change only the facial expression to eyes darting sideways, a delicate blush and a hesitant half-smile. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 12 · `characters/chen_zhiyao_serious.png` · 陈知遥 · 认真

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached chen_zhiyao_normal portrait of Chen Zhiyao. Change only the facial expression to an observant narrowed gaze and a still mouth just before pressing the shutter. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 13 · `characters/gu_mingyue_normal.png` · 顾明月 · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite. Gu Mingyue, the student council treasurer and study monitor, has blue-black straight bangs, a long side braid and blue eyes. She hugs a navy ledger to her blazer, burgundy bow and red armband, with a composed, knowing smile. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

### 14 · `characters/gu_mingyue_happy.png` · 顾明月 · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached gu_mingyue_normal portrait of Gu Mingyue. Change only the facial expression to a rare bright smile with lifted cheeks and softened eyes. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 15 · `characters/gu_mingyue_shy.png` · 顾明月 · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached gu_mingyue_normal portrait of Gu Mingyue. Change only the facial expression to a lowered gaze, cherry blush and a small uneven smile. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 16 · `characters/gu_mingyue_serious.png` · 顾明月 · 认真

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached gu_mingyue_normal portrait of Gu Mingyue. Change only the facial expression to a level auditing stare with a faint frown and tightened lips. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 17 · `characters/bai_ruoxi_normal.png` · 白若溪 · 常态

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original, age-appropriate waist-up standing sprite. Bai Ruoxi, the adult assistant coach and former provincial player, has a high silver-teal ponytail, lake-blue eyes and a self-assured smile. Wear a deep teal emerald training jacket with white shoulder panels, dark shirt and whistle. Hold a tactics folder, free hand on hip. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

### 18 · `characters/bai_ruoxi_happy.png` · 白若溪 · 开心

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached bai_ruoxi_normal portrait of Bai Ruoxi. Change only the facial expression to a confident toothy smile and delighted eyes after a perfect through ball. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 19 · `characters/bai_ruoxi_shy.png` · 白若溪 · 害羞

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached bai_ruoxi_normal portrait of Bai Ruoxi. Change only the facial expression to a surprised sidelong look and restrained blush with a crooked smile. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 20 · `characters/bai_ruoxi_serious.png` · 白若溪 · 认真

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached bai_ruoxi_normal portrait of Bai Ruoxi. Change only the facial expression to a focused tactical stare with firm brows and a set jaw. Preserve all pixels outside the facial mask, including hair, accessories, hands, clothing, pose, lighting, crop and scale. Return one PNG at the original size with identical silhouette and original alpha or flat green background.
```

### 21 · `characters/protagonist_normal.png` · 队长

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create one original waist-up standing sprite of a Chinese high school football captain. Tousled navy-black hair, warm brown eyes, frank smile, deep blue-emerald short-sleeved jersey with ivory piping, yellow captain's armband on his left arm. Tuck a black and white football under his right arm. Keep a dark continuous outline around all fabric. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

### 22 · `characters/awakened_normal.png` · awakened_normal

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Edit the attached protagonist_normal. Lock the captain's face, tousled hair, posture, camera angle and shoulder height. Add warm amber eyes, a determined smile, gold piping on dark emerald fabric, metallic gold armband and a few fine gold motes close to the silhouette. Keep a crisp outline, no lettering or broad glow. Eye-level slight three-quarter view, centered, 8% clear headroom, all hair and elbows in frame, clean lower cut at the hips. One 1024x1536 true-alpha PNG, no backdrop, floor shadow, logos or checkerboard. For a green-screen version use a uniform pure #00FF00 backdrop, no reflected green light or lime details on the subject.
```

## 校园空景 · 23–30

### 23 · `backgrounds/pitch.png` · 夏日球场

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. Noon at a Chinese high school football pitch. White goalposts to the right, parallel chalk lines across emerald grass, red oval track, pale teaching block and towering summer clouds. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 24 · `backgrounds/sunset.png` · 放学看台

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. The same pitch after the last bell, viewed from the upper bleachers. Copper sunlight through the net, a metal handrail on the left and long shadows falling across empty seats. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 25 · `backgrounds/club.png` · 足球部活动室

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. A warm clubroom with a magnetic tactics board on the left, red and white discs, open lockers, a ball under a desk and a blue training notebook beside an enamel mug. Afternoon dust in a shaft of light. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 26 · `backgrounds/roof.png` · 教学楼天台

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. School rooftop at golden hour. Mesh safety fence, water tank on the right, a distant goal far below, apricot light washing over apartment towers and wispy clouds. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 27 · `backgrounds/clinic.png` · 校医室

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. Airy school infirmary, frosted cabinets, narrow cot and a folded white blanket, pale blue curtain, wall clock and a small mint sprout on a sunlit sill. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 28 · `backgrounds/library.png` · 图书馆

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. Quiet library stacks flanking a reading table. Open books, fountain pen, brass lamp and diagonals of soft afternoon light across polished wood. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 29 · `backgrounds/night.png` · 灯光球场

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. The familiar pitch after dark, cold white floodlights at upper left, wet turf catching light, silver goal net, shadowed bleachers and moths below a crescent moon. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

### 30 · `backgrounds/campus.png` · 校园主路

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
An unoccupied Chinese school visual novel background, no people or silhouettes. Tree-lined avenue toward the same pale teaching block. Cherry blossoms, bicycle racks and a flagpole, scattered petals and dappled morning shadows on paving stones. Eye-level view with clear center space for standing sprites. Keep detail to the sides and the bottom fifth quiet for dialogue. Opaque 1920x1080 PNG, no lettering or logos.
```

## 纪念图 · 31–37

附队长和对应人物的常态原稿，按场景调整姿势和光色。毕业图另附五位女主的常态，顺序与提示词一致。

### 31 · `cg/lin_qingxia.png` · 下一本队务簿

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. In the sunlit clubroom Lin Qingxia offers the captain a new blue notebook with two tiny bear stickers side by side. Frame her shy smile at right, his hands at left, old dog-eared training log on the desk. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

### 32 · `cg/su_wanqing.png` · 慢慢跑到春天

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. At first light on the red track Su Wanqing in a light warm-up suit and well-worn white shoes runs shoulder to shoulder with the captain. Low side view, matching strides just before the finish line, cotton tree petals floating in spring air. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

### 33 · `cg/chen_zhiyao.png` · 十秒自拍

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. On the school roof, frame a camera on the water tank at left with its tiny red timer light. Chen Zhiyao has just rushed into place beside the captain. Both turn toward each other laughing, her bob still in motion, peach skyline behind them. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

### 34 · `cg/gu_mingyue.png` · 留白的周日

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. In the library Gu Mingyue pushes a fountain pen toward the captain. Over his shoulder, focus on her tentative smile and a seven-column planner, six columns of colored blocks and a completely blank final column. Warm light catches her braid. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

### 35 · `cg/bai_ruoxi.png` · 再踢一场

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. On the floodlit pitch coach Bai Ruoxi at left challenges the captain to one last drill. A football between them in the foreground, two school bags mark a smaller goal against the silver net. Cool light outlines their matching grins. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

### 36 · `cg/champion.png` · 夺冠之夜

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. Low angle from the floodlit touchline. The captain raises a gold trophy with both hands, teammates in emerald jerseys crowd in from both sides. Arc of gold confetti around the cup, faces clear, stadium lights glowing through mist. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

### 37 · `cg/graduation.png` · 毕业合影

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Draw one cinematic story illustration using the attached identity references. Group portrait under cherry trees with two staggered rows on the school avenue. From left to right Lin Qingxia, Su Wanqing, the captain, Chen Zhiyao holding the remote shutter, Gu Mingyue and coach Bai Ruoxi. All six faces clearly separated. Teammates behind them, graduation folders and a football. Preserve the facial features and hair accessories. Keep faces and props inside the central 80% height, bottom fifth quiet. Opaque 1920x1080 PNG, no interface or captions.
```

## 球员头像 · 38–39

单图用 `portraits/players/01.png` 至 `portraits/players/24.png`。重绘时保留风格、服装和头肩比例，取对应描述生成单张 1024×1024 透明 PNG。

### 38 · `sheets/players_sheet_1.png` · 球员 01–12

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create exactly twelve distinct Chinese high school football player head-and-shoulder portraits on a 2048x1536 transparent PNG, four equal columns by three equal rows of 512px squares. One centered player per cell, consistent eye line, emerald and ivory collars, 8% margin, all hair inside the cell. No grid, numbers, logos or shadows. Read each row left to right, slashes separate players.
Black side sweep, broad brows, amber eyes, raised keeper glove. / Russet spikes, navy headband, freckles, crooked grin. / Close black crop, round glasses, steady gray eyes. / Chestnut curls, round cheeks, open laugh.
Center-parted ash hair, long face, serious eyes. / Upright black brush cut, tan skin, bold brows. / Navy side sweep, fine brows and a dimple. / Auburn spikes, white headband and wide brown eyes.
Cropped charcoal hair, angular glasses and a shy smile. / Black curls, sun-kissed skin and arched brows. / Brown curtain fringe, narrow chin and a thoughtful gaze. / Short upright sandy hair, green keeper glove, square jaw.
```

### 39 · `sheets/players_sheet_2.png` · 球员 13–24

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create exactly twelve distinct Chinese high school football player head-and-shoulder portraits on a 2048x1536 transparent PNG, four equal columns by three equal rows of 512px squares. One centered player per cell, consistent eye line, emerald and ivory collars, 8% margin, all hair inside the cell. No grid, numbers, logos or shadows. Read each row left to right, slashes separate players.
Dark side sweep, red headband and a focused stare. / Brown tousled fringe, heavy brows, big smile. / Navy crew cut, tanned cheeks and a narrow face. / Copper curls, freckles and soft hazel eyes.
Parted black waves, raised orange keeper glove, calm smile. / Short upright ash hair, silver glasses, round face. / Windswept chestnut fringe, black headband, confident squint. / Ink-blue spikes, small chin and one lifted brow.
Very short walnut crop, high cheekbones, warm smile. / Loose black curls, brown skin, small dimples. / Parted charcoal hair, slim blue headband and sports glasses. / Upright black hair, broad build, white keeper glove, triumphant grin.
```

## 2.5D 设施 · 40–41

单图用 `facilities/<id>.png`，按下表取对应格，单张建议 1024×1024 真透明。严格按 `src/data/facilities.ts` 的建造目录排序，不含初始旧设施。每行对应拼图的一行。

| 拼图 1 · 第一列 | 第二列 | 第三列 | 第四列 |
|---|---|---|---|
|`turf` 标准草皮球场 3×2|`cage` 五人制笼式球场 2×2|`wall` 任意球人墙架|`sand` 门将扑救沙坑|
|`board` 战术白板室|`indoor` 室内灯光球场 3×2|`gym` 力量体能房 2×1|`track` 400 米塑胶跑道 3×2|
|`ice` 冰浴恢复池|`massage` 理疗按摩室|`ladder` 敏捷梯训练区|`oxygen` 氧气恢复舱|

### 40 · `sheets/facilities_sheet_1.png` · 设施 01–12

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create twelve separate 2.5D miniature campus management sprites in a precise four-column three-row grid on a 2048x1536 transparent PNG. Use consistent 2:1 isometric axes, warm upper-left sunlight, cool right shadows on the base only, blue-gray outlines and jade roofs. Keep the entire diamond footprint within each square, 8% clear margins. Readable at 96px. No people, labels, grid lines, detached shadows or scenery between cells. Left to right, slashes separate objects.
Full jade pitch with white lines and twin goals / Blue mesh five-a-side cage / Red free-kick dummy wall / Sand landing pit with goalkeeper gloves.
Magnetic tactics board room / Blue-roof indoor floodlit pitch / Open gym with barbell bench / Red oval running track.
Steel plunge pool with ice / Therapy bed and towels / Yellow agility ladder and orange cones / Cylindrical oxygen recovery pod.
```

| 拼图 2 · 第一列 | 第二列 | 第三列 | 第四列 |
|---|---|---|---|
|`canteen` 食堂营养窗口|`kiosk` 门卫小卖部|`soup` 冰镇绿豆汤亭|`bench` 林荫长椅区|
|`radio` 广播站喇叭|`display` 荣誉陈列橱窗|`study` 晚自习教室 2×1|`tutor` 学霸辅导角|
|`video` 多媒体录像厅|`scout` 球探情报室|`bus` 大巴车库 2×1|`tent` 社团招新帐篷|

### 41 · `sheets/facilities_sheet_2.png` · 设施 13–24

```text
Modern Japanese-Chinese high school youth anime visual novel art style (inspired by Makoto Shinkai & Kyoto Animation), crisp clean dark-brown anime lineart, luminous cel-shading with soft sunlit rim lighting, expressive anime eyes, vibrant summer football academy palette, high detail, NO text, NO watermark, NO speech bubbles.
Create twelve separate 2.5D miniature campus management sprites in a precise four-column three-row grid on a 2048x1536 transparent PNG. Use consistent 2:1 isometric axes, warm upper-left sunlight, cool right shadows on the base only, blue-gray outlines and jade roofs. Keep the entire diamond footprint within each square, 8% clear margins. Readable at 96px. No people, labels, grid lines, detached shadows or scenery between cells. Left to right, slashes separate objects.
Canteen serving hatch and meal tray / Tiny gatehouse snack shop / Mint awning, chilled bean soup pot and cups / Shaded bench under a plane tree.
Tall twin broadcast horns / Glass trophy cabinet / Evening classroom with lit desks / Tutoring nook with small blackboard.
Video room with projector screen / Scouting office with antennas and map / Garage with team bus / Club recruitment tent with pennants.
```

## 导入与质检

在项目根目录使用 Python 3.10+、Pillow 10+（含 WebP）、NumPy 和项目已有的 Node、TypeScript。脚本直接读取运行时清单。

```powershell
python -B scripts/import_ai_art.py --partial
python -B scripts/import_ai_art.py --raw-dir raw_ai_assets --strict
python -B scripts/verify_art_assets.py
```

- 前两条都是实际导入，按需选一条。默认分批模式跳过缺失原稿，检查本批编码和重复内容。严格模式先在暂存区合并新图与现有文件，要求 91 项全部有效。旧占位图也能通过格式验证，完成度请按原稿数核对。第三条只读验证公开目录。
- 绿幕用角落识别、四连通边界洪泛和轮廓内 2 像素去绿。封闭绿色默认保留。可选的 `characters/gaps.json` 以原图文件名为键，`sha256` 是对应文件的小写摘要，`points` 是已目视确认的空隙内坐标数组 `[[x,y],…]`，原点在转正后原图左上。仅摘要匹配才从标记点追加局部洪泛。新稿需重新核对，衣料和草皮上不要放点。
- 同批转换完成后才写入。覆盖前脚本将旧版复制到 `.local/before-ai-art-*/assets/` 并逐字节核对，控制台打印目录。恢复时按相对路径复制回 `public/assets/`，多批按时间倒序恢复。新增文件没有旧版。原稿另存备份。程序绘图脚本 `generate_art_assets.py` 会覆盖精修稿。

| 类别 | 相对 public/assets/ 的路径 | 输出与复核 |
|---|---|---|
| 立绘 22 | `characters/<id>/<expr>.png` | 768×1024 RGBA，常规头顶留 7%，宽肩受画布限制，腰线贴底居中 |
| 空景 8、纪念图 7 | `backgrounds/<id>.webp`、`cg/<id>.webp` | 1600×900 RGB，居中裁切，质量 88 |
| 头像 24 | `portraits/players/<编号>.png` | 512×512 RGBA，拼图先去分隔边再居中裁方。非绿幕的不透明头像保留原背景，四周留 4 像素透明边 |
| 设施 24 | `facilities/<id>.png` | 256×256 RGBA，轮廓底边中心对齐 (128, 232)，检查地台压线和占地 |
| 保留 6 | `ui/{logo,trophy,R,SR,SSR}.svg`、`facilities/facilityAnchors.json` | 只供整套校验，锚点 scale 为 1，占地取建造目录的 width、height |

导入后分别垫深色与浅色检查发丝、袖口、指缝和球衣。切换四表情检查肩线与眼位，在游戏中复核对白遮挡、设施地台和头像顺序。
