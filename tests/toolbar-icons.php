<?php
/** Exercise core URL, identity and stylesheet fallback using a disposable core. */
$root = sys_get_temp_dir() . '/pagenest-toolbar-' . bin2hex(random_bytes(6));
mkdir($root);
mkdir($root . '/wp-includes/css', 0777, true);
mkdir($root . '/assets/toolbar-icons', 0777, true);
define('ABSPATH', $root . '/');
define('WPINC', 'wp-includes');
$native = 'fixture core CSS';
file_put_contents($root . '/wp-includes/css/dashicons.min.css', $native);
file_put_contents(
    $root . '/assets/toolbar-icons/manifest.php',
    '<?php return ' .
        var_export(
            [
                'core_sha256' => hash('sha256', $native),
                'core_woff2_sha256' => hash('sha256', 'verified core woff2'),
                'css' => 'dashicons-fixture.css',
                'standalone_css' => 'dashicons-standalone.css',
                'woff' => 'dashicons-fixture.woff',
                'full_unicode_range' => 'U+F306',
            ],
            true,
        ) .
        ';',
);
file_put_contents($root . '/assets/toolbar-icons/dashicons-fixture.css', 'fixture');
file_put_contents($root . '/assets/toolbar-icons/dashicons-standalone.css', 'complete fixture');
copy(dirname(__DIR__) . '/toolbar-icons.php', $root . '/toolbar-icons.php');
$admin = false;
$logged = $showing = true;
$styles = (object) [
    'registered' => ['dashicons' => (object) ['src' => '/wp-includes/css/dashicons.min.css']],
];
function is_admin()
{
    return $GLOBALS['admin'];
}
function is_user_logged_in()
{
    return $GLOBALS['logged'];
}
function is_admin_bar_showing()
{
    return $GLOBALS['showing'];
}
function wp_styles()
{
    return $GLOBALS['styles'];
}
function site_url()
{
    return 'https://example.test/install';
}
function get_template_directory_uri()
{
    return 'https://static.test/custom-content/themes/pagenest';
}
function add_filter($hook, $callback, $priority, $args)
{
    $accepted = ['style_loader_src' => 2, 'style_loader_tag' => 4];
    if (($accepted[$hook] ?? null) !== $args || $priority !== PHP_INT_MAX) {
        throw new RuntimeException('Filter contract changed');
    }
}
function includes_url($path)
{
    if ($path === 'fonts/dashicons.woff2' && isset($GLOBALS['fixture_woff2_url'])) {
        return $GLOBALS['fixture_woff2_url'];
    }
    return ($GLOBALS['fixture_core_font_base'] ?? site_url() . '/wp-includes/') . $path;
}
function esc_attr($text)
{
    return htmlspecialchars($text, ENT_QUOTES);
}
function toolbar_check($condition, $message)
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}
require $root . '/toolbar-icons.php';
$src = site_url() . '/wp-includes/css/dashicons.min.css?ver=7.1.4&custom=1#fragment';
$target =
    get_template_directory_uri() .
    '/assets/toolbar-icons/dashicons-fixture.css?ver=7.1.4&custom=1#fragment';
toolbar_check(
    pagenest_toolbar_icons_src($src, 'dashicons') === $target,
    'Native URL and query preserved',
);
$link = '<link rel="stylesheet">';
$tag = pagenest_toolbar_icons_font_fallback($link, 'dashicons', $target, 'screen');
toolbar_check(
    str_ends_with($tag, $link) &&
        str_contains($tag, 'media="screen"') &&
        str_contains(
            $tag,
            get_template_directory_uri() . '/assets/toolbar-icons/dashicons-fixture.woff',
        ) &&
        str_contains($tag, includes_url('fonts/dashicons.ttf')) &&
        str_contains($tag, 'unicode-range:U+F306'),
    'Extension icons can use the native font across theme and WordPress origins',
);
toolbar_check(!str_contains($tag, 'woff2'), 'Missing optional core font');
mkdir($root . '/wp-includes/fonts');
$core_font = $root . '/wp-includes/fonts/dashicons.woff2';
file_put_contents($core_font, 'verified core woff2');
$preferred = 'url("' . includes_url('fonts/dashicons.woff2') . '") format("woff2"),';
toolbar_check(
    pagenest_toolbar_icons_font_fallback($link, 'dashicons', $target, 'screen') ===
        str_replace('src:', 'src:' . $preferred, $tag),
    'Verified core WOFF2 precedes the theme WOFF and core TTF',
);
$fixture_woff2_url = 'https://example.test/unencoded path/dashicons.woff2';
toolbar_check(
    pagenest_toolbar_icons_font_fallback($link, 'dashicons', $target, 'screen') === $tag,
    'An invalid optional URL preserves both fallbacks',
);
unset($fixture_woff2_url);
file_put_contents($core_font, 'other core version');
toolbar_check(
    pagenest_toolbar_icons_font_fallback($link, 'dashicons', $target, 'screen') === $tag,
    'An unknown core font preserves both fallbacks',
);
toolbar_check(
    pagenest_toolbar_icons_font_fallback($link, 'dashicons', $src, 'all') === $link,
    'Core tag retained',
);
toolbar_check(
    pagenest_toolbar_icons_font_fallback($link, 'other', $target, 'all') === $link,
    'Other handle retained',
);
toolbar_check(
    pagenest_toolbar_icons_font_fallback('', 'dashicons', $target, 'all') === '',
    'Suppressed tag retained',
);
$fixture_core_font_base = 'https://example.test/unencoded path/';
toolbar_check(
    str_contains(pagenest_toolbar_icons_src($src, 'dashicons'), 'dashicons-standalone.css') &&
        pagenest_toolbar_icons_font_fallback($link, 'dashicons', $target, 'all') === $link,
    'A non-embeddable URL uses the self-contained stylesheet',
);
unset($fixture_core_font_base);
foreach (['admin', 'logged', 'showing'] as $state) {
    $GLOBALS[$state] = !$GLOBALS[$state];
    toolbar_check(pagenest_toolbar_icons_src($src, 'dashicons') === $src, $state . ' fallback');
    $GLOBALS[$state] = !$GLOBALS[$state];
}
foreach (
    [
        'https://cdn.test/dashicons.min.css',
        site_url() . '/wp-includes/css/dashicons.css',
        site_url() . '/other/dashicons.min.css',
    ]
    as $other
) {
    toolbar_check(
        pagenest_toolbar_icons_src($other, 'dashicons') === $other,
        'Rewritten URL fallback',
    );
}
toolbar_check(pagenest_toolbar_icons_src($src, 'other') === $src, 'Other styles untouched');
$styles->registered['dashicons']->src = '/custom.css';
toolbar_check(
    pagenest_toolbar_icons_src($src, 'dashicons') === $src,
    'Registration replacement fallback',
);
$styles->registered['dashicons']->src = '/wp-includes/css/dashicons.min.css';
file_put_contents($root . '/wp-includes/css/dashicons.min.css', 'unknown core');
toolbar_check(pagenest_toolbar_icons_src($src, 'dashicons') === $src, 'Unknown core fallback');
file_put_contents($root . '/wp-includes/css/dashicons.min.css', $native);
define('SCRIPT_DEBUG', true);
toolbar_check(pagenest_toolbar_icons_src($src, 'dashicons') === $src, 'Debug fallback');
foreach (
    new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST,
    )
    as $file
) {
    $file->isDir() ? rmdir($file->getPathname()) : unlink($file->getPathname());
}
rmdir($root);
echo "Toolbar core identity, frontend scope, URL and fallback contracts passed\n";
