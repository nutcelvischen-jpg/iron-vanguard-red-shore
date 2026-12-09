# 《鐵血先鋒：紅岸突圍》遊戲開發技術與學習手冊

這份手冊專門為你整理了這套 **16-bit 橫向捲軸動作射擊遊戲** 從「AI 生圖」到「可玩成品」背後的完整技術架構。讀完後，你可以對照每個檔案邊玩邊改參數，也可以隨時在對話裡叫我帶你一起擴充這個專案！

---

## 第 1 章：專案全貌與技術堆疊

要做一款像《魂斗羅》一樣爽快、流暢的 16-bit 橫向捲軸射擊遊戲，我們把系統拆成兩大階段：

1. **離線美術管線（Asset Pipeline）**：
   - 使用 **Google Flow (`Nano Banana 3`)** 生成原創像素風格美術圖（7 張原圖放在 `assets/raw/`）。
   - 使用 **Python + Pillow (`tools/process_sprites.py`)** 自動去背、消除紫邊、切割成標準尺寸的精靈圖表（Sprite Sheet），輸出至 `assets/processed/`。
2. **即時遊戲引擎（Runtime Engine）**：
   - 使用瀏覽器原生的 **HTML5 Canvas 2D + ES Modules (`src/*.js`) + Web Audio API (`src/audio.js`)**。
   - **完全零外部套件、零建置步驟（No Webpack / No npm install）**，只要用 `server.mjs` 提供靜態網頁就能立刻以 60 FPS 跑起來。

### 💡 如果未來想在本機 RTX 3090 接 Stable Diffusion 3 / ComfyUI 怎麼辦？
你的電腦配備 **RTX 3090**，且我們的架構刻意把「生圖」與「遊戲程式碼」解耦：
- 只要用 Stable Diffusion 3（例如 ComfyUI 搭配 ControlNet OpenPose 控制 2×4 動作格位）重新生出同樣 7 張圖（角色/敵人記得使用純亮洋紅 `#FF00FF` 背景），覆蓋放進 `assets/raw/`。
- 再執行一次：
  ```powershell
  python tools/process_sprites.py
  ```
- **一行遊戲引擎程式碼都不用改**，遊戲裡的腳色與場景就會全部自動換成你的 SD3 新美術！

---

## 第 2 章：AI 繪圖變成遊戲素材的秘密（Sprite Pipeline）

AI 生出來的是一整張 16:9 圖片，為什麼放進遊戲裡就能跑、跳、瞄準、甚至不擋住背景？關鍵全部寫在 `tools/process_sprites.py`：

1. **Chroma Key（洋紅色去背 `#FF00FF`）**：
   - 遊戲美術界經典做法：我們在 Prompt 要求背景必須是純亮洋紅色 `#FF00FF`，因為軍事角色常用的軍綠、海軍藍、橘紅火光裡**幾乎不會同時出現高紅＋高藍＋極低綠的純洋紅**。
   - `remove_magenta_bg()` 會從圖片四邊角落自動偵測實際洋紅 RGB，進行**邊界洪水填充（Flood Fill）**，確保角色衣服上的紅色（像是 Blaze 的紅戰甲或紅色炸藥桶）不會被誤刪。
2. **2-Pass 去紫邊（Fringe Despill）**：
   - AI 圖片存成 JPG 時邊緣會有壓縮混色，去背後容易留下一圈紫色毛邊。程式會掃描所有「緊鄰透明像素」的邊緣像素，把殘留的洋紅偏向中和掉。
3. **連通元件自動切圖（Connected Components + 備援谷底切割）**：
   - `connected_boxes()` 會在透明度遮罩上執行 BFS 廣度優先搜尋，把 8 個動作姿勢各別框出來，並把相距很近的碎塊（如飛起的槍管末端或飄動的頭帶）自動合併回同一隻角色。
   - 接著按「上排 4 個、下排 4 個」排序，分別對應：`0:站立, 1~3:跑步三幀, 4:朝上瞄準, 5:斜上瞄準, 6:趴下, 7:空中翻滾`。
4. **腳底置中對齊（Bottom-Center Alignment）**：
   - 每個姿勢原圖高矮不同（例如趴下很矮、朝上舉槍很高）。`normalize_cell()` 把每個動作放進統一的 `64×64` 格子，並把腳底全部對齊在 `y = 62`。這樣在遊戲裡切換跑步、站立、瞄準時，人物才不會忽上忽下漂浮！
5. **Debug Atlas 視覺化檢查**：
   - 管線每次跑完都會生成 `assets/processed/debug_atlas.png`，用棋盤格背景把每一個切出來的動作與編號畫出來，方便一眼檢查有沒有切歪或漏去背。

---

## 第 3 章：遊戲引擎核心概念（`src/main.js`）

任何即時動作遊戲的心臟都是 **Game Loop（遊戲主迴圈）**：

```text
requestAnimationFrame(gameLoop)
  ├── 計算 deltaTime（dt，兩幀之間經過的秒數，上限鎖在 0.05 秒避免切視窗暴衝）
  ├── input.update()        讀取鍵盤與手把狀態
  ├── updatePlaying(dt)     推進物理、攝影機、AI、子彈與碰撞判定
  └── renderPlayingScene()  依序畫出遠景 -> 中景 -> 地形 -> Boss -> 角色 -> 子彈 -> 特效 -> HUD
```

- **有限狀態機（FSM）**：`state.screen` 控制目前處於 `LOADING` → `TITLE` → `CHAR_SELECT` → `PLAYING` → `PAUSED` / `STAGE_CLEAR` / `GAME_OVER`，讓選單和實戰邏輯互不干擾。
- **視差捲軸（Parallax Scrolling）**：在 `renderParallaxLayer()` 中：
  - `bg_far_sky` 只跟著攝影機移動 `0.14×` 速度（遠處晚霞與島嶼慢慢飄過）。
  - `bg_mid_jungle` 移動 `0.44×` 速度（因為上方天空已去背透明，會自然疊在遠景前面！）。
  - 地面、橋梁與角色移動 `1.0×` 速度。三層速度差立刻營造出立體景深！

---

## 第 4 章：橫向捲軸動作手感秘訣

這類經典街機遊戲「玩起來像不像」通常取決於這 5 個細節（可在 `src/entities/player.js` 與 `src/config.js` 對照）：

1. **拋物線跳躍與可計算的關卡尺度**：
   - 我們設定跳躍初速 `jumpVelocity = -292 px/s`、重力 `gravity = 780 px/s²`。
   - 由物理公式算出最大跳躍高度 $\frac{292^2}{2 \times 780} \approx 54.6\text{ px}$、平地滯空水平距離 $\approx 88\text{ px}$。
   - 因此 `src/level1.js` 裡所有高低落差都控制在 `38~42 px`，爆破橋單節寬度控制在 `64 px`，保證玩家每一跳都爽快合理！
2. **8 方向向量瞄準**：
   - 依上下左右按鍵組合出 `(aimX, aimY)` 方向向量，斜角自動除以 $\sqrt{2}$（`0.7071`）正規化，確保斜射子彈跟水平子彈飛得一樣快！
3. **單向穿透平台（One-Way Platform）**：
   - 高台設定 `oneWay: true`，程式只檢查「上一幀腳底在平台上方、這一幀往下掉穿過平台表面」才停住，所以從下面往上跳可以直接穿過；想從高台下來時，按 `下 + 跳躍` 會啟動 `dropTimer = 0.16s` 暫時忽略腳下平台！
4. **經典爆破橋（Exploding Bridges）**：
   - `level1.js` 設置了兩座分段式鋼橋，當領先玩家踏上某一段橋面時，該段進入 `triggered` 狀態閃紅警報，0.28 秒後炸毀並從碰撞清單移除，逼著玩家邊開火邊向前衝刺！
5. **打擊感（Game Feel）**：
   - 敵人受擊時透過離屏 `tintCanvas`（`src/assets.js`）做 0.08 秒全白閃爍（Hit Flash）。
   - 炸藥桶或橋梁爆炸時觸發 `triggerShake()` 隨機微幅震動畫面 + 噴發粒子火花 + 漂浮 `+100` 得分字樣。

---

## 第 5 章：單人選角與雙人同螢幕合作（2P Co-op）設計

- **按鍵不打架（`src/input.js`）**：
  - 單人模式時，程式自動把 P1（`WASD + J/K`）與 P2（`方向鍵 + ,/.`）合併給 P1 使用，不管習慣左手或右手移動都能直接玩。
  - 切換成 **2 PLAYERS CO-OP** 後，兩組按鍵立即拆開獨立運作，且同時支援最多 2 支 USB/藍牙手把（Gamepad API）。
- **共用推進鏡頭與防掉隊**：
  - `camX` 跟隨領先玩家的 X 座標向右單向推進（遇到關底 Boss 時鎖死在 `BOSS_LOCK_X = 2570`），同時把兩位玩家的 X 座標限制在 `[camX + 14, camX + 466]` 內，避免其中一人被拋在螢幕外。
- **2P 借命復活（Borrow Life）**：
  - 當其中一人生命歸零進入 `eliminated` 狀態，只要還活著的隊友身上還有 2 條以上生命，陣亡方按一下「射擊鍵」即可向隊友借 1 條命從空中空降重返戰場！

---

## 第 6 章：程式寫出原創 16-bit 配樂（FM 合成器與離線 WAV 匯出）

我們完全沒有使用現成 MP3 或版權音樂，所有 5 首原創配樂（標題序曲、叢林突襲、頭目戰、勝利凱旋、戰敗曲）都是**用程式從零作曲並即時合成**的，結構分成「樂譜」與「合成引擎」兩層：

1. **MIDI 樂譜結構（`src/music_tracks.js`）**：
   - 每個聲道（`lead` 主旋律、`harmony` 和聲、`bass` 貝斯、`arp` 16 分音符琶音）都是由 MIDI 音符號碼組成的陣列，並用公式 $f = 440 \times 2^{(m-69)/12}$ 換算成實際赫茲頻率（例如 `69` = A4 = 440Hz）。
   - 用 `0` 代表休止符、`-1` 代表延音（Hold），讓程式自動計算長音要維持幾拍。
   - 鼓組（`kick`、`snare`、`hat`、`tom`）則用易讀的 16 字元字串（`.` 休止、`x` 輕擊、`X` 重拍、`C` 鈸＋大鼓）描述每個小節。
2. **2-Operator FM 合成與多聲道混音（`src/audio.js`）**：
   - 模仿 1990 年代 Sega Mega Drive (YM2612) 的經典做法：用一個調變振盪器（Modulator）去調變載波振盪器（Carrier）的頻率，搭配快速衰減的調變深度（Mod Index ADSR），就會產生非常有爆發力的**街機銅管主音（FM Brass Lead）**。
   - 搭配左聲道和聲、右聲道琶音、低通濾波鋸齒波貝斯、白雜訊鼓組、立體聲 `DelayNode` 回音與動態壓縮器（`DynamicsCompressorNode`），讓聲音飽滿不破音。
3. **Lookahead 精準節拍排程（Sample-Accurate Scheduling）**：
   - 瀏覽器的 `setInterval` 會有幾十毫秒的誤差，直接拿來播音樂節拍會抖動。`src/audio.js` 採用 **Lookahead Scheduler**：每 25ms 檢查一次，提前 `0.14` 秒把接下來要響的音符精準排進 Web Audio 硬體時鐘 `ctx.currentTime`，做到零漂移的專業級節拍！
4. **單一樂譜來源＋離線匯出 WAV（`tools/export_ost.py`）**：
   - 執行 `python tools/export_ost.py` 時，Python 會直接讀取 `src/music_tracks.js` 的同一份樂譜，用相同的 FM／鼓組數學波形離線渲染出 `44.1 kHz / 16-bit 立體聲` 的 `.wav` 原聲帶放到 `assets/music/`，讓你不開遊戲也能直接用播放器欣賞！
   - 如果你想自己改旋律，只要修改 `src/music_tracks.js` 裡的數字，重跑一次 `python tools/export_ost.py`，遊戲跟 WAV 檔就會同步更新。

---

## 第 7 章：互動學習任務清單（接下來你可以叫我陪你做的 5 個升級實驗）

學會架構之後，最快的進步方式就是動手改出你的個人特色！你可以直接複製下面任何一句話傳給我，我會邊解釋原理邊帶你改：

1. **🔧 實驗一：打造超狂自訂武器（入門 — 改 `src/config.js` 與 `src/entities/player.js`）**
   > 「幫我把散彈槍 `[S]` 改成一次射出 7 顆會追蹤敵人的導彈，或者把雷射 `[L]` 改成蓄力光束！」
2. **🎨 實驗二：用 Google Flow 或本機 RTX 3090 SD3 新增第 3 位角色或雪地關卡（美術管線實戰）**
   > 「教我在 Google Flow（或本機裝 ComfyUI + SD3）畫一張雪地迷彩突擊兵與雪地關卡背景，加進選角畫面裡！」
3. **💥 實驗三：強化關底 Boss 階段變化（AI 與狀態機練習 — 改 `src/entities/boss.js`）**
   > 「當紅岸堡壘核心血量低於 50% 時，讓它進入第二階段狂暴模式：召喚傘兵空降並發射旋轉彈幕！」
4. **🗺️ 實驗四：設計第二關「地下核武工廠」（關卡設計練習 — 複製擴充 `src/level1.js`）**
   > 「幫我設計第二關，有上下移動的電梯平台、雷射陷阱門，還有會移動的裝甲列車 Boss！」
5. **🏆 實驗五：加入本地最高分排行榜與難度選擇（瀏覽器儲存練習）**
   > 「幫我用 `localStorage` 製作街機風格的 3 字母高分排行榜（High Score Table），並加上簡單/困難模式！」
