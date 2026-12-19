<?php
/** Test the real template hook without loading WordPress or writing to a database. */
define('ABSPATH', __DIR__);
$hooks = [];
$flags = [];
function add_action($name, $callback, $priority = 10)
{
    $GLOBALS['hooks'][$name][$priority][] = $callback;
}
function add_filter(...$args)
{
    add_action(...$args);
}
function is_child_theme()
{
    return !empty($GLOBALS['flags']['child']);
}
function is_preview()
{
    return !empty($GLOBALS['flags']['preview']);
}
function is_customize_preview()
{
    return !empty($GLOBALS['flags']['customizer']);
}
function is_user_logged_in()
{
    return !empty($GLOBALS['flags']['member']);
}
function is_admin_bar_showing()
{
    return !empty($GLOBALS['flags']['toolbar']);
}
function is_search()
{
    return !empty($GLOBALS['flags']['search']);
}
function is_404()
{
    return !empty($GLOBALS['flags']['missing']);
}
function is_archive()
{
    return !empty($GLOBALS['flags']['archive']);
}
function is_singular($type = '')
{
    return !empty($GLOBALS['flags']['post']) || ($type === '' && !empty($GLOBALS['flags']['page']));
}
function get_theme_mod($name)
{
    return $GLOBALS['flags'][$name] ?? false;
}
require dirname(__DIR__) . '/functions.php';
function scope_check($file, $modes, $content, $header)
{
    global $hooks, $flags;
    $flags = array_fill_keys($modes, true);
    unset($hooks['pagenest_enqueue_content_assets'], $hooks['pagenest_enqueue_header_reading']);
    if ($file) {
        foreach ($hooks['wp_before_include_template'][10] as $hook) {
            $hook(dirname(__DIR__) . '/' . $file);
        }
    }
    foreach (
        [
            'pagenest_enqueue_content_assets' => $content,
            'pagenest_enqueue_header_reading' => $header,
        ]
        as $key => $expected
    ) {
        $skip = ($hooks[$key][0][0] ?? null) === '__return_false';
        if ($skip === $expected) {
            throw new RuntimeException($key . ' in ' . $file . ' ' . implode(', ', $modes));
        }
    }
}
scope_check(null, ['search'], true, true);
scope_check('index.php', ['search'], false, false);
scope_check('index.php', ['missing'], false, false);
scope_check('index.php', ['search', 'member'], false, true);
scope_check('index.php', ['search', 'toolbar'], false, true);
scope_check('index.php', ['search', 'archive'], true, false);
foreach (['pagenest_region_before_footer_source', 'pagenest_region_after_header_source'] as $slot) {
    scope_check('index.php', ['search', $slot], true, false);
}
scope_check('singular.php', ['post'], true, true);
scope_check('singular.php', ['page'], true, false);
scope_check('page-archives.php', ['page'], true, false);
scope_check('front-page.php', ['page'], true, false);
scope_check('front-page.php', ['page', 'member'], true, true);
scope_check('custom/index.php', ['search'], true, true);
foreach (['child', 'preview', 'customizer'] as $mode) {
    scope_check('index.php', ['search', $mode], true, true);
}
echo "Template resource scopes and fallbacks passed\n";
