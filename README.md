# GIF Sticker · 动态表情包

**v1.1 默认输出透明底 GIF，保留文字白描边。** 已安装旧版请用新版 ZIP 中的 gif-sticker 文件夹更新原安装，再重启 Codex。

上传角色图，或只说一句想法。Codex 负责构思和生成，Node.js 与 FFmpeg 在本地选格、剪辑、固定字幕和检查成片。没有 npm 依赖。仓库不含账号、密钥或用户图片。

## 在新对话安装

将下句复制给有安装权限的 Codex。

> 请用 skill-installer 从 https://github.com/daolingz46-tech/gif-sticker 安装 skills/gif-sticker，运行其中 scripts/gif.cjs doctor 检查环境。

也可以下载 [Skill ZIP](https://github.com/daolingz46-tech/gif-sticker/releases/latest/download/gif-sticker.zip)，把解压得到的 gif-sticker 文件夹放到 ~/.codex/skills/（自定义 CODEX_HOME 时用其 skills 子目录）。确认文件路径为 ~/.codex/skills/gif-sticker/SKILL.md。重启 Codex 开新对话，输入 $gif-sticker 调用。只想在仓库里试用时，让 Codex 读取 [SKILL.md](skills/gif-sticker/SKILL.md) 执行即可。

需要 Node.js 18+ 和带 palettegen、paletteuse 的 FFmpeg、FFprobe，均加入 PATH。Windows 可用 winget 安装 OpenJS.NodeJS.LTS 和 Gyan.FFmpeg，macOS 可用 brew install node ffmpeg，Linux 用发行版包管理器安装。生图由所在会话提供，取决于账号、工具权限与额度。安装不转移生图权限。已有动作表可完全离线合成。

## 两条使用路径

| 输入 | 示例 | 首次交付 |
|---|---|---|
| 纯文字 | $gif-sticker 设计一只戴红围巾的小水獭，主题是周一上班，配字“我开工了” | 九个场景和编号，等你选一个 |
| 上传角色图 | $gif-sticker 让它疯狂敲键盘，保留底部原字 | 同一场景九个动作，合成循环 GIF |
| 上传现成动作表 | $gif-sticker 这张是连续动作表，按节奏合成 | 直接拆帧 |

纯文字通常需要两次生图。第一张九宫格用于选场景，第二张用于拆动作。角色参考图通常只需第二步。遇到缺帧、结构错乱或文字粘连，可能要局部修正。新会话要接着某个任务做，请附上任务目录或已选图片。

## 本地复现

在仓库根目录运行。自测自动生成色块素材，无需网络。

~~~sh
node test.cjs
node skills/gif-sticker/scripts/gif.cjs doctor
node skills/gif-sticker/scripts/gif.cjs pick scenes.png 5 chosen.png
node skills/gif-sticker/scripts/gif.cjs render poses.png skills/gif-sticker/plan.json result.gif
~~~

pick 和 render 分别需要场景图和动作表，均按行编号 1–9。默认计划为 448×448、2 秒、40 帧，包含重复停留帧。把 [计划](skills/gif-sticker/plan.json) 复制到素材目录再编辑。字幕、裁切、透明色和节拍参数见 [操作指南](skills/gif-sticker/SKILL.md)。字幕按静态横条添加，程序不会自动定位文字。默认自动去白底，保留封闭白色细节。原有透明字层可用 title.keepAlpha 直接保留。白底图用字形重建白描边，宽度由 title.stroke 控制。仅在需要实底时设 "transparent":false。检查每一帧字幕稳定后，仍要目视核对文字内容。

## 新会话验收

1. 空白对话输入上面的水獭示例，应停在九场景选择。回复“选 5”才生成动作表。
2. 另开对话上传角色图要求保字，检查是否直接制作，字幕没有变形或漏字。
3. 无生图工具时提供现成动作表，检查本地合成能独立完成。

## 已有白底 GIF 转透明

告诉 Codex “用 $gif-sticker 把这个白底 GIF 转透明，保留原字白边”。无需重新生图。手动运行时在 convert.json 填入固定字幕条起始行，例如 {"title":{"y":346,"stroke":8}}，无字用 {}。

~~~sh
node skills/gif-sticker/scripts/gif.cjs convert white.gif convert.json clear.gif
~~~

适用纯白背景和固定底部字幕。按 20 fps 重采样。GIF 只有全透明与不透明两种状态。对浅色字、与背景相连的白色角色，优先使用分离的透明素材。详见操作指南 D、E 节。
