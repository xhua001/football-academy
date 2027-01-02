# 《绿茵青春物语》PRD V3.7 — v1.9 留存增强、成就殿堂与梦幻阵容约战

- **版本规划**：`v1.9.0`（基于 `v1.8.0` 增量扩展，不覆盖历史 PRD `V1.0`–`V3.6`）
- **核心目标**：从「**防错过触达（模块 A）** → **多周目长线复玩（模块 B）** → **轻社交炫耀与切磋（模块 C）**」三个维度全面拉升玩家留存与黏性。
- **架构与零回归红线**：
  1. 严格维持 `src/data → src/engine（纯 TS，无 React/DOM） → src/renderer → src/components / src/App.tsx` 单向依赖。
  2. 既有 17 组测试、旧存档迁移 `migrateGameState` 与 `migrateGameState(serializeGameState(s)) === s` 保持 100% 通过。
  3. **严禁**在 `src/App.tsx`、`src/components/`、`src/renderer/` 中出现任何隐藏主角名泄露。
  4. 底部主导航栏 `dock` 维持现有 6 个按钮不膨胀。
  5. 开局未勾选任何天赋或挑战词条时，初始 `GameState` 数值与旧版完全一致；`expedition.towerBest` 为 0 时继续保持省略不写入。

---

## 一、模块 A：防错过机会导航 + 经营入口分组瘦身 + 决赛宿敌宣言

### 1.1 每周机会扫描引擎（`src/engine/opportunityEngine.ts`）
- 纯函数 `scanWeeklyOpportunities(state: GameState): WeeklyOpportunity[]`（若 `state.completed` 返回空数组），按优先级检出当前周玩家容易错过的限时/高价值机会（至多返回 6 条）：
  1. `camp`：**节假日特训合宿开放**（`getActiveCampWindow(state)` 存在且 `!completed`）→ 目标 `manage:camp`
  2. `mini_cup`：**寒暑假迷你交流杯开放**（`getActiveMiniCup(state)` 存在且 `!completed`）→ 目标 `manage:cup`
  3. `scout_offer`：**球探试训名单待签约**（`!!state.pendingScoutOffer`）→ 目标 `manage:scout`
  4. `alumni_ready`：**名宿返校指导就绪**（`clubCulture.alumniWall.length > 0 && alumniCooldownRemaining(state) === 0`）→ 目标 `manage:fans`
  5. `item_codex`：**装备图鉴里程碑可领**（存在满足 `discoveredItems.length >= milestone` 且未领取的里程碑）→ 目标 `workshop:codex`
  6. `unscouted_match`：**本周正式赛对手尚未侦察**（`pendingMatch && pendingMatch.tier !== 'practice' && !getActiveRivalIntel(state, pendingMatch.rivalId)`）→ 目标 `manage:honors`
- 类型定义：
  ```ts
  export type OpportunityTarget =
    | { kind: 'manage'; tab: 'camp' | 'cup' | 'scout' | 'fans' | 'honors' }
    | { kind: 'workshop'; tab: 'codex' }
  export interface WeeklyOpportunity {
    id: string
    label: string
    badge: string
    urgent?: boolean
    target: OpportunityTarget
  }
  ```

### 1.2 经营面板 3 大分组重构（`src/components/ManagementModal.tsx`）
- 保留全部 10 个既有 `ManagementTab` 键值（`ledger | camp | cup | honors | fans | scout | coach | sponsor | club | shop`）向后兼容外部 `initialTab`，在视觉上归为 **3 个一级分组 + 二级子页签**：
  - **日常经营**：`ledger`（经营账本）、`sponsor`（赞助商）、`coach`（教练席）、`shop`（道具商店）
  - **球队建设**：`scout`（球探特招）、`camp`（特训合宿）、`cup`（交流杯与理疗）
  - **校园生态**：`club`（社团活动）、`fans`（粉丝与名宿）、`honors`（荣誉与情报）
- 切换 `initialTab` 时自动高亮对应一级分组；若某分组下存在待办机会（如合宿/交流杯/球探待选/名宿就绪），在一级分组按钮与子页签上显示小红点/数量标记。

### 1.3 主看板「本周机会胶囊」（`src/components/GalgameHubView.tsx` & `src/App.tsx`）
- 在 `GalgameHubView` 的周程卡片内，若有机会条目（`scanWeeklyOpportunities(g)` 非空），渲染紧凑的横向胶囊行（最多展示前 3 条 + 其余数量提示），点击直接打开对应的 `ManagementModal(tab)` 或 `WorkshopModal('codex')`。

### 1.4 杯赛/决赛宿敌宣言（`src/data/rivalQuotes.ts` & `src/components/MatchOverlays.tsx`）
- 为 `school_league`、`city_cup`、`national_cup`、`world_cup` 配置分档赛前宿敌宣言（决赛/半决赛/关键战根据对手与轮次确定性挑选，零 RNG 消耗），并在 `PreMatchBriefing` 中以专属横幅展示（附对手历史交锋战绩摘要，如「上次交手惜败，复仇之战！」）。

---

## 二、模块 B：永久成就奖杯殿堂 + 二周目天赋商店 + 赛季挑战词条

### 2.1 永久成就与青春勋章点数（`src/data/achievements.ts`）
- **24 项跨存档永久成就**，分为 4 大类（每项奖励 `10`–`40` 青春勋章点数）：
  - **绿茵荣誉（6 项）**：首胜纪念、学校联赛夺冠、城市赛夺冠、全国赛夺冠、世界赛制霸、单学年 15 胜。
  - **王牌养成（6 项）**：拥有 SSR 球员、球员满级（Lv.30）、掌握副位置、王牌潜能觉醒、举办 3 次合宿营、激活 ≥4 条战术连携。
  - **探索收集（6 项）**：通关全部 12 条探险路线、试炼塔登顶 5 层、试炼塔登顶 10 层、装备图鉴收集 18 件、装备图鉴全收集（27 件）、赢下寒暑假迷你交流杯。
  - **校园羁绊与经营（6 项）**：单女主羁绊满级、全员五女主羁绊 ≥ Lv.4、社团粉丝破 500、社团粉丝破 1500、名宿墙迎入名宿、完成至少 1 次毕业典礼。

### 2.2 8 项二周目开局天赋（`ngPlusPerks`）
- 玩家在标题页开启新游戏 / 继承新周目时，可用已获得的**总青春勋章点数**自由勾选激活（点数为可自由重配的“配额上限”，非一次性消耗，提升试错与复玩爽感）：
  1. `extra_funds`（启动基金，费用 20 点）：开局额外经费 `+¥8,000`。
  2. `extra_tp`（战术笔记，费用 20 点）：开局额外训练点 `+60 TP`。
  3. `starter_sr_gk`（门神特招，费用 35 点）：开局首发门将品质升为 `SR` 且门将/防守各 `+6`。
  4. `upkeep_cut`（精明后勤，费用 30 点）：校园设施维护费永久 `-20%`。
  5. `free_scout`（人脉球探，费用 35 点）：本局首次「校内海选」或「市级青训」球探免经费（0 元，仍需 1 AP 与人气门槛）。
  6. `academic_floor`（学霸氛围，费用 30 点）：全队初始学业 `+8`，每周考试判定额外 `+4` 学业加权。
  7. `fan_kickstart`（明星效应，费用 25 点）：开局自带 `200` 粉丝与 `20` 主场热度。
  8. `coach_discount`（名帅慕名，费用 30 点）：教练签约费与月薪永久 `-25%`。

### 2.3 4 项可选赛季挑战词条（`challengeModifiers`）
- 开局可自由勾选（0 点数门槛），叠加毕业评分倍率：
  1. `pure_academy`（纯血青训，毕业分 `×1.25`）：禁用球探特招中心（`canRunScout` 返回不可用），仅靠新生与赛后挖人建队。
  2. `iron_schedule`（高压魔鬼，毕业分 `×1.2`）：正式赛对手战力系数额外 `+0.08`。
  3. `tight_budget`（极限预算，毕业分 `×1.2`）：初始资金减半，基础周补贴 `-150`。
  4. `strict_exam`（重点名校，毕业分 `×1.15`）：考试及格红线 `+8`。

### 2.4 持久化与边界（`src/engine/achievementEngine.ts`）
- 跨存档存储键：`football-academy:achievements`（支持传入 `StorageLike` 便于纯单测）。
- `AchievementMeta`: `{ unlockedIds: string[]; bestScore: number; totalGraduations: number }`。
- `evaluateAchievements(state: GameState, meta: AchievementMeta)`：纯函数返回 `{ meta: AchievementMeta; newlyUnlocked: AchievementDefinition[]; totalPoints: number }`。
- `GameState` 新增可选字段（仅在非空或水合时保留规范值，空数组默认 `[]`）：
  - `activePerks?: string[]`
  - `challengeModifiers?: string[]`
  - `freeScoutUsed?: boolean`
- **零回归保障**：`createInitialGameState` 第 6 个可选参数 `options?: { perks?: string[]; challenges?: string[] }`，不传时 `activePerks: []`, `challengeModifiers: []`, `freeScoutUsed: false`，所有初始资金/TP/阵容/粉丝/维护费/对手倍率与旧版 100% 一致！

---

## 三、模块 C：梦幻 11 人阵容码跨校约战 + 一键导出分享海报 PNG

### 3.1 梦幻阵容码协议（`src/engine/squadShareEngine.ts`）
- **编码格式**：`FA1:<base64url(UTF-8 JSON)>`
- **载荷结构（`SharedSquadPayload`）**：
  - `v: 1`
  - `schoolName: string`（截断至 12 字）
  - `formation: FormationId`
  - `year: Grade`、`trophies: number`、`ovr: number`
  - `players`: 精确 11 名首发精简快照 `{ name, position, secondaryPosition?, quality, level, awakening?, traits, stats }`（所有属性强制 clamp 到 `1..130`、特技仅允许白名单且最多 3 个，防非法篡改）。
- **核心函数**：
  - `exportSquadCode(state: GameState): string`
  - `importSquadCode(code: string): SharedSquadPayload`（格式/前缀/JSON/11 人/字段校验，失败抛清晰中文错误）
  - `simulateDreamMatch(state: GameState, opponent: SharedSquadPayload, rng?: Rng): DreamMatchReport`：
    - **纯模拟不修改 `state`**（0 AP、0 资金、0 疲劳、不改赛程与战绩），基于我方当前首发有效属性（含装备/共鸣/副位置/觉醒/化学反应）与对方导入 11 人进行 90 分钟完整攻防模拟，返回双方比分、控球率、射门/射正、进球记录、本场 MVP 与胜负评语。

### 3.2 本地分享海报生成（`src/renderer/posterRenderer.ts`）
- `renderSquadPosterCanvas(state: GameState, mode: 'lineup' | 'graduation'): HTMLCanvasElement`
- 纯 Canvas 2D 生成 `1080 × 1520` 高清竖版战报海报：
  - 顶部校园绿茵渐变横幅：校名、版本 `v1.9`、学年周次/毕业典礼标题、难度与总评 OVR；
  - 中部半透明战术草坪：按 `formations[state.formation].slots` 绘制 11 名首发站位卡片（姓名、位置、品质色环、单人 OVR，使用 `playerName` 规范绝不泄露隐藏主角名）；
  - 底部荣誉区：奖杯墙、本季/历届金靴与 MVP、社团粉丝数与毕业评分（毕业模式展示竞技+情感双结局）；
- `downloadPosterPng(state: GameState, mode: 'lineup' | 'graduation')`：调用 `canvas.toDataURL('image/png')` 触发浏览器/WebView 下载。

### 3.3 UI 入口（`src/components/DreamMatchModal.tsx`）
- 从 `ScheduleModal` 顶部工具栏「梦幻切磋 & 海报」打开，同时在 `GraduationModal` 提供「导出毕业海报 PNG」按钮。
- 弹窗包含 2 个页签：
  1. **跨校阵容码约战**：一键复制我的阵容码 + 粘贴好友阵容码（内置 2 支官方示例传奇队快捷填入按钮，单人也能立刻体验！）→ 立即模拟跨校友谊赛并展示完整比分与技术统计。
  2. **荣耀海报导出**：实时预览缩略图 + 一键下载 PNG（支持「梦幻 11 人阵型卡」与「毕业荣誉战报」两种样式）。
