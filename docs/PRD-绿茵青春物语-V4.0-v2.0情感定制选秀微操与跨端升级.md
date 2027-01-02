# 《绿茵青春物语》产品需求文档（PRD V4.0 — v2.0.0 情感深化、校队定制、选秀成长、微操互动与跨端打磨）

> **文档状态**：已确认执行（基线版本 `v1.9.1` → 目标版本 `v2.0.0`）
> **架构红线**：严格遵守四层单向依赖 `src/data` → `src/engine`（纯 TS，禁 React/DOM）→ `src/renderer` → `src/components` / `src/App.tsx`；严禁在 `src/engine/protagonist.ts` 之外任何可见文案、提示或注释中泄露隐藏主角彩蛋名；保持 `vite.config.ts` `base: './'`；保持底部 Dock 主导航为 6 按钮不膨胀；保持 `migrateGameState(serializeGameState(s))` 严格可逆与 156 周无头仿真 100% 兼容。

---

## 1. 版本目标与模块拆分

在 `v1.9.1` 完整闭环基础上，`v2.0.0` 聚焦「**队伍归属感、赛季策略深度、手动微操爽感、跨端体验打磨**」五大方向，拆分为 5 个独立可验收模块依次落地：

| 模块 | 主题 | 核心玩法/体验增量 |
| :--- | :--- | :--- |
| **模块 1** | 情感与个性深化 | 球衣背号（1–99）与名宿背号传承、6 大觉醒王牌必杀技 Cut-in、赛前实时状态箭头 + 更衣室谈话、高三学长毕业告别信入相册 |
| **模块 2** | 校队视觉定制 | 主/客场球衣配色（10 预设 + 4 花纹）与 8 款矢量队徽，全场景联动比赛画布小人、布阵板、开局界面、部室管理与战报海报 |
| **模块 3** | 策略循环升级 | 高二/高三春季招新选秀会（W1–W2 非阻塞 8 选 4 替换）+ 主教练 Lv.1–Lv.5 执教经验与等级加成 |
| **模块 4** | 微操小游戏 + 新手软引导 | 每周 1 次 0 AP 射门靶心特训小游戏（Canvas 2D 蓄力/靶心微操）+ 林清夏高一前两周 3 步可跳过软引导 |
| **模块 5** | 跨端与工程打磨 | Android 原生 Capacitor `PosterSaverPlugin`（MediaStore 直存相册）、`React.lazy` 弹窗分包消除 >500 KB 警告、`scripts/build-android-apk.ps1` 一键签名脚本、全量单测 `tests/v20Upgrade.test.ts` |

---

## 2. 模块 1：情感与个性深化

### 2.1 数据定义（`src/data/persona.ts`）
- **状态枚举**：`FormState = 'hot' | 'good' | 'normal' | 'cold'`
  - `hot`（绝佳，`↑`，赛场战力 `×1.08`）
  - `good`（良好，`↗`，赛场战力 `×1.04`）
  - `normal`（平稳，`→`，赛场战力 `×1.00`）
  - `cold`（低迷，`↓`，赛场战力 `×0.94`）
- **6 大觉醒必杀技 Cut-in（`aceSkillCutIns`）**：
  - `lethal_ace`：「绝杀爆射」— “禁区之内，由我终结！”
  - `maestro`：「上帝视角直塞」— “球场上的每一条路线，我早已看穿。”
  - `speedster`：「极速外道超车」— “追得上我的背影再说吧！”
  - `iron_captain`：「钢铁铲断壁垒」— “想要过我这关，没那么容易！”
  - `iron_lung`：「九十分钟永动」— “只要终场哨没响，我就不会停下脚步！”
  - `guardian_wall`：「神之指尖扑救」— “这座球门，由我死守到底！”
- **毕业告别信模板（`farewellTemplates`）**：按位置 `GK`/`DF`/`MF`/`FW` 提供青春温情手写信文案，动态填入队员姓名、背号、综合评分与学年荣誉。

### 2.2 类型与存档字段
- `Player`（`src/data/players.ts`）新增可选字段：
  - `jerseyNumber?: number`（1–99 整数，队内唯一）
  - `form?: FormState`
  - `inheritedFrom?: string`（传承名宿标签，如 `陆晓风 #10`）
- `AlumniEntry`（`src/engine/types.ts`）新增可选字段：`jerseyNumber?: number`。
- `AlbumMemory['category']` 扩展支持 `'farewell'`，并在 `cheerAndAlbumEngine.ts` 的保护类别中包含 `'farewell'`（与 `'trophy' | 'award' | 'cup'` 同级，不因 60 条上限被误淘汰）。
- `GameState` 新增可选字段：`lastPepTalkWeek?: number`（记录更衣室谈话的生涯周 `careerWeek`，仅在存在时保留，保证旧存档迁移和 roundtrip 严格一致）。

### 2.3 核心引擎（`src/engine/personaEngine.ts`）
- `assignDefaultJerseyNumbers(roster: Player[])`：幂等补齐缺失或重复背号。优先规则：主角若无号优先分配 `10`；`GK` 优先 `[1, 12, 23, 31]`，`DF` 优先 `[2, 3, 4, 5, 13, 15, 16]`，`MF` 优先 `[6, 8, 10, 14, 18, 20]`，`FW` 优先 `[9, 11, 7, 17, 19, 21]`，其余按 `1..99` 顺延分配。
- `setPlayerJerseyNumber(state: GameState, playerId: string, num: number)`：
  - 校验 `Number.isInteger(num) && num >= 1 && num <= 99`。
  - 若目标背号已被另一名队友占用，自动与该队友交换背号（保证唯一性）。
  - 若目标背号匹配 `clubCulture.alumniWall` 中某位学长的 `jerseyNumber`，且当前球员尚未领取过传承（`!player.inheritedFrom`），则触发「背号传承」：写入 `player.inheritedFrom = `${alumni.name} #${num}``，给对应 `alumni.specialtyStat` 永久 `+2`（受 `statCap(player)` 限制），并写入相册记录（`category: 'bond'`）。
  - 返回 `{ swappedWith?: string; inherited?: { alumniName: string; stat: Stat; bonus: number } }`。
- `formMultiplier(form?: FormState): number`：返回状态倍率。
- `rollWeeklyForm(state: GameState, rng?: Rng)`：周更时按士气与疲劳刷新每位队员 `form`（士气 ≥ 85 且疲劳 ≤ 45 高概率 `hot`/`good`；疲劳 ≥ 75 或停赛刚解禁偏 `cold`）。
- `canPepTalk(state: GameState): boolean`：非毕业且 `state.lastPepTalkWeek !== careerWeek(state)`。
- `pepTalkPlayer(state: GameState, playerId: string)`：0 AP、每周限 1 次；将球员状态提升一档（`cold → normal → good → hot`），士气 `+6`（上限 100），更新 `state.lastPepTalkWeek = careerWeek(state)`。
- `generateSeniorFarewellLetters(state: GameState, seniors: Player[])`：高三学长离队/毕业时生成告别信并调用 `recordAlbumMemory`（`category: 'farewell'`，每位学长唯一 ID `farewell-Y${year}-${p.id}`）。
- `hydratePersona(state: GameState, lastPepTalkWeek?: unknown)`：迁移旧存档，校验 `form`/`jerseyNumber`/`inheritedFrom`/`lastPepTalkWeek` 并调用 `assignDefaultJerseyNumbers`。

### 2.4 引擎与 UI 联动
- `matchEngine.ts`：
  - `effectiveLineup` 乘入 `formMultiplier(p.form)`；
  - `MatchEvent` 新增可选 `aceSkill?: { awakeningId: AwakeningId; title: string; quote: string; color: string; playerName: string }`；
  - 当已觉醒球员进球、关键时刻成功或门将关键扑救时，在该事件上写入 `aceSkill`。
- `seasonEngine.ts`：`enterNextWeek` 调用 `rollWeeklyForm`；`promote` 与 `graduate` 在学长退役前写入 `jerseyNumber` 至 `inductAlumni` 并调用 `generateSeniorFarewellLetters`；新生入队后调用 `assignDefaultJerseyNumbers`。
- `MatchOverlays.tsx` / `MatchBridge.tsx`：新增 `AceSkillCutIn` 燃系横幅（展示觉醒技能名、球员头像、背号与台词，1.7 秒自动消失或点击跳过，不暂停比赛循环）。
- `RosterModal.tsx`：详情卡新增背号标签与修改输入（1–99 + 传承标记）、状态箭头徽章、以及「更衣室谈话（本周免费 1 次）」按钮。
- `ClubCulturePanel.tsx` & `GalleryModal.tsx`：名宿墙显示退役背号；青春相册支持展示与筛选「毕业信」分类。

---

## 3. 模块 2：校队视觉定制

### 3.1 数据与绘制层（`src/data/clubIdentity.ts`）
- 类型定义：
  - `KitPattern = 'solid' | 'stripes' | 'sash' | 'hoops'`
  - `ClubKit = { primary: string; secondary: string; shorts: string; pattern: KitPattern }`
  - `CrestId = 'shield' | 'wings' | 'star' | 'crown' | 'flame' | 'bolt' | 'laurel' | 'phoenix'`
  - `ClubIdentity = { homeKit: ClubKit; awayKit: ClubKit; crestId: CrestId; crestColor: string }`
- 默认值 `defaultClubIdentity`：主场「青禾翡翠」（`primary: '#008a61'`, `secondary: '#f6fdff'`, `shorts: '#fcffff'`, `pattern: 'solid'`），客场「晴空白蓝」（`primary: '#2563eb'`, `secondary: '#f8fafc'`, `shorts: '#1e293b'`, `pattern: 'sash'`），队徽 `'shield'`，徽章金边 `'#facc15'`。
- 提供 10 套球衣配色预设（青禾翡翠、烈焰绯红、湛蓝海风、皇室紫金、曜石金甲、樱花白粉、碧空条纹、日落橙光、森野深绿、冰川银蓝）与 8 款队徽矢量路径数据。
- 提供纯 Canvas2D 队徽绘制函数 `drawCrestCanvas(ctx, crestId, primary, accent, cx, cy, radius)`，复用给海报和画布。
- 存档兼容：`GameState` 新增可选 `clubIdentity?: ClubIdentity`；`hydrateClubIdentity` 验证十六进制色值、合法 `pattern` 和 `crestId`，保证 roundtrip 严格一致。

### 3.2 全场景渲染联动
- `src/renderer/playerSprite.ts`：
  - `Athlete` 新增可选 `kit?: ClubKit`；
  - 主队非门将球员使用 `kit` 配色，并在球衣胸口精确绘制 `stripes`（竖条纹）/ `sash`（斜绶带）/ `hoops`（横环纹），同时保留胸前清晰背号（智能选择深/浅描边确保高可读性）。
- `src/renderer/matchCanvas.ts`：接收可选 `homeKit?: ClubKit`（从 `MatchBridge` 传入 `game.clubIdentity?.homeKit`），主队 11 人使用真实背号 `player.jerseyNumber` 和自定义球衣！
- `src/renderer/posterRenderer.ts`：在战报海报左上角/校名旁绘制自定义矢量队徽 `drawCrestCanvas`，球员卡显示背号标签 `#N`。
- `src/components/ClubIdentityPanel.tsx`：封装 `<ClubCrestSvg />` 轻量矢量队徽组件与「校队形象定制面板」（支持 10 套预设、主/客场切换、4 种花纹、8 种队徽 + 实时球衣背号预览，免费即时生效）。
- `src/components/PitchLineupBoard.tsx`：球场阵型节点使用主场球衣色与真实背号显示。
- `src/components/TitleScreen.tsx`：新建生涯支持选择队徽与球衣预设（紧凑选择器，不撑破开局弹窗）。
- `src/components/ManagementModal.tsx`：在「声望与建队」组新增「形象定制」Tab。

---

## 4. 模块 3：高二/高三春季招新选秀会 + 主教练 Lv.1–Lv.5 执教成长

### 4.1 数据结构（`src/engine/types.ts`）
```ts
export interface FreshmanDraftState {
  year: 2 | 3
  expiresWeek: number
  candidates: Player[]        // 8 名高一新生候选（前 4 名为已自动入队的默认新生）
  defaultEnrolledIds: string[] // 记录默认入队的 4 名球员 ID，供选秀确认时安全替换
}
export interface CoachProgress {
  level: 1 | 2 | 3 | 4 | 5
  exp: number
}
```
- `GameState` 新增可选字段：`pendingFreshmanDraft?: FreshmanDraftState | null`、`coachProgress?: Record<string, CoachProgress>`。

### 4.2 春季招新选秀会引擎（`src/engine/draftAndCoachEngine.ts`）
- **零回归兼容核心规则**：
  - `promote(s)` 在高一→高二、高二→高三时，依然先自动生成并入队 4 名默认高一新生（保持 `newFreshmenCount === 4` 和 156 周无头测试 100% 兼容）。
  - 同时生成 `pendingFreshmanDraft`（`year: s.year`, `expiresWeek: 2`）：将刚入队的 4 名默认新生与额外生成的 4 名高一新秀组成 8 人候选池（覆盖 GK/DF/MF/FW 各 2 名，其中至少 1 名保底 `SR` 潜力新星，带随机词条与初始背号），存储 `defaultEnrolledIds`。
  - `finalizeFreshmanDraft(s, pickedIds: string[])`：
    - 校验 `pendingFreshmanDraft` 存在、未毕业、`pickedIds.length === 4`、无重复、均来自 `candidates`。
    - 先归还将被换下的默认新生身上可能装备的物品 (`returnLoadout`)，从 `s.roster` 移除不在 `pickedIds` 中的默认新生，并将新选中的候选人加入 `s.roster`（严格遵守 `roster.length <= 28` 上限）。
    - 清理 `s.pendingFreshmanDraft = null`，执行 `assignDefaultJerseyNumbers(s.roster)`、`autoBestLineup(s)`、`hydrateTactics(...)`，若远征阵容包含被换下的默认新生则置 `expedition.partyIds = null`。
  - `expireFreshmanDraftIfDue(s)`：当周推进至 `s.week > pendingFreshmanDraft.expiresWeek` 或学年不符时，静默置 `s.pendingFreshmanDraft = null`（保留已入队的默认 4 人，零阻塞！）。

### 4.3 主教练 Lv.1–Lv.5 执教成长引擎（`src/engine/draftAndCoachEngine.ts`）
- 等级阈值：`COACH_EXP_THRESHOLDS = [0, 120, 280, 500, 800]`（对应 Lv.1 ~ Lv.5）。
- 加成缩放：`coachLevelScale(level)`: `1 -> 1.0`, `2 -> 1.12`, `3 -> 1.25`, `4 -> 1.4`, `5 -> 1.6`。
- `getCoachProgress(s, coachId)`：返回该教练当前 `{ level, exp }`（默认 `{ level: 1, exp: 0 }`）。
- `addCoachExp(s, amount: number, coachId = s.activeCoachId)`：累加执教经验并自动升级至多 Lv.5，返回 `{ beforeLevel, afterLevel, exp, leveledUp }`。
- 经验来源：
  - 周常训练 (`progressionEngine.ts` `train`)：`+18`；
  - 赛后结算 (`settlement.ts` `settleMatchResult`)：练习赛负/平 `+25` 胜 `+40`，正式赛负/平 `+50` 胜 `+85`。
- 实际数值加成落地：
  - `progressionEngine.ts`：主教练 `trainingBonus` 乘以 `coachLevelScale(level)`；
  - `managementEngine.ts`：主教练 `weeklyMorale` 乘以 `coachLevelScale(level)`，且 `level >= 3` 时额外全队士气 `+2`；
  - `matchEngine.ts`：中场战术核心增益乘以 `coachLevelScale(level)`，且 `level >= 5` 时关键时刻成功率额外 `+0.02`。
- 存档迁移：`hydrateDraftAndCoach(s, rawDraft, rawCoachProgress)` 校验并保持 roundtrip 严格一致。

### 4.4 UI 与看板联动
- `src/engine/opportunityEngine.ts`：`OpportunityTarget` 扩展 `{ kind: 'draft' }`，当 `s.pendingFreshmanDraft` 存在时作为最高优先级机会卡推送「春季招新选秀会（第 X 周截止，0 AP 8选4）」。
- `src/components/FreshmanDraftModal.tsx`：8 选 4 选秀界面（卡片显示位置、品质、六维属性、词条、是否默认已入队；提供「一键推荐最佳 4 人」和「确认定稿」按钮）。
- `src/components/ManagementModal.tsx`：教练列表卡片显示当前 `Lv.X`、经验条、当前缩放倍率与下一级效果说明。
- `src/App.tsx`：支持 `panel === 'draft'`，周报跨学年时增加直达选秀会按钮。

---

## 5. 模块 4：射门靶心特训小游戏 + 林清夏 3 步新手软引导

### 5.1 引擎逻辑（`src/engine/minigameAndGuideEngine.ts`）
- `GameState` 新增可选字段：`lastMinigameWeek?: number`、`onboardingDismissed?: boolean`、`onboardingBonusClaimed?: boolean`。
- **射门靶心特训小游戏**：
  - `canPlayFreeKickMinigame(s)`：`!s.completed && s.lastMinigameWeek !== careerWeek(s)`（**0 AP 免费加练，每周限 1 次**）。
  - `settleFreeKickMinigame(s, shooterId: string, score: number, hits: number)`：
    - 校验本周未玩、球员存在、score ∈ `[0, 500]`、hits ∈ `[0, 5]`。
    - 奖励计算：
      - 训练点：`8 + Math.round(score / 30)`（范围 `8..25`）；
      - 全队经验：`10 + Math.round(score / 25)`（范围 `10..30`，主罚球员双倍经验）；
      - 士气：主罚球员 `+4`（若 `hits >= 4` 全队 `+2`）；
      - 高分突破：若 `score >= 400`，主罚球员 `shooting` 永久 `+1`（受 `statCap` 限制）。
    - 写入 `s.lastMinigameWeek = careerWeek(s)`，返回详细结算单。
- **林清夏 3 步新手软引导**：
  - `getOnboardingStatus(s)`：仅当 `s.year === 1 && s.week <= 2 && !s.completed && !s.onboardingDismissed` 时激活；检测 3 个轻里程碑：
    1. 完成 1 次训练或行动（`s.actionPoints < weeklyAP || s.trainingPoints !== 30`）；
    2. 熟悉布阵或约赛（`s.pendingMatch !== null || s.scheduledPractices.length > 0 || s.formation !== '4-4-2'` 或 `s.playedThisWeek`）；
    3. 完成 1 次互动或进入第 2 周（`s.week >= 2 || Object.values(s.heroines).some(h => h.affection > 0)`）。
  - `dismissOnboarding(s)`：设置 `s.onboardingDismissed = true`。
  - `claimOnboardingBonus(s)`：3 步全部完成或任意时刻满足条件时可领取一次（资金 `+1000`、训练点 `+15`），幂等防重复，领取后自动标记 `onboardingBonusClaimed = true` 且 `onboardingDismissed = true`。

### 5.2 UI 组件
- `src/components/FreeKickMinigameModal.tsx`：
  - 顶部球员选择器（默认高亮队内射门最高的前锋或主角）；
  - 居中 Canvas 2D 球门与移动靶心（红金双环，靶心随第 1–5 球逐渐加快）+ 底部横向方向/时机光条；
  - 支持鼠标点击/触屏点击/空格键射门，5 球制，实时播放足球飞向目标点动画、命中环心分数飘字（靶心 `100` / 内环 `70` / 外环 `40` / 偏出 `0`），第 5 球结束后自动调用 `settleFreeKickMinigame` 展示奖励结算单。
- `src/components/OnboardingBanner.tsx`：
  - 嵌在看板顶部（非阻塞浮条），展示林清夏圆框头像、当前推荐步骤、3 枚完成进度点、一键跳转按钮、领取鼓励礼包按钮及「跳过引导」按钮。
- `src/components/TrainingModal.tsx`：头部工具栏增加「射门靶心加练（0 AP）」入口按钮。

---

## 6. 模块 5：跨端原生相册直存 + `React.lazy` 分包 + 打包脚本 + 全量验收

### 6.1 Android 原生 MediaStore 相册直存
- 新增 `android/app/src/main/java/com/footballacademy/youth/PosterSaverPlugin.java`：
  - `@CapacitorPlugin(name = "PosterSaver")`
  - `@PluginMethod public void savePng(PluginCall call)`：解码 base64 PNG 字节流；在 `Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q` 下通过 `MediaStore.Images.Media.EXTERNAL_CONTENT_URI` + `RELATIVE_PATH = Environment.DIRECTORY_PICTURES + "/绿茵青春物语"` + `IS_PENDING` 原子写入系统相册（零运行时存储权限弹窗），成功后返回 `{ saved: true, uri, path: "Pictures/绿茵青春物语/" + safeFileName }`；低于 API 29 返回 `call.reject("UNSUPPORTED_ANDROID_VERSION")` 交由前端降级。
- 更新 `android/app/src/main/java/com/footballacademy/youth/MainActivity.java`：重写 `onCreate(Bundle savedInstanceState)`，在 `super.onCreate(savedInstanceState)` 之前调用 `registerPlugin(PosterSaverPlugin.class)`。
- 更新 `src/renderer/posterRenderer.ts`：
  - `savePosterPng` 返回类型扩展为 `method: 'native' | 'share' | 'download' | 'longpress'`，可选 `path?: string`；
  - 在原生平台优先调用 `Capacitor.Plugins?.PosterSaver?.savePng({ base64, fileName })`，成功直接返回 `{ method: 'native', fileName, path }`，失败安全降级。
- 更新 `src/components/DreamMatchModal.tsx`：正确提示 `method === 'native'` 的直存相册路径。

### 6.2 `React.lazy` 代码分包优化
- `src/App.tsx`：将非首屏重型弹窗和校园视图改为 `React.lazy` 懒加载（配合 `Suspense`），使 `vite build` 生成的主 chunk 明显低于 500 KB 阈值，**彻底消除 Vite 的大块 chunk 警告**。

### 6.3 Android 一键签名打包脚本
- 新增 `scripts/build-android-apk.ps1`：
  - 自动读取 `package.json` 版本号；
  - 串联 `npm run build` → `npx cap sync android` → `android/gradlew.bat assembleRelease` → 查找 Android SDK 最新 `build-tools` 执行 `zipalign` + `apksigner`（复用 `~/.android/debug.keystore` 以保持与 `v1.0.0`–`v1.9.1` 覆盖安装签名一致）→ 输出 `releases/FootballAcademy-v<version>-Android.apk` 与 SHA-256 校验值。
- `package.json` 新增 `build:android-apk` 脚本。

### 6.4 验收测试门禁（`tests/v20Upgrade.test.ts` + 全量门禁）
- 覆盖所有 5 个模块的单元测试与回归测试（含严格 `migrateGameState(serializeGameState(s))` Roundtrip 校验）；
- 必过门禁：
  1. `npm test` 全量通过（0 失败）
  2. `npm run build` 0 TS 报错且 **0 Vite chunk size 警告**
  3. `python -W default -B scripts/verify_art_assets.py` 0 报错 0 警告
  4. `android\gradlew.bat compileReleaseJavaWithJavac` 验证 `PosterSaverPlugin.java` 与 `MainActivity.java` 原生编译 0 报错
