# 9hz.xyz

9号站使用的 Flarum 扩展，为论坛首页提供内容流、发帖和回复体验增强功能并适配手机。

- GitHub：[https://github.com/9hz-xyz/flarum-9hz-xyz](https://github.com/9hz-xyz/flarum-9hz-xyz)
- 演示站：[9hz.xyz](https://9hz.xyz)

## 主要特色

- **首页内容流**：以卡片形式展示最新帖子和长文内容摘要，首页打开后直接进入适合阅读的内容流。
- **便捷发帖**：在首页提供内嵌发帖入口，自动选中 news 标签，并支持桌面端和移动端的发帖布局。
- **智能标题**：当发帖没有填写标题时，根据内容生成简洁标题；无法生成时使用讨论编号 id 作为备用标题。
- **数字 ID 讨论链接**：默认使用讨论 ID 生成链接，例如 `/d/123`，链接稳定且便于分享。可以在后台关闭此功能，恢复 Flarum 默认的标题 slug。
- **Markdown 表格**：将 Markdown 表格能力集成到扩展。
- **图片增强**：连续图片会自动整理为图片画廊，支持缩放查看、切换图片、图片说明。
- **未读提醒**：定期检查首页的新帖数量，并在页面中提示用户。
- **回复提醒**：讨论作者收到回复时可以获得站内通知。
- **视频嵌入** 打开帖子即可看到 YouTube 和 B 站的原生播放器，点击播放器内的播放键才播放。B 站支持 BV、AV 和 `?p=2` 等分 P 链接。短链接 `b23.tv`、其他平台和视频文件直链保持普通链接。
- YouTube 播放器单独使用 `strict-origin-when-cross-origin`，不改变论坛全局来源策略。视频发布者限制、地区限制或登录要求仍可能影响播放。

## 环境要求

- Flarum 2.1
- PHP 8.3 或更高版本

## 安装

在 Flarum 根目录执行：

```bash
composer require 9hz-xyz/flarum-9hz-xyz
php flarum migrate
php flarum assets:publish
php flarum cache:clear
```

随后登录 Flarum 后台，在扩展列表中启用 **9hz.xyz**。

## 升级

```bash
composer update 9hz-xyz/flarum-9hz-xyz
php flarum migrate
php flarum assets:publish
php flarum cache:clear
```

从 FoF Formatting 升级时，先执行上述迁移，再在 Flarum 后台停用 FoF Formatting。迁移会复制已有的格式化设置，并保留 9hz 原有的 Markdown 表格支持。原扩展的设置和帖子内容不变。请勿同时启用 9hz.xyz 和 FoF Formatting，否则可能导致帖子排版或视频嵌入冲突。

## 后台设置

在 Flarum 后台打开扩展到设置页，可配置：

- **使用数字 ID 作为讨论链接**：默认开启。开启后讨论链接使用数字 ID，关闭后使用 Flarum 默认的标题 slug。
- **新消息检查间隔（秒）**：控制首页新帖通知数量的检查频率，可设置为 5 到 3600 秒。

9hz.xyz 设置页提供六个格式化开关，分别控制图片直链、标点排版、HTML 实体、YouTube 和 B 站原生播放器、Markdown 表格和任务列表。新安装时默认开启播放器和表格。修改后请刷新已经打开的编辑页面。

## 依赖

本扩展使用 Flarum 2.1 自带的 s9e TextFormatter，无需额外安装 FoF Formatting。相关功能参考 FoF Formatting，保留其 [MIT 许可](LICENSE-fof-formatting.md)。

## 许可

本项目采用 [MIT License](LICENSE) 开源。Flarum 核心和第三方扩展仍遵循各自的开源许可。
