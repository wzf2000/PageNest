# 使用 PageNest

## 安装与首次启用

要求 WordPress 6.0+、PHP 8.0+。

1. 从仓库 **Releases** 选择已发布的版本。1.8.18 对应的主题安装包为 `pagenest-1.8.18.zip`。同名的 `.zip.sha256` 文件可用于核对下载内容。
2. 在 WordPress 后台打开 “外观 → 主题 → 安装主题 → 上传主题”，上传 ZIP，安装并启用。
3. 在 “外观 → 菜单” 分配 “全站主导航”。站点标题与 Logo 在 “外观 → 自定义 → 站点身份” 配置。
4. 在 “外观 → 自定义 → PageNest 外观设计” 配置首页内容，发布后检查桌面和手机显示。

主题是独立经典主题，无需安装父主题。未配置专题或作者时不会自动导入示例文章；预览图是合成演示内容。站点图片由使用者上传，并确认使用权。

竖屏手机通常可以从底部工具栏打开目录，或在 “阅读与更多” 里调整阅读设置。网速较慢时，正文会先显示。若工具栏加载失败，已就绪的目录和设置会直接显示在页面里。

[专注阅读代码与宽表](#专注阅读代码与宽表) · [阅读与评论](#阅读与评论) · [Installation in English](#installation)

## Installation

PageNest 1.8.18 requires WordPress 6.0 or later and PHP 8.0 or later. Check **Releases** for available versions. The installable archive for this version is `pagenest-1.8.18.zip`. Use the accompanying `.zip.sha256` file to verify the download. In WordPress, go to **Appearance → Themes → Add New Theme → Upload Theme**, select the ZIP and activate PageNest. Before upgrading, back up your files and database. Keep the existing `pagenest` directory name and settings.

[Reading tools](#reading-tools) · [中文安装指南](#安装与首次启用)

## Reading tools

On narrow screens, open **Contents** or choose **Reading and more** to adjust your reading settings. On slow connections you can start reading while the controls load. If the toolbar fails to load, the available controls appear in the page.

Choose **Focus on code** beside a long example in a public post. Use **Wrap lines** to fit the code to the window. **Copy code** keeps the source indentation and line breaks without the displayed line numbers. If clipboard access fails, copy the selected text manually. Standalone MarkBridge examples can offer this view. Interactive examples keep their own controls.

For a wide table, use the arrows or choose **Expand table**. The header stays visible as you scroll. A narrow first column marked as row headings can also stay in view. In either reading view, **Back to article** or Escape returns to your place.

In a long or wide table on a public post, tap a data cell to check its row and column headings. **Copy cell** keeps line breaks. If clipboard access fails, copy the selected text manually. Tap the cell again or press Escape to close the panel.

Printing a public post returns an expanded table to the article, hides navigation and reading controls, and lets long code wrap. Check the table and final notes in print preview. Page breaks depend on the paper, margins, fonts and browser.

On a home page with several entries, select **Compact list** to scan the same links without previews. Search results may offer **Filter by category** based on public posts on the current page. If you open a post from a monthly archive index, use your browser’s Back button to find the same row again.

In an article with at least 13 nonempty table of contents entries and at least two different heading labels, open the table of contents and choose **Find headings**. Enter part of a heading. Use the up and down arrows to review matches in context. Press Enter, choose **Go** or follow a heading link to jump. **Cancel** or Escape restores your place in the table of contents and its collapsed branches. PageNest searches only this page’s heading labels and does not send or save the search text. The control requires JavaScript and is unavailable on password-protected articles.

Choose **Wrap lines** above an overflowing native code block in an eligible public post. The setting applies to that block for this visit. Turning it off restores the previous horizontal position. Wrapping preserves the original text and line breaks. Without JavaScript or the required browser and WordPress features, the original block remains available.

On the home page, **Latest articles** jumps to the list on the same page. **Browse articles** still opens the posts page. In an archive with at least six distinct months, choose a month to see links to neighboring months with posts and **Return to contents**. On a filtered results page, choose the × next to a filter to drop just that condition. Keyboard navigation and search also work better on small screens with enlarged text.

On a tablet or a short landscape screen, look for **Contents** in the header when the sidebar cannot stay in view. The outline in the article still works. If you scroll to another passage before opening the outline, **Back to reading** takes you to that more recent spot. Short posts may not need a return button.

On narrow phones, section headings inside a step leave room for the step controls when you jump from Contents.

After following a heading, a footnote or a link within a long article, choose **Back to reading** to return to the paragraph or link you left. The × button moves this shortcut to **Reading and more**. Only the latest jump is kept. If you open a public post in the same tab from search results, supported browsers offer **Back to search results** to restore the filters and focus the post title. You can still use the browser’s Back button.

In a staged lesson, following a heading can hide the step containing the linked code. **Back to reading** can show that step again. If you moved on before using the table of contents, the shortcut favors your more recent reading position.

After choosing a heading, use Back to reading to return to the step you were reading when it can be identified. You can return while the page is still scrolling. Further scrolling and new choices take priority. Offscreen code lines stay offscreen.

If you follow a MarkBridge code link and use the table of contents while the first selected line is in view, **Back to reading** shows **Keeps section URL**. The button returns you to your place. Reloading the section URL can reset the code tab and selection. To reopen the line link after that jump, use your browser’s Back button.

On phones, nested menus share one scrolling area. Press Escape to close one level at a time. A missing page offers search and a link home, plus a link to the posts page when it has a separate address. Sign-in options adapt to the space available on narrow screens.

## 导航与失效链接

手机端的多级菜单共用一个滚动区域。放大文字后，顶栏搜索框中的内容类型和更多筛选可换行排列。关闭 JavaScript 时，窄屏搜索表单会在展开的菜单上方打开。使用 Tab 或 Shift+Tab 时，主题会尽量让正文中的焦点避开固定页头。按 Escape 逐层收起菜单，按 Tab 离开菜单后，已展开的菜单会收起。打开失效链接时，可以在 404 页面直接搜索或回到首页。如果站点给文章列表设置了单独的地址，还能选择 “浏览文章”。

## 配置入口与优先顺序

主题的站点外观从「外观 → PageNest」进入，实际保存使用 WordPress 原生自定义器、菜单、站点身份和文章／分类编辑页。Companion 的互动与服务开关从「设置 → PageNest 设置」进入；主题视觉 JSON 不包含插件配置。

| 要调整的内容             | 生效顺序与保存位置                                                       |
| ------------------------ | ------------------------------------------------------------------------ |
| 站点配色与尺寸           | 已保存的显式值优先，未设置或允许留空的颜色回退到配色预设                 |
| 全站明暗                 | 当前浏览器的选择优先于站长默认；未选择时沿用站点默认                     |
| 文章字号、宽度与正文配色 | 阅读者的本机偏好独立于全站明暗；文章内恢复默认只清除该组阅读偏好         |
| 文章／页面布局           | 逐篇覆盖优先于对应用途的全局布局；继承不会改正文                         |
| 分类布局与侧栏           | 当前分类覆盖 → 全局归档设置 → 旧列表样式与默认侧栏；不传给子分类         |
| 自托管字体               | 选择有效的本地字体时加载；未选择或失效时使用系统字体                     |
| 页眉后／页脚前内容区     | 默认关闭；管理员选择有效公开来源及范围后显示，不因导入视觉 JSON 自动开启 |

视觉设置 JSON 只迁移使用指南列出的展示白名单。首页文案、菜单、媒体、字体 ID、分类覆盖、内容区来源与 Companion 设置留在各自入口；不把缺省值、显式空值和关闭状态合并处理。

## 首页与站点外观

| 自定义器入口                       | 可配置内容                                 |
| ---------------------------------- | ------------------------------------------ |
| PageNest 外观设计 → 首页介绍       | 首页眉题、首页介绍、作者介绍；介绍支持换行 |
| PageNest 外观设计 → 首页背景       | 上传首页背景图片                           |
| PageNest 外观设计 → 首页专题       | 最多六个专题的名称与链接                   |
| PageNest 外观设计 → 首页作者       | 最多七位作者的姓名和头像                   |
| PageNest 外观设计 → 页脚信息       | 页脚标语、版权署名、可选备案号             |
| PageNest 外观设计 → 交流区         | 交流说明、交流链接及归档链接名称           |
| PageNest 外观设计 → 归档与关于链接 | 归档链接和关于链接的名称、地址             |
| PageNest 外观设计 → 登录与注册     | 登录背景图片与提示语                       |

所有主题设置节统一位于 “PageNest 外观设计”（英语界面为 “PageNest design”）面板，也可从 “外观 → PageNest” 进入对应设置。文案留空隐藏对应内容；链接名称和地址均需非空。归档地址默认指向文章列表，也可创建页面、选择 “文章归档” 模板，再填写该页面地址。旧 `pages/page-archives.php` 模板元数据继续兼容。

在 “文章归档” 模板中，文章分布在至少 6 个不同月份时，展开 “按年月直达”，按年份选择月份即可跳到该月的文章。选中月份的标题旁会显示相邻月份和 “返回目录” 链接。没有文章的月份会跳过，列表首尾只显示可去的方向。即使关闭 JavaScript 也能使用这些链接。

从带年月目录的归档在当前标签页打开文章后，按浏览器后退键可以回到原来的文章标题。这个功能需要 JavaScript，只在离开时借用当前归档页的历史条目保存一次位置。如果其他功能正在使用该条目，主题会保留原有状态。

启用第三方登录时，登录按钮会根据可用宽度自动换行。登录外观设置不会开启网站注册。是否允许注册仍由 WordPress 设置控制。邮箱登录与第三方账号入口分组显示，验证码与邮箱登录提交控件保持在一起。

## 统一视觉设置与搜索

在 “外观 → 自定义 → PageNest 外观设计 → 全站视觉设置” 选择默认、暖纸或森林配色。背景、文字和强调色可单独覆盖，留空恢复预设；同时可调整基础字号、正文字号／行高、主要区块间距、圆角和最大宽度。1.2 保留已保存的显式设置值；未设置的默认配色采用新的暖白与灰绿外观，颜色留空时使用当前预设，不会自动写入或迁移设置。配色、字体与正文样式同步到 WordPress 编辑器和兼容预览；插件自有画廊、工具与登录页面仍由对应模块管理。

顶栏 “搜索” 可直接输入关键词，并筛选文章或页面；Escape 关闭并返回触发按钮，点击外部也会关闭。分类、排序、系列与首页专题快捷入口位于 “更多筛选”。当结果页在表单下方列出已生效的筛选条件时，“更多筛选” 默认收起。点击某项旁的 × 可移除这一项，保留关键词和其他可用条件，并从第一页开始查看结果。搜索和 404 页面保留完整搜索表单；关闭 JavaScript 后仍可提交原生 GET 搜索。

如果按内容类型、分类或系列筛选后第一页没有结果，点击 “清除筛选，用原关键词再搜” 即可保留关键词并恢复默认搜索。只改变排序时不显示这个入口。

当前结果中有多个可区分的文章分类时，“按分类筛选” 最多列出三个快捷入口。选择一个分类可保留关键词及其余有效条件，从第一页查看结果。已选分类或分类信息不足时，可继续用 “更多筛选”。

仅改变排序时不会单独列出筛选项。空结果页若只剩一个条件，直接使用清除筛选的重搜入口。

在当前标签页从搜索结果列表打开公开、无密码的文章，浏览器支持所需的 Navigation API 时，文章页会显示 “返回搜索结果”。点击后可回到原来的搜索结果页，保留筛选条件。原文章仍在列表中且焦点未移到其他控件时，焦点会回到该文章标题。新标签页、直接打开的文章和不支持此功能的浏览器不会显示该按钮。

搭配 Companion 1.3.0 或更高版本，在 “设置 → PageNest 设置 → 搜索与分享” 启用搜索建议。输入至少两个字符后显示最多八条公开结果，回车查看完整分页结果；建议服务故障不阻止提交。已配置且公开登记的工具另有筛选项。不需要第三方搜索插件。

## 首页编排与列表（1.2）

在 “PageNest 外观设计 → 模块与内容编排” 选择显示的模块，并填写 0–99 的顺序值；较小的排在前，相同值使用默认顺序。默认仍为专题、最新文章、作者，站点介绍始终保留。精选文章、最近更新、内容导览默认关闭。关闭模块保留设置与内容，只有专题模块已开启且至少有一个有效专题链接时，介绍区才显示 “探索专题”。

“最新文章” 模块开启且有公开、无密码的文章时，介绍区会显示同名入口。点击即可跳到本页的最新文章，按 Tab 可继续浏览该区块。“浏览文章” 仍打开文章列表，“探索专题” 仍跳到本页专题。

在支持该布局的浏览器里，首页专题或文章模块有多个条目时，可勾选 “紧凑列表” 暂时隐藏图片、摘要和专题简介，按原顺序浏览标题。取消勾选即可恢复，无需 JavaScript，也不会更改站长的布局设置。

精选文章可按顺序选择四篇现有文章；内容导览可选四个现有页面，适合系列、专题和工具入口。选项包含最近更新的 100 条公开无密码内容及之前的有效选择；也可在 “内容 ID” 填写编辑页面地址中 `post=` 后的数字，选择更早的内容而无需修改文章。页面使用现有标题和手写摘要，不复制正文或自动生成工具登记。导览为空时不显示；取消公开或加密后自动移出推荐。最近更新按 WordPress 修改时间排序，修改标题等操作也会影响顺序；精选内容可与最新／更新列表重复，表示不同入口。专题设置可追加简介和状态说明，状态由站长维护，不从章节数量推断。

“PageNest 外观设计 → 列表与文章展示” 可选择标准卡片或紧凑列表、隐藏列表封面或文章大封面，并开启更新日期与估算阅读时长。列表封面开关不影响首页卡片；大封面开关只影响文章，不影响页面或附件。列表选项的默认开关保持，未自定义的视觉采用新版外观。阅读时长仅粗略统计源文本，不执行短代码、公式或外部服务，技术内容的实际耗时可能更长。分类／标签页使用原生分类说明作为简介，文章和分类数据仍由 WordPress 维护。

博客文章列表、所有原生归档（分类、标签、作者、日期等）和搜索结果可在同一设置节分别选择布局与侧栏。布局默认继承上面的列表样式，也可选标准卡片、紧凑列表、两列网格或三列网格；侧栏默认继承显示，可单独隐藏。网格按可用宽度展开，带侧栏时减少列数，手机自然显示一列。设置不改变查询、排序或分页，也不影响静态首页、404、文章阅读栏与评论。

需要让某个分类有不同外观时，在「文章 → 分类」编辑已有分类，找到「PageNest 展示」。布局与侧栏可分别继承归档设置或单独选择；两项都继承时恢复该分类的默认展示。只影响当前分类归档，不套用到子分类，也不改变文章归属、排序或分类描述。新建分类先沿用归档设置；标签、作者、日期等归档继续使用全局归档设置。分类覆盖不随视觉 JSON 转移。

在「外观 → 菜单」将菜单分配到「页脚导航」，可替换页脚原来的归档／关于快捷链接。未分配时保留原链接；RSS、版权及备案继续显示。页脚支持多层菜单并直接展示链接，无需 JavaScript；主导航仍单独管理。

## 原生代码折行

公开、无密码的单篇文章里，普通代码块中有过长的行时，可点 “自动折行” 让代码适应当前宽度。再次点击会恢复横向滚动和原来的横向位置。按钮可用空格或回车切换，代码块获得焦点后可用左右箭头滚动。每个代码块独立切换，离开页面后不保存选择。折行只影响显示，原文、缩进和复制内容保持不变。

该功能适用于主题能识别的原生代码块。已自行折行的代码、分页文章、受保护文章、页面、工具以及由 MarkBridge 管理的内容沿用原有展示。关闭 JavaScript 或缺少所需的浏览器、WordPress 解析能力时，仍可按原方式阅读代码。

## 专注阅读代码与宽表

公开文章里的长代码或过长的单行代码旁会出现 “专注阅读”。可以在阅读窗口里单独切换 “自动折行”。若站点允许复制，选择 “复制代码” 会保留原文缩进及换行，不带显示用的行号。浏览器不允许直接写入剪贴板时，可以手动复制选中的原文。主题也支持可识别的独立 MarkBridge 代码示例。代码对比、标签页和交互组件仍使用各自的操作。

普通数据表放不下时，可左右滑动、点击箭头或聚焦表格后使用左右键。选择 “展开表格” 可以边滚动边看表头。当首列标明行标题、宽度合适且没有干扰定位的合并单元格时，横向滚动也能看到行标题。

在公开文章的长表或宽表中，轻触数据格可核对表名、行标题和对应的列标题。选择 “复制本格” 保留格内换行。如果浏览器不允许直接复制，可在选区中手动复制。再次轻触同一格或按 Esc 收起。选中文字和打开链接仍按浏览器原有方式操作。

打印公开文章时，已展开的表格会先回到正文。主题会隐藏导航和阅读栏，允许长代码换行。请在预览中确认表格和尾注完整。实际分页取决于纸张、边距、字体和浏览器。

选择 “回到正文” 或按 Esc 会关闭阅读窗口，回到原代码或表格的位置。以上入口需要 JavaScript 和浏览器的原生对话框支持。

## 阅读与评论

正文目录根据 h1–h6 生成层级，可展开或收起分支，也可展开全部或收起全部。手机从底部 “目录” 打开浮层时，当前章节或包含它的折叠分支会进入视野。平板布局使用正文顶部的折叠目录。没有小标题时显示 “正文” 入口。桌面长目录会在章节变化时跟随当前项，操作右栏时不会抢占滚动；锚点跳转会展开相应祖先分支，键盘跳转后可从目标标题继续阅读。

在平板或较矮的横屏窗口中，侧栏无法跟随正文时，可从页头打开 “目录”。正文里的折叠目录仍可使用。先滑到新的段落再打开目录，返回时会回到后来读到的位置。短文不一定出现返回按钮。

在窄屏手机上，点目录跳到分步教程中的小节时，标题会为上方的步骤栏留出空间。

正文至少有两屏高时，点开脚注或正文里的同页链接后，选择 “回到跳转前” 可以回到刚才点击的链接。目录至少有两个条目时，从目录跳到另一节也可以回到原段落。点击 × 可将入口收进 “阅读与更多”。连续跳转只记住上一次的起点。若原段落所在的折叠区已经收起，会回到折叠区标题。返回或离开页面后清除这个临时位置。浏览器的前进和后退按原方式工作。

在分步文章里，如果目录跳转让刚才的代码行隐藏了，选择 “回到跳转前” 可以再次显示原步骤。自己滚到别处后再跳转，会优先回到后来读到的位置。

点目录换章节后，点 “回到跳转前” 可回到当时能辨认的步骤。页面还在滚动时也能返回，之后的滚动和改选会保留。屏外的代码行不会自动移入视野。

从 MarkBridge 代码行链接打开文章，在选区首行可见时通过目录跳转，“回到跳转前” 会提示 “地址仍指向章节”。点击后可以接着读，刷新时用的仍是章节地址，原代码页签和选区可能消失。若刚从行链接跳到章节，可用浏览器后退重新打开行链接。

文章页的 “阅读设置” 可直接点击分段选项调整，配色附有小预览；提供默认／18／20／22 字号、默认／紧凑／舒展正文宽度及默认／暖纸／暗色阅读配色；手机入口在底部 “阅读与更多” 中，点击后打开独立浮层；桌面从文章阅读操作进入。调整字号或宽度后关闭浮层，会保留原先可见段落的位置；短视口滚动浮层时仍可直接关闭。配色仅作用于文章面板，评论、插件面板和图片保持原样；不是全站暗色模式。本机偏好保存在当前浏览器的本地存储，不保存文章 URL、阅读记录或账户数据；主题自身不进行跨设备同步。恢复默认会清除偏好并使用站长设置；存储被禁用时仅本页生效，无 JavaScript 时保留默认阅读。密码文章与普通页面不提供该控件。

主题支持文章、页面、归档、搜索、404、原生评论和密码保护。默认相关文章来自同分类的公开文章；开发者可通过 [扩展接口](EXTENDING.md) 调整。

评论邮件通知、旧 Markdown 编辑器与公式兼容由独立的 PageNest Companion 提供。配套插件提供段落评论、章节顺序和点赞；经验、社交登录及其他工具可独立接入。

手机阅读时，向下滚动会收起顶部导航，向上回滑或在 “阅读与更多” 中选择 “显示导航” 可恢复。登录后的账号图标打开个人资料、我的阅读和退出入口；较少使用的网站工具折叠显示，权限沿用 WordPress 原角色。

### 查找本页标题

文章目录中有至少 13 个非空标题，且其中至少两个标题不同，才会显示 “查找标题”。桌面在侧栏使用，手机先打开底部 “目录”，平板展开正文上方的目录。普通页面、工具页和密码保护文章不显示这个入口。

1. 输入标题的一部分。匹配时忽略大小写、全角与半角的常见差异和多余空格。匹配项会保留上级标题，便于区分不同章节里的同名小节。
2. 多个标题匹配时，用 ↑ 和 ↓ 或输入框中的上下方向键切换。序号显示当前项和匹配总数。切换时可先看目录，正文不会随之跳转。
3. 选择 “前往”、按回车或直接点目录链接，跳到原来的章节锚点。用输入法确认候选字时不会立即跳转。
4. 选择 “取消” 或按 Escape，恢复原来的折叠状态和目录位置。手机上再按一次 Escape 可关闭目录。

查找只在当前页已生成的目录标题中进行，正文段落和其他文章不参与匹配。主题不会提交、保存查找词或把它写到网址里。退出查找后输入清空。关闭 JavaScript 时正文仍可阅读。

## 临时账号偏好

1.8.0 提供供扩展使用的阅读偏好事件协议。主题自身不联网；Companion 1.12.0 可在读者独立同意后，把账号的字号、正文宽度与配色应用到当前页。远程覆盖不改写原本机值，读者只改一项时也只保存这一项；隐藏页面、退出登录或撤回后恢复本机偏好。具体同意、账号存储与撤回由扩展负责，主题不保存账号身份或阅读历史。

## 升级与旧设置

升级前备份文件和数据库。0.5 之后保持主题目录名 `pagenest`，使用发行安装包升级。

旧主题的设置、菜单、正文类名与锚点可由 PageNest Companion 的显式外部兼容配置承接。主题自身不猜测旧标识，也不在加载时迁移设置。切换前核对插件的兼容配置；切换后检查导航、首页、目录、登录外观与扩展入口。

## 配置中心、迁移与示例（1.2）

「外观 → PageNest」以功能目录列出视觉、首页、列表、登录和页脚的原生自定义器入口。点击后先预览，再通过自定义器发布设置。当前配色预览与可编辑样板按需展开；首页作者与专题各有独立入口，配置中心不自动创建文章、页面或媒体。

「下载视觉设置 JSON」只导出已保存的配色、三个颜色、六个尺寸、全站明暗、文章／专题／工具布局、全局列表样式，以及博客／归档／搜索各自的布局和侧栏展示设置。它不会导出站点地址、文案、文章／作者／媒体 ID、登录背景 URL、账户数据、菜单 ID／标题或 Companion 设置。没有保存过的视觉设置不写入导出文件；导入保留文件未列出的现有设置。颜色的空字符串表示使用所选配色，不能与缺省混为一谈。

迁移时下载 JSON，检查后在另一站的配置中心粘贴并点击「导入并保存视觉设置」。导入会立即保存文件列出的值；如需回退，先下载当前视觉设置或备份数据库。文件版本、未知键、错误类型、非法颜色、超界或不符合步长的数值都会拒绝整份文件，失败不部分保存。空设置对象不会写入数据库。文件大小上限为 16 KiB。导出与导入均要求管理主题权限、POST 表单和有效 nonce。

在区块编辑器打开「区块样板 → PageNest」，手动插入「专题介绍」「资源卡片」「文章提纲」「专题导览」「分步阅读」或「常见问题」。专题导览提供导语与两栏分组，分步阅读提供三个可修改的阅读步骤，常见问题使用原生「详细信息」折叠区块，需要 WordPress 6.3+ 且该区块可用；不支持时不显示此样板与预览。请替换所有占位文案并在编辑器添加自己的链接；只有插入并保存才产生正文，没有远程图片、内容 ID、动态查询或自动建页。

制作专题页时，新建或编辑普通页面，插入「专题导览」，填写介绍、分组与文章链接。再在现有「PageNest 布局」选择「专题或信息页」，按内容选择标准／概览／宽版预设，预览后保存。样板决定正文内容，页面布局决定展示；二者可以独立调整，切换布局不会替换已保存区块。

只读诊断显示 PageNest、WordPress、PHP 版本，当前资源清单与源文件／哈希文件的一致性，以及已加载的 Companion 本地接口。接口存在不代表可选模块已开启；实际开关在 Companion 中管理。诊断不检查远程服务、不展示私有配置或文件路径，也不会更新或修复文件。具有插件设置权限且 Companion 设置接口可用时，显示其原有设置页链接。

主题界面使用 WordPress `pagenest` 文本域；语言由站点／用户的 WordPress 语言设置决定。正文和站长已保存的自定义文案保留原内容，不随界面语言改变。

目前随包提供英语原文、完整简体中文（`zh_CN`）及繁体中文（`zh_TW`）语言包，后台跟随当前用户语言，前台跟随站点语言。搜索提示、目录按钮和本地阅读偏好反馈也使用相同文本域；不加载外部翻译服务。其他语言未提供主题翻译时回退英语；第三方可使用 WordPress 原生语言包机制加载自己的主题 MO。主题界面翻译不建立多语言文章关联，不翻译正文，也不提供语言路由。Companion 及其他组件维护各自的语言包，主题语言包只覆盖主题界面。

## 自托管字体与从右到左的界面

在「外观 → PageNest → 全站视觉设置」选择正文字体和标题字体，默认保持系统字体栈。可选项来自 WordPress 原生字体库中已安装且本地文件有效的字体；支持 TTF、OTF、WOFF 和 WOFF2。当前 WordPress 提供原生字体管理页面时，设置旁及配置中心会显示「管理已安装字体」入口；字体由原生字体库安装与删除，主题不新增上传接口、不下载字体，也不扩大可上传格式。

主题仅为当前选择输出经过校验的本地字形，使用 `font-display: swap`，不默认预加载。字体删除、文件失效或浏览器加载失败时，继续使用系统回退字体。正文编辑预览沿用选择，后台控件、代码和公式字体保持各自设置；字体对象 ID 不随视觉 JSON 转移。WordPress 6.5 以下缺少原生字体库时只保留系统回退；具有字体库但没有经典外观字体页面的旧版本可复用已安装的字体；安装管理入口取决于 WordPress 版本与可用编辑器，主题不另建管理页，也不生成无效管理链接。

主题跟随 WordPress 的原生 `lang` 与 `dir`。RTL 下导航、列表、目录、阅读选项、搜索、页脚、公开内容区、主题配置与登录界面使用相应方向，代码与数学表达式保留 LTR；作者明确设置的内容方向不会被全局覆盖。当前验证使用阿拉伯语合成内容与原生 RTL 环境，英语／简体／繁体中文使用 LTR；这不表示主题附带完整阿拉伯语翻译，也不替代实体设备或第三方界面的验收。

## 1.2 外观

1.2.0 使用暖白与绿灰默认配色，以及系统衬线标题。已保存的显式背景、文字、强调色与尺寸值继续优先；未设置的颜色采用新默认外观，使用预设时采用该预设的当前颜色。暖纸和森林预设保留；阅读偏好仍只影响当前浏览器中的文章面板。

「外观 → PageNest」按阅读、首页编排和站点细节组织入口；自定义器的 PageNest 外观设计面板归组既有设置。导入／导出和本地只读诊断在次级折叠区，样板预览是说明示意，只有在编辑器手动插入并保存才创建内容。

搜索支持分类、相关度／更新时间排序；Companion 启用搜索时还提供系列筛选、命中摘要及可靠的作者标题位置。
摘要仅使用已保存静态内容，遇到短代码或无法确定的动态结构时保守退回文章链接，不执行内容回调。
Companion 的可选「我的阅读」启用后，可从顶栏「我的」菜单进入；未登录也可使用本机记录，本机记忆仍需读者显式开启。

## 全站明暗与页面布局

在自定义器「全站外观」设置浅色、深色或跟随系统，默认仍为浅色；已有配色、手工颜色与尺寸值
保持不变。点击顶栏外观图标，依次切换浅色、深色和跟随系统，选择保存在当前浏览器中；尚未选择时沿用站点默认设置。
浏览器禁止存储时仍可在当前页面切换；跟随系统会实时响应系统变化。文章内的字号、宽度与阅读
配色仍是独立偏好，可以只为正文使用暖纸或深色。

「页面布局」分别设置文章的标准／专注／宽版、专题的标准／概览／宽版、工具的标准／工作区／
紧凑布局；默认标准，沿用既有呈现。编辑文章或页面时，可在「PageNest 布局」逐篇覆盖；页面
用途仅控制展示，不会注册、启用工具或放宽访问。专注阅读保留目录、阅读设置与评论入口。布局
与明暗设置可随原视觉 JSON 导入／导出，省略的值继续保持原样。

主题外壳、搜索、阅读栏、Companion 弹层和登录页面使用语义配色变量。独立工具的游戏画布、
PDF 内容及第三方界面保留各自表达，不用全局反色滤镜修改图片和内容。

## 页眉、页脚与公开内容区

在「外观 → PageNest → 页眉、页脚与公开内容区」进入自定义器。页眉可选标准或两行导航，手机继续使用原菜单；页脚可选标准或纵向排列，菜单、RSS、版权与备案继续显示。两项布局可随视觉 JSON 转移。

需要站点提示、阅读导览或资源入口时，先在原生区块编辑器维护一个公开、无密码的普通页面，再在同一设置节选择「页眉之后」或「页脚之前」的来源页面与显示范围。两处默认关闭；范围可选全部公开页面与列表、首页、博客列表、归档、文章或页面。内容区位于页眉／页脚之外，不进入固定顶栏。配置中心显示已启用内容区的来源标题、可用状态与编辑入口；无效来源会说明原因，关闭时不报警。来源 ID 与显示范围不随视觉 JSON 转移。

来源可以使用静态段落、标题、列表、分组、分栏、按钮、图片、分隔线、间隔，以及当前 WordPress 支持的详细信息区块。请移除自定义 HTML 锚点和 `id` 属性，避免重复出现时与正文锚点冲突；普通链接可以继续指向正文锚点。HTML／短代码／查询／嵌入／同步样板和第三方区块、动态数据绑定不支持，选择来源时会提示；段落中的字面方括号文字会保留，不执行短代码。每个来源最多 64 KiB、200 个区块、16 层嵌套。

分组支持默认布局、横排、堆叠及网格，横排／堆叠与按钮支持对齐和换行。网格可使用自动列或 1–12 个固定列，固定列在手机上改为单列。自定义布局宽度、最小列宽、子项定位和响应式覆盖不支持，来源选择时会提示；需要这些设置的内容请保留在普通页面中。

内容区面向所有访客，条件只按页面类型，不按角色判断。预览、404、feed、embed、非公开或密码保护的单篇请求不显示；来源页面自身不重复展示其内容。来源及其父级必须始终公开、无密码且层级有效；撤回、加密、删除或改用不支持区块后立即隐藏，直到修正。系统只读取并校验已保存区块，输出清理后的静态标记，不执行内容过滤器、动态区块或短代码，也不自动修改来源正文。

## 分类订阅

主题注册 WordPress 原生 feed links，并在分类归档标题区域提供「通过 RSS 订阅此分类」。
页脚保留全站 RSS。订阅使用核心地址和访问规则，不创建邮件订阅或读取私人内容。
