# 参与开发

请先通过 Issue 描述问题、复现步骤或改进建议；提交修改时说明对使用者的影响及验证结果。本地开发与打包需要 Git 工作副本；本地开发工具不属于 WordPress 安装要求。

## 本地环境与检查

```sh
npm ci --ignore-scripts
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
npm run format
npm run format:check
npm test
npx playwright install --only-shell chromium
npm run test:frontend
npx playwright install --with-deps webkit
npm run test:reader-ux-webkit
npm run package
npm run package:check
```

PHP 使用 4 空格和 PER-CS 式括号规则，JS/CSS/JSON/YAML 使用 2 空格，目标 100 列。仓库中的 Markdown 文档由格式命令补齐中英文/数字间空格，同时保留代码块、行内代码和链接地址。

修改 `assets/` 中的原始 CSS/JS 后运行 `npm run build`。格式命令也会构建。新增入口时在 `build-assets.py` 的资源清单中登记一次。构建会压缩 CSS 空白，按输出内容生成文件名。用 `python3 build-assets.py --check` 核对生成文件和清单。部署时先上传新资源，最后更新 `assets/manifest.php`。旧页面可能仍会引用旧文件。

## 阅读与导航检查

修改 `assets/native-code.css` 或 `assets/native-code.js` 后，按上面的资源流程重新构建并核对 `native_code_css` 和 `native_code_js`。折行标签使用脚本标签上的 `data-pagenest-wrap-code`，修改译文后运行 `npm run i18n`。以下检查覆盖资源范围、首页与月份跳转、搜索条件、放大文字和原生代码。PHP 页面测试使用合成内容。

```sh
php tests/asset-scope.php
php tests/archive-months.php
php tests/home-latest.php
php tests/discovery-filters.php
npm run test:frontend -- native-code archive-navigation home-latest header-accessibility
npm run test:frontend -- toc-find reading-navigation reading-return teaching-reading
npm run test:frontend -- home-compact archive-return reading-references reading-tables code-focus
```

目录查找检查覆盖标题数量门槛、折叠分支、输入法、公式、取消、离线操作和无脚本阅读。修改目录时请同时检查不打开查找时的当前位置和键盘跳转。

运行长代码与 Prism 的联合测试时，先将环境变量 `MARKBRIDGE_TEST_PLUGIN_ROOT` 指向本机包含 `vendor/prism`、`vendor/clipboard` 和 `presentation-loader.js` 的 MarkBridge 插件根目录。运行 `npm run test:frontend -- native-code-long-prism code-focus`，核对长代码、混合缩进、折行与缩放后的行号，以及复制文本和横向位置。未指定插件目录时仅跳过依赖该插件的测试。

要单独验证代码资源加载范围，可把 `WORDPRESS_CORE` 指向本机 WordPress 7.1.4 源码根目录，再运行 `php tests/code-focus.php`。该测试只读本机解析器，使用合成文章，不需要数据库或运行中的站点。

## 测试边界

PHP 测试使用内存中的 WordPress 替身；浏览器测试覆盖桌面与手机宽度，并禁止外部网络请求。它们验证公共功能和实际前端资源，不能代替完整 WordPress 安装上的插件组合验收。测试依赖、fixture、格式工具与 node_modules 不进入安装 ZIP。

## 提交与发行

请只提交与本次修改相关的文件，保持现有格式。准备安装包前需提交发行内容，打包以 HEAD 为依据；CI、版本校验和公开发行流程见 [发行指南](docs/RELEASING.md)。

> [使用指南](docs/USAGE.md) · [扩展接口](docs/EXTENDING.md) · [返回项目首页](README.md)
