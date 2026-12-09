# IRON VANGUARD: RED SHORE（鐵血先鋒：紅岸突圍）

一款向經典 16-bit 復古橫向捲軸動作射擊街機致敬的 **100% 原創 IP** 單關完整版遊戲，所有遊戲美術皆透過 **Google Flow（`Nano Banana 3`）** 生成，並以 **Python Pillow** 自動去背與對齊後，由 **HTML5 Canvas + ES Modules + Web Audio API** 零外部依賴引擎驅動。

- **線上直接試玩（Live Demo）**：https://nutcelvischen-jpg.github.io/iron-vanguard-red-shore/
- **內含可重用 AI Agent Skill**：[skills/retro-run-and-gun-game/SKILL.md](./skills/retro-run-and-gun-game/SKILL.md)（可讓其他人的 AI Agent 直接接手學會整套 AI 生圖＋去背切圖＋HTML5 街機引擎＋程式配樂流程）

---

## 將本專案作為 Agent Skill 使用（AI Agent Skill）

本倉庫遵循開放式 `SKILL.md` 規範，將完整的「AI 美術生成 → Pillow 自動去背切格 → HTML5 1P/2P 街機引擎 → Web Audio FM 程式配樂」流程封裝於 `skills/retro-run-and-gun-game/`：

- **Antigravity / Claude Code / Codex / Gemini CLI**：可直接執行 `npx skills add nutcelvischen-jpg/iron-vanguard-red-shore`，或將 `skills/retro-run-and-gun-game/` 複製到您的 `.agents/skills/` / 全域技能目錄。
- **內容包含**：
  - `SKILL.md`：分階段執行藍圖與驗證清單
  - `references/prompts.md`：Google Flow（`Nano Banana 3`）與本機 Stable Diffusion 3 通用像素美術 Prompt 模板
  - `references/architecture.md`：物理尺度計算、單向穿透平台、2P 共用鏡頭與 FM 合成技術規格
  - `scripts/process_sprites.py` 與 `scripts/export_ost.py`：支援 `--root` 的可移植自動化工具

---

## 快速啟動

1. **方式 A（Windows 一鍵啟動）**：雙擊專案根目錄的 `start_game.bat`，會自動啟動本機伺服器並開啟瀏覽器。
2. **方式 B（指令列啟動）**：
   ```bash
   node server.mjs
   ```
   接著在瀏覽器開啟：`http://localhost:8080`

---

## 操作方式

### 單人模式（1 PLAYER — 可選角）
- 可選擇 **VIPER（雷隼・凱爾）** 或 **BLAZE（烈焰・雷恩）** 出擊。
- **兩組按鍵皆可使用**：
  - 移動 / 8 向瞄準 / 趴下：`W A S D` 或 `方向鍵 ↑ ← ↓ →`
  - 射擊：`J` / `F` / `Z` / `,`
  - 跳躍：`K` / `G` / `X` / `.`

### 雙人合作模式（2 PLAYERS CO-OP）
| 玩家 | 角色 | 移動 / 8向瞄準 | 射擊 | 跳躍 |
| :--- | :--- | :--- | :--- | :--- |
| **P1** | **VIPER（藍）** | `W A S D` | `J` / `F` | `K` / `G` |
| **P2** | **BLAZE（紅）** | `↑ ← ↓ →` | `,` / `I` / `Numpad 1` | `.` / `O` / `Numpad 2` |

> 亦支援 HTML5 **Gamepad 手把**（接上 1~2 支手把即可直接遊玩）。

### 進階技巧與系統快捷鍵
- **向下穿透高台**：站在高台時按住 `下` + `跳躍` 可往下跳至下層地面。
- **趴下閃避**：站在地面按住 `下`（不按左右）即可趴低身軀並貼地射擊。
- **2P 借命復活**：雙人模式中若其中一人陣亡，只要隊友還有 2 條以上生命，陣亡方按 **射擊鍵** 即可向隊友借一條命重新空降！
- **系統鍵**：`B` 音樂（BGM）開關、`T` 切換試聽 5 首原創配樂、`P` 暫停（音樂自動壓低音量）、`M` 音效（SFX）靜音、`C` 復古 CRT 掃描線開關。

---

## 武器強化膠囊

擊落飛過畫面上空的紅色飛翼膠囊，接取掉落的字母道具即可升級主武器：
- **`[M]` MACHINE GUN**：按住連發的高速機槍彈。
- **`[S]` SPREAD SHOT**：經典 5 方向扇形擴散能量彈，清場首選。
- **`[R]` RAPID BOOST**：大幅提升彈速與單發穿透火力。
- **`[L]` LASER BEAM**：高傷害貫穿雷射束，可一次貫穿多名敵人。

---

## 原創遊戲原聲帶（Programmatic 16-Bit OST）

所有配樂皆由程式透過 **2-Operator FM 合成 + 多聲道 Web Audio API** 撰寫演出，亦可匯出成獨立立體聲 WAV 音檔（`assets/music/`）：
- `01_red_shore_overture.wav` — **TITLE**：紅岸序曲（126 BPM・D 小調進行曲）
- `02_jungle_assault.wav` — **STAGE 1**：叢林突襲（144 BPM・E 小調雙段式戰鬥主旋律）
- `03_iron_citadel_boss.wav` — **BOSS**：鋼鐵堡壘（160 BPM・雙踩重金屬頭目戰）
- 遊戲內另含 **VICTORY（任務完成凱旋曲）** 與 **GAME OVER（突圍失敗終止曲）**；隨時按 `T` 或點擊上方 `♪ OST` 按鈕即可即時切換試聽！

重新匯出 WAV 原聲帶指令：
```bash
python tools/export_ost.py
```

---

## 專案結構

```text
iron-vanguard-red-shore/
├── skills/
│   └── retro-run-and-gun-game/   # 可重用 Agent Skill（給其他 AI Agent 直接學習整套做法）
│       ├── SKILL.md
│       ├── references/           # prompts.md 與 architecture.md
│       └── scripts/              # 可移植版 process_sprites.py 與 export_ost.py
├── assets/
│   ├── raw/                  # Google Flow (Nano Banana 3) 生成的原始素材
│   ├── processed/            # Pillow 去背與格位對齊後的遊戲圖檔 + debug_atlas.png
│   └── music/                # export_ost.py 匯出的 44.1kHz 立體聲 WAV 原聲帶
├── tools/
│   ├── process_sprites.py    # 自動去背、去紫邊、切格與對齊腳底的 Python 工具
│   └── export_ost.py         # 讀取樂譜並離線渲染立體聲 WAV 原聲帶的 Python 工具
├── src/
│   ├── config.js             # 物理參數、武器數值、按鍵設定
│   ├── assets.js             # 圖片預載與受擊閃白繪製器
│   ├── input.js              # 鍵盤與手把狀態機
│   ├── music_tracks.js       # 5 首原創配樂多軌 MIDI 樂譜資料（唯一樂譜來源）
│   ├── audio.js              # Web Audio API 16-bit FM 多聲道合成器與精準排程器
│   ├── level1.js             # 第一關地形、雙爆破橋梁、敵軍配置與觸發點
│   ├── entities/             # Player / Enemy / Boss / Projectile / Particle
│   ├── ui/                   # HUD 與標題/選角/結算畫面
│   └── main.js               # 遊戲主迴圈、視差捲軸與碰撞判定
├── index.html / style.css    # 街機外框與 Canvas 容器
├── server.mjs                # 零依賴 Node 靜態伺服器
├── start_game.bat            # Windows 一鍵啟動腳本
└── LEARNING_GUIDE.md         # 本專案完整技術教學與互動學習手冊
```
