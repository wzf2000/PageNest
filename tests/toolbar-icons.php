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
                'css' => 'dashicons-fixture.css',
            ],
            true,
        ) .
        ';',
);
file_put_contents($root . '/assets/toolbar-icons/dashicons-fixture.css', 'fixture');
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
    if ($hook !== 'style_loader_src' || $priority !== PHP_INT_MAX || $args !== 2) {
        throw new RuntimeException('Filter contract changed');
    }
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
