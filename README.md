<p align="center"><img src="docs/assets/hero.svg" alt="PageNest · 栖页 — 为长文留出阅读的空间" width="100%"></p>

<p align="center"><strong>面向技术笔记、专题与长文阅读的独立 WordPress 主题。</strong><br>A reading-focused WordPress theme for technical notes and thoughtful writing.</p>

<p align="center">
  <img alt="WordPress 6.0+" src="https://img.shields.io/badge/WordPress-6.0%2B-21759b">
  <img alt="PHP 8.0+" src="https://img.shields.io/badge/PHP-8.0%2B-777bb4">
  <a href="LICENSE"><img alt="GPL-2.0-or-later" src="https://img.shields.io/badge/license-GPL--2.0--or--later-52796f"></a>
</p>

<p align="center"><a href="#开始使用">开始使用</a> · <a href="docs/SHOWCASE.md">效果与设计</a> · <a href="docs/index.md">文档</a> · <a href="docs/USAGE.md">安装指南</a> · <a href="CHANGELOG.md">更新记录</a></p>

> **PageNest 1.8.17** 横屏或在平板上读长文时，可从页头打开目录。跳到另一节后，用 “回到跳转前” 接着读。在窄屏手机上，点目录跳到分步教程中的小节时，标题会为上方的步骤栏留出空间。[阅读指南](docs/USAGE.md#阅读与评论) · [安装指南](docs/USAGE.md#安装与首次启用) · [更新记录](CHANGELOG.md#1817)
>
> **PageNest 1.8.17** On tablets and short landscape screens, open **Contents** in the header and use **Back to reading** to pick up where you left off. On narrow phones, section headings inside a step leave room for the step controls when you jump from Contents. [Reading tools in English](docs/USAGE.md#reading-tools) · [Installation](docs/USAGE.md#installation)

Companion 提供统一系列目录关系，阅读侧栏显示明确的目录入口；已有章节顶部返回入口时保留其位置。

## 为内容组织，也为持续阅读

PageNest 把首页专题、文章目录和阅读设置放在同一套克制的界面中。站长用 WordPress 原生自定义器组织内容；读者按自己的节奏浏览专题、定位章节、调整正文的字号与宽度。

主题无需父主题，也不要求安装 Companion。已有文章、菜单和媒体仍由 WordPress 管理，启用主题不会导入演示内容。

## 实际效果

![PageNest 合成演示首页](docs/assets/home-light.png)

_合成内容的首页预览。更多阅读界面、明暗模式与设计说明见[效果与设计](docs/SHOWCASE.md)；演示图片不随安装自动导入。_

## 你能用它做什么

- **组织一个有入口的首页。** 设置介绍、专题、作者与精选内容，选择卡片或紧凑列表；未配置的模块自然留空。
- **读长文时知道自己在哪里。** 分层目录显示当前位置，分支可折叠，手机目录默认收起；没有小标题时仍能跳至正文。
- **让阅读适合当前设备。** 响应式页面、本机字号与正文宽度设置、暖纸和深色正文配色；偏好保存在当前浏览器。
- **建立自己的视觉。** 配色、字体尺寸、行高、间距和宽度集中配置；区块编辑器正文预览沿用相同视觉设置。
- **帮助读者发现下一篇。** 分类归档、搜索摘要与排序、相关文章和 WordPress RSS；搭配 Companion 可获得系列筛选与公开工具建议。
- **保留完整的站点外观。** 文章、页面、搜索、404、原生评论、密码文章、登录背景、导航与页脚都有对应模板或设置。

**1.3.0 已提供：** 全站浅色／深色／跟随系统，以及文章、专题、工具的独立布局预设；逐篇覆盖只改变展示。相关操作见[使用指南](docs/USAGE.md#全站明暗与页面布局)。

**1.8.0 新增：** 阅读偏好可通过版本化页面协议接收扩展提供的临时账号设置；主题自身不联网，本机值保持独立。配合 Companion 1.12.0 可由读者单独同意同步字号、宽度与阅读配色。见[使用说明](docs/USAGE.md#临时账号偏好)。

## 开始使用

需要 **WordPress 6.0+、PHP 8.0+**。

1. 在仓库的 **Releases** 查看可用版本。1.8.17 的主题安装包名为 `pagenest-1.8.17.zip`。
2. 在后台 **外观 → 主题 → 安装主题 → 上传主题** 安装并启用。
3. 在 **外观 → 菜单** 分配 “全站主导航”，在 “站点身份” 设置标题与 Logo。
4. 打开 **外观 → PageNest**，进入自定义器配置首页、专题、作者与视觉，预览后发布设置。

请选择发行安装包；GitHub 的 Source code ZIP 用于查看源码。图片由使用者自行上传并确认使用权。完整设置、升级和阅读行为见[使用指南](docs/USAGE.md)。

## PageNest 与 Companion 如何搭配

| 组件                   | 主要职责                                                             | 是否必需               |
| ---------------------- | -------------------------------------------------------------------- | ---------------------- |
| **PageNest**           | 首页、模板、目录、视觉、阅读偏好与布局                               | 可独立使用             |
| **PageNest Companion** | 段落评论、章节导航、点赞，以及可选的搜索、分享、账号、导览与媒体功能 | 按需安装和启用         |
| **独立扩展**           | 经验政策、具体工具或其他业务实现                                     | 按需接入，不随主题提供 |

主题提供外观与扩展位置；Companion 管理功能、数据和权限。更换主题时，互动数据仍由插件维护。

## 文档与参与

从[文档导航](docs/index.md)按目标查找：

- [使用指南](docs/USAGE.md)：安装、首页编排、阅读设置、明暗、布局与升级。
- [效果与设计](docs/SHOWCASE.md)：真实合成站截图、设计取舍及功能范围。
- [扩展接口](docs/EXTENDING.md)：设置键、视觉变量与阅读布局接入。
- [贡献指南](CONTRIBUTING.md)：本地开发、格式和检查。
- [发行指南与问题反馈](docs/RELEASING.md)：CI、安装包、Release 和反馈所需信息。

采用 **[GPL-2.0-or-later](LICENSE)**。代码与随附合成演示图版权归 PageNest Contributors（2026）所有；使用者上传的站点图片与媒体不随主题分发。

### 工具栏图标资源

随附图标源自 WordPress 7.1.4 的 Dashicons，沿用 GPL-2.0-or-later 许可。

登录后显示前台工具栏时，主题在样式中内嵌 14 个常用字形和行高度量所需的空格。菜单用到其他 328 个字形时，浏览器才请求完整字体。主题核对文件摘要后优先使用 WordPress 核心 WOFF2，依次以主题 WOFF 和核心 TTF 作为后备。核心字体使用 WordPress 提供的地址，主题资源跟随主题目录。

只有原生压缩样式 URL 与已核验的 WordPress 7.1.4 CSS 摘要同时匹配时才启用这套样式。核心样式变动、调试模式或第三方替换时沿用原样式。

普通构建、安装与资源校验不依赖本仓库外的 WordPress 或 FontTools。维护者可运行 `python3 tools/toolbar-icons.py` 校验已生成资源；一次性更新使用安装了 FontTools 和 Brotli 的 Python 执行 `python3 tools/toolbar-icons.py --update /path/to/wordpress`。更新入口从指定核心 CSS 提取完整 WOFF 和全部类声明，从 `admin-bar.css` 提取码点，核对核心 WOFF2 的字形、轮廓与尺寸，并复制 EOT/TTF。核心摘要或工具栏字形数变化会停止，需先审查后更新脚本固定值。提交新的内容哈希资源时保留旧资源供既有页面读取，不修改核心文件。
