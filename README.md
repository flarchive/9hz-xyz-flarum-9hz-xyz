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
- **YouTube 播放优化**：使用 `www.youtube.com` 播放地址时，减少嵌入视频在部分环境下的限制。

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

## 后台设置

在 Flarum 后台打开扩展到设置页，可配置：

- **使用数字 ID 作为讨论链接**：默认开启。开启后讨论链接使用数字 ID，关闭后使用 Flarum 默认的标题 slug。
- **新消息检查间隔（秒）**：控制首页新帖通知数量的检查频率，可设置为 5 到 3600 秒。

## 依赖

本扩展支持 Flarum 2.1，并可与 FoF Formatting 配合使用。Markdown 表格和数字 ID slug 已直接集成，无需再安装对应的独立扩展。

## 许可

本项目采用 [MIT License](LICENSE) 开源。Flarum 核心和第三方扩展仍遵循各自的开源许可。
