<?php
/** Run with WORDPRESS_CORE pointing to a local WordPress tree. No database or users. */
define('ABSPATH', rtrim(getenv('WORDPRESS_CORE'), '/') . '/');
define('WPINC', 'wp-includes');
if (!is_file(ABSPATH . 'wp-includes/class-wp-block-parser.php')) {
    throw new RuntimeException('Set WORDPRESS_CORE to run this check.');
}
require __DIR__ . '/i18n-stubs.php';
require ABSPATH . 'wp-includes/class-wp-token-map.php';
require ABSPATH . 'wp-includes/compat-utf8.php';
require ABSPATH . 'wp-includes/utf8.php';
require ABSPATH . 'wp-includes/class-wp-block-parser.php';
require ABSPATH . 'wp-includes/html-api/html5-named-character-references.php';
foreach (
    [
        'attribute-token',
        'span',
        'doctype-info',
        'text-replacement',
        'decoder',
        'tag-processor',
        'unsupported-exception',
        'active-formatting-elements',
        'open-elements',
        'token',
        'stack-event',
        'processor-state',
        'processor',
    ]
    as $name
) {
    require ABSPATH . 'wp-includes/html-api/class-wp-html-' . $name . '.php';
}
class WP_Post
{
    public $ID = 1;
    public $post_type = 'post';
    public $post_status = 'publish';
    public $post_password = '';
    public $post_content = '';
}
function get_queried_object()
{
    return $GLOBALS['post'];
}
function is_singular($type)
{
    return $GLOBALS['post']->post_type === $type;
}
function is_admin()
{
    return false;
}
function is_preview()
{
    return $GLOBALS['preview'];
}
function is_feed()
{
    return false;
}
function is_embed()
{
    return false;
}
function post_password_required()
{
    return false;
}
function mbb_managed()
{
    return $GLOBALS['managed'];
}
function mbb_display_preferences()
{
    return ['code_copy' => $GLOBALS['allow_copy']];
}
function parse_blocks($value)
{
    return (new WP_Block_Parser())->parse($value);
}
function get_theme_file_uri($name)
{
    return $name;
}
function wp_enqueue_script($key, $file, $deps)
{
    $GLOBALS['scripts'][$key] = [$file, $deps];
}
function wp_enqueue_style($key, $file)
{
    $GLOBALS['styles'][$key] = $file;
}
function add_filter($name, $fn)
{
    $GLOBALS['filters'][$name] = $fn;
}
function add_action(...$args) {}
require dirname(__DIR__) . '/reader-preferences.php';
$manifest = require dirname(__DIR__) . '/assets/manifest.php';
$native = '<!-- wp:code --><pre class="wp-block-code"><code>print(1)</code></pre><!-- /wp:code -->';
$markdown = static function ($text) {
    return '<!-- wp:mbb/code ' .
        json_encode(['code' => $text]) .
        ' --><pre class="wp-block-mbb-code"><code>' .
        htmlspecialchars($text) .
        '</code></pre><!-- /wp:mbb/code -->';
};
$long = $markdown(str_repeat("print(123)\n", 20));
$allow_copy = true;
foreach (
    [
        ['native', $native, true],
        ['indented', "<pre><code>\n  \twater_level[1] = 12;</code></pre>", true],
        ['spaces', "<pre><code>  \t\n </code></pre>", false],
        ['nested', "<pre><code>  \n<span>Level</span></code></pre>", false],
        ['managed', $long, true],
        ['fold', '<!-- wp:mbb/collapse -->' . $long . '<!-- /wp:mbb/collapse -->', true],
        ['tabs', '<!-- wp:mbb/code-tabs -->' . $long . '<!-- /wp:mbb/code-tabs -->', false],
        [
            'compare',
            '<!-- wp:mbb/code-compare -->' . $long . '<!-- /wp:mbb/code-compare -->',
            false,
        ],
        ['widget', '<!-- wp:mbb/component -->' . $long . '<!-- /wp:mbb/component -->', false],
        ['short', $markdown('print(1)'), false],
        ['text', '<p>Read this.</p>', false],
        ['math', '<pre class="wp-block-mbb-math"><code class="mbb-tex">x</code></pre>', false],
        ['private', $long, false],
        ['draft', $native, false],
        ['password', $native, false],
        ['preview', $native, false],
        ['page', $native, false],
        ['split', $long . '<!--nextpage-->', false],
    ]
    as [$name, $content, $ok]
) {
    $managed = str_contains($content, 'wp:mbb/');
    $preview = $name === 'preview';
    $post = new WP_Post();
    $post->post_content = $content;
    if (in_array($name, ['private', 'draft'], true)) {
        $post->post_status = $name;
    }
    if ($name === 'password') {
        $post->post_password = 'test';
    }
    if ($name === 'page') {
        $post->post_type = 'page';
    }
    $scripts = $styles = [];
    pagenest_enqueue_native_code();
    $handle = 'pagenest-native-code';
    $expected = $ok
        ? [$handle => ['assets/' . $manifest['native_code_js'], ['pagenest-overlays']]]
        : [];
    if (
        $scripts !== $expected ||
        $styles !== ($ok ? [$handle => 'assets/' . $manifest['native_code_css']] : [])
    ) {
        throw new RuntimeException($name);
    }
}
$tag = ['id' => 'pagenest-native-code-js'];
$filter = $filters['wp_script_attributes'];
$attrs = $filter($tag);
$allow_copy = false;
if (
    $filter(['id' => 'other']) !== ['id' => 'other'] ||
    !isset($filter($tag)['data-pagenest-no-copy'])
) {
    throw new RuntimeException('Copy preference');
}
unset($attrs['id']);
if (($argv[1] ?? '') === 'labels') {
    echo json_encode($attrs, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} else {
    echo "18 code asset scopes, translation tag and copy preference passed\n";
}
