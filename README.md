# 阿米娅 · CooPanion 装扮

![阿米娅](thumbs/amiya.png)

从 `阿米娅.psd` 拆分的 CooPanion 桌宠装扮。21 组表情，一对会随动作摆动的兔耳；会走、跑、坐、睡、飞、爬窗、倒提、招手、跳舞。

> **非商业同人作品。** 只发布位图等运行时素材，**不发布 PSD 源文件**。详见 [LICENSE](LICENSE) 与 [NOTICE.md](NOTICE.md)。

## 安装

**方式一：下载 Release 压缩包**

1. 下载 `Amiya-CooPanion-v1.0.0.zip`，解压后得到 `amiya` 文件夹。
2. 把 `amiya` 文件夹放进
   `CooPanion\data\home\companion\data\figures\amiya\`。
3. 重启 CooPanion（或在「装扮 → 形象」里重新选一次）。
4. 在「装扮 → 形象」选择「阿米娅」。

**方式二：git clone**

```bash
git clone https://github.com/Haku-Momosushi/coopanion-pet-Amiya.git amiya
```

把克隆出来的 `amiya` 文件夹放进 `figures/` 下，再重启 CooPanion。

> 仓库根目录就是装扮本体；不要把它放进 `figures/amiya/amiya/`。

## 表情（21 组）

`neutral` `happy` `wink` `love` `shy` `surprised` `angry` `sad` `sleepy` `thinking`
`smug` `pout` `worried` `determined` `flustered` `scared` `excited` `cry` `confused` `yandere` `expect`

- **yandere** 会把 `yandere_face_shadow` 以**正片叠底**压在脸上（只在病娇时出现），并让瞳孔缩成红色细线；其他表情不会调用这个图层。触发概率比其他日常表情略低。
- **expect** 会从脸侧弹出 5 颗金色小星星。
- **thinking** 的原画组与 neutral 几乎相同，用眉毛、歪头和头顶的思考圈来表达；不是另一套眼睛。
- **cry** 的眼泪由运行时绘制（原画没有单独泪层），**sad** 用掉落泪滴。
- **happy / sleep / cry** 的闭眼是画出来的，不再叠加眨眼。

## 动作

走、跑、坐、睡、悬停 / 飞行、爬窗 / 抱窗 / 翻窗、倒提（整只翻转）、招手、鞠躬、发抖、跳舞、游泳等；**没有花屏消失 / glitch**，也没有群蝠和红雾。

- **坐下**：切换到 PSD 的 `body_sit` 坐姿下半身，站姿的 `body_stand` 与两条腿交叉淡出；上身、外套、手臂继续沿用站姿部件。
- **倒提**：由 CooPanion 的 `footHold` 触发，整个身体绕中心翻转 180°，兔耳和长发跟着垂下来。
- **爬窗**：近侧手抬起抓框，远侧手落到身体后方（被身体挡住是正常的）；近手在 `sidelocks_L` 之上，不会给两只手都套脸前层级。
- **招手**：靠近观众一侧的手臂抬起，手停在脸侧；近手层级在 `sidelocks_L` 之上，不会被鬓发遮住。

## 人格

`persona/CONSTITUTION.amiya.md` 是阿米娅的人格提示词：天真、认真可靠、温柔、关心并依赖「博士」。

使用：把它复制到 CooPanion 工作区的 `CONSTITUTION.md`，再开一个新的 session。只替换文件、不换 session，旧会话仍会带着旧人格前缀。完整说明见 [`persona/README.md`](persona/README.md)。

## 兔耳

`rabbitear_L` / `rabbitear_R` 是两根独立的长耳：

- 各自绕耳根旋转，并带第二段弹簧做耳尖的回弹；
- 点击任意一只耳朵，只有被点的那只快速抖动几下；按住拖动不会进入耳朵拖拽；
- 跑步、飞行、爬窗时向后倒，头转动时滞后一拍；
- 耳根枢轴固定在头皮上，耳朵的层级按原 PSD 保持（右耳在后发后、左耳在侧发前），动作时不会从头上脱开。

## 文件

| 文件 | 作用 |
| --- | --- |
| `figure.json` | 清单：id `amiya`、21 表情 + 动作、方案 / 预设 |
| `figure.js` | 骨骼、表情绘制、兔耳物理、坐下切换、expect 星星 |
| `model.json` | 骨架、26 个部件、21 组表情坐标 |
| `tex/` | 身体部件贴图（PNG） |
| `feat/expr/` | 21 组表情层（PNG） |
| `thumbs/amiya.png` | 缩略图 |
| `图层检查报告.md` | 素材审计：21 组表情、身体层、兔耳、病娇阴影与缺口说明 |
| `docs/制作规范与踩坑记录.md` | 图层顺序、安装前预览、body_preview 真实链路三条硬性规范 |
| `persona/CONSTITUTION.amiya.md` | 阿米娅人格提示词（称呼用户“博士”） |
| `body.js` `rig.js` `perch-physics.js` `climb-physics.js` `window-edges.js` | 复用 CooPanion 运行时（见 [NOTICE.md](NOTICE.md)） |

本仓库不包含 `阿米娅.psd`、`*.psb` 等分层源文件。

## 备注

- 画布 2000×2300；头身比沿用阿米娅 PSD：`S=0.1364`、`X0=1004.5`、`FEET=2176`。
- 兔耳尖到 y=-36.3，所以 `view` 从 y=-40 开始，画布比 280 高 40 个单位；`extent` 也包含耳朵。
- `think` 组是 neutral 的复制件，已用眉毛 / 头 / 思考圈补足；如要真正的“思考眼”，需要再补一张眼睛 / 嘴的原画。
- yandere 的脸部阴影在原 PSD 里是硬边、较深的形状；运行时按正片叠底直接使用。若觉得压得太重，可把 `figure.js` 里 `st.alpha.yandereShadow` 的系数从 `1` 调到 `0.6`～`0.8`。
- 没有单独的左鬓角层；左侧在 `sidelocks_L` / `hair_L_1` 里。
- `arm_L` 是靠近观众的手（画面左），`arm_R` 是远处的手（画面右）；近手用画面左肩的枢轴，远手在画面右肩。
- `sidelocks_R` 的层级压在 `face` 之下、后发辫之上，不再浮在脸上；行走/爬窗时它仍会跟着头摆动。
- `yandere_face_shadow` 是羽化过的正片叠底阴影，运行时只有病娇表情把它的 alpha 拉到 1。

## 更新日志

### v1.0.0

- 首版：21 组表情、兔耳弹簧、正片叠底病娇阴影、expect 星星、坐下换身、倒提、爬窗、招手、跳舞。
- 兔耳点击：左/右耳独立命中区，只抖被点的那只；右耳补了窗口可交互命中圆。
- 问号 / 感叹号改为亮黄色加深色描边，位置靠近头部；expect 星星拉近脸侧。
- 爬窗近手使用 `-105°` 与独立平移补偿，脚蹬竖向窗口。
- 双脚图层顺序按 PSD 校正：`leg_stand_L` 在上、`leg_stand_R` 在下。
- 加入阿米娅人格提示词，称呼用户「博士」。
- 不含 glitch。

## 版权与许可

- 角色 **阿米娅** 及《明日方舟》世界观：© Hypergryph / Studio Montagne。
- 美术素材：用户提供的同人拆分，仅限**非商业**使用，**不提供 PSD 源文件**。
- 运行时脚本（`body.js`、`rig.js`、`perch-physics.js`、`climb-physics.js`、`window-edges.js`）版权归 CooPanion，遵循宿主程序许可。

完整条款见 [LICENSE](LICENSE)。
