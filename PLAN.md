# 小馬過河／青蛙過街（`pg-rivercross`）— 遊戲規劃文檔

> **用途：** 本 repo 的遊戲權威規格——coding agent 改動前必讀：這個遊戲是什麼、規則、設計限制、優化方向。
> **整理方式：** 從本 repo 實作反向整理（2026-08-23）。**改玩法先改此檔再改碼**；本檔與程式碼衝突時，以「規則（§3）」描述的設計意圖為準回報差異。
> **上游契約：** [PG-GAME-AGENT-GUIDE.md](https://github.com/sampot/playgrounds/blob/main/docs/PG-GAME-AGENT-GUIDE.md)（唯一必讀；本檔不重複其全文）· 型錄條目 `playgrounds/catalog/entries/pg-rivercross.yaml`

> **命名現況（如實記錄）：** 型錄標題「小馬過河」；repo 內程式與 README 自稱 **`pg-frogcross`／青蛙過街**（Frogger 型過街過河），KV 鍵亦為 `pg-frogcross-best`。型錄 blurb「跳格子避移動障礙」與實作大致相符，但標題與內部命名不一致——待作者擇一統一（本檔以型錄 id 為準）。

## 1. 一句話

一格一跳過五線車陣、再踩木筏渡五道河水、集滿四個巢穴的節奏闖關——致敬經典「過街／過河」街機類型，非任一商業作品復刻。

## 2. 定案速覽

| 項 | 值 |
| --- | --- |
| catalog id / kind / series | `pg-rivercross` / `game` / `懷舊` |
| status | `listed` |
| 模式 | 單人無盡關卡制；3 命，命盡結束 |
| 盤面 | **13×13** 格 ×36px＝468×468；頂部四巢 `HOME_COLS=[1,4,7,10]` |
| 時限 | 首關 40s；之後每關／每次重生 `max(28, 42 − level)` 秒 |
| 素材 | Canvas 程序繪製；WebAudio 合成音效＋程序化 BGM；無圖檔 |
| 交付形 | 純 HTML＋CSS＋ESM JS；無 build；`vitest run` 測試（storage＋manifest） |

## 3. 完整規則（現行實作）

### 3.1 地形帶（`BASE_LANES`，row 0 頂部）

| rows | 地形 | 車/筏速度（px/s）與方向 | 長度（格） |
| --- | --- | --- | --- |
| 0 | 巢穴岸（homeBank） | — | — |
| 1–5 | 河（water） | +48 / −56 / +40 / −64 / +52 | 3 / 2 / 4 / 2 / 3 |
| 6 | 安全草坪 | — | — |
| 7–11 | 馬路（road） | −70 / +55 / −85 / +48 / −62 | 2 / 1 / 2 / 3 / 1 |
| 12 | 起點草皮 | — | — |

- 障礙生成：間距 `period=(gap+len)×36`（gap 各列 3.2/2.8/3.6/2.6/3.0 與 3.4/3.8/2.9/4.2/3.5）、數量 `ceil(468/period)+1`、初始相位 `(row×47)%100/100`（決定性、非隨機）。
- **關卡加速：** 全部車速×`1+(level−1)×0.12`。

### 3.2 跳躍與乘筏

- 一跳一格（方向鍵/WASD/滑動≥24px/十字鍵）；跳躍冷卻 0.14s、入巢 0.2s。出界跳無效。
- 河面必須踩在木筏上（判定半徑半寬 −8% cell，取最近者並吸附）；站上後隨筆漂流（px 隨筆速移動、col 重算）；漂出 [0,468] 即死。
- 無敵幀：開局 0.35s、入巢重生 0.4s、死亡重生 0.85s；無敵中不判死但照常被沖。

### 3.3 生死與計分

- 死因四種：撞車（碰撞半寬 `w/2−2` ＋蛙半徑 `36×0.28`）、落水、漂出畫面、時間到。扣 1 命退起點；3 命盡結束並結算。
- 得分：抵達新最遠列每列 +10；入空巢 `+50+floor(剩時×2)`（已占巢/樹參彈回不扣）；四巢全滿過關 `+200+level×50` 進下一關（巢重置）。

## 4. 操作與畫面

| 輸入 | 動作 |
| --- | --- |
| 方向鍵／WASD（按住 0.16s 連跳） | 一格一跳 |
| 畫面滑動（≥24px）／下方十字鍵 | 跳躍 |
| 出發／下一關／再來一局 | 流程推進；Space/Enter 同效 |
| 聲音鈕 | 音效＋BGM 開/關（僅記憶體，未持久化） |

- HUD 五欄：分數、生命 ♥♡、關卡、最佳、聲音鈕；狀態列播報訊息。
- Canvas：馬路虛線車（含車頭燈朝向）、河水波紋、木筏木紋、巢穴（完成後青蛙入座）、底部時間條（<25% 轉紅）。跟隨深色模式換 CSS 變數。
- Mobile-first：十字鍵實體可按；禁原生對話框。

## 5. 持久化（KV 權威）

| key | 內容 | 讀寫時機 |
| --- | --- | --- |
| `pg-frogcross-best` | JSON `{ score: 最高分, level: 對應關卡 }` | 破紀錄當下經 `storage.js` 寫入；啟動讀回刷新 |

- **`storage.js` 契約（本作的持久化層）：** 以宿主注入的 `window.PG.kv` 為權威（先 await `PG.ready`）；KV 失敗或缺席時退化到 localStorage 快取；所有 API never reject。與其他系列作直接 fetch `/api/kv/{key}` 不同路徑但同一 KV 存儲。
- 已用 `pg-frogcross-` 前綴，無跨遊戲撞鍵問題。
- **本 repo 無 functions.js**（已移除；`sam-manifest.json` 不列出，且有測試斷言其缺席）。音效/BGM 開關未持久化。

## 6. 美術／音效／署名

- 無外部素材：地形、車、筏、蛙全由 canvas 程序繪製；音樂音效全部 WebAudio 合成（`audio.js`，master 0.26）：
  - **BGM**：16 步循環（8 分音符）原創 C 調進行——BASS/LEAD 音序＋四組 PAD 和弦＋正弦 kick／雜波 buffer hi-hat；排程 lookahead 0.3s。BPM 隨關卡 `108+(level−1)×6`、上限 148；勝利不停 BGM、失敗淡出停止。
  - **SFX**：start/hop/home/splash/crunch/level/lose 七種振盪器音色；hop 帶隨機音高微變。
- 若未來加入素材：拷進 `assets/`、更新 `ATTRIBUTION.md`（CC0 也須署名）、同步 `sam-manifest.json` files。

## 7. 測試（`npx vitest run`）

現有覆蓋（`tests/storage.test.js`，5 例）：KV round-trip JSON、空值預設 `{score:0,level:1}`、KV 掛掉退化 LS 讀寫、manifest version/rev 完整性、**manifest 不含 functions.js 且所列檔案皆存在**。

缺口與最小必測建議（`game.js` 的 `FrogcrossGame` 可決定性驅動）：`_rebuildHazards` 相位/速度公式、撞車判定邊界（half−2 與 r=10.08）、乘筏吸附與漂流出界、時間歸零死亡、入巢得分與過關加分、furthestRow 只加一次。改物理或計分前先補上述失敗測試。

## 8. 硬約束（不可違反）

1. 僅 HTML＋CSS＋ESM JS；**無 build**、不入庫 `node_modules`（僅允許本地 `.vite` 快取）、不安套件；工具一律 `npx <pkg>` 臨時執行。
2. 禁瀏覽器原生 `alert`／`confirm`／`prompt`；確認一律頁內 UI。
3. Mobile-first：滑動＋十字鍵皆可用、主操作不可 hover-only。
4. 成績以 `storage.js`（PG.kv 權威、LS 退化快取）為唯一持久化路徑；新增存檔一律走它，不得繞過另寫裸 localStorage 權威。
5. 不自行載入 `sdk.js`；宿主注入 `window.PG`（`storage.js` 等 `PG.ready`）。vanilla canvas 即可。
6. 改動可執行邏輯前先寫失敗測試（TDD）。
7. 檔案清單變動須同步 `sam-manifest.json`（tests 明確守門：不列不存在檔案）。
8. BGM/SFX 皆為原創合成；禁止引入任何外部取樣或商業旋律。

## 9. 優化建議（可玩性與樂趣）

依優先級；實作前先在此登記並補測試。原則：強化節奏感與關卡曲線，不改變「一格一跳、避動障礙」的核心認同。

**高優先**

1. **引擎測試補齊**（§7 清單）：hazards 公式與碰撞是手感根基，也是調難度的安全網。
2. **難度曲線再平衡**：第 1 關即五線全開偏陡；改為前兩關河道減一（row 5 改草皮）或車速 ×0.8 起步，讓新手能撐到體會「跟筏」樂趣。
3. **視覺焦點回饋**：即將進站的巢穴呼吸發光、時間 <10s 時 BGM 加速已在做（bpm 函式存在）但畫面無提示——補 HUD 閃爍把壓力傳導出來。

**中優先**

4. **烏龜／潛水筏變體**：部分木筏週性下沉（Frogger 經典），高關卡出現；只動 hazards 層即可，深度立刻不同。
5. **每關地圖變化**：rows 7–11 的 dir/speed/len 表抽成 per-level 變體表（如奇偶關鏡像），打破「每關只是加速」的單調感。
6. **分數浮字與連續前進獎勵**：一口氣連跳多列給 combo 浮字（+10→+15…），鼓勵大膽推進而非龜安全島。

**低優先**

7. **音量分離**：BGM/SFX 各自 gain 滑桿（現行單開關），並持久化偏好到 KV。
8. **命名統一收尾**：擇一（目錄 id 或 frogcross）貫穿 README、KV 鍵與型錄標題，避免未來遷移成本（見檔頭現況注記）。
