<?php
/** Listing IDs do not translate; UI labels follow the active gettext context. */
define('ABSPATH', __DIR__);
$calls = 0;
$locale = 'en_US';
$filter = '';
function __($text, $domain)
{
    $GLOBALS['calls']++;
    return $GLOBALS['locale'] . ':' . $domain . ':' . $text . $GLOBALS['filter'];
}
function add_action(...$args) {}
function pagenest_appearance_numbers()
{
    return [];
}
function pagenest_layout_choices($context)
{
    return [];
}
function is_404()
{
    return false;
}
function is_search()
{
    return false;
}
function is_home()
{
    return true;
}
function is_archive()
{
    return false;
}
function get_theme_mod($key, $default)
{
    return $default;
}
function listing_check($condition, $label)
{
    if (!$condition) {
        throw new RuntimeException($label);
    }
}
require dirname(__DIR__) . '/browsing.php';
require dirname(__DIR__) . '/product.php';
foreach (
    [
        'list_style' => ['standard', 'compact'],
        'listing_layout' => ['inherit', 'standard', 'compact', 'grid-2', 'grid-3'],
        'listing_sidebar' => ['inherit', 'show', 'hide'],
    ]
    as $kind => $keys
) {
    $validate = 'pagenest_' . $kind;
    foreach ($keys as $value) {
        listing_check($validate($value) === $value, 'valid ID survives');
    }
    foreach ([null, true, false, 0, 1, 1.5, [], new stdClass(), '', 'STANDARD', '0'] as $value) {
        listing_check($validate($value) === $keys[0], 'invalid value uses strict fallback');
    }
}
pagenest_product_schema();
listing_check(
    pagenest_listing_presentation() === ['layout' => 'standard', 'sidebar' => true],
    'front-end inherited presentation',
);
listing_check($calls === 0, 'validators, listing schema and front-end do not translate');
foreach (['en_US', 'zh_CN', 'zh_TW', 'en_US'] as $locale) {
    foreach (['', ':filtered'] as $filter) {
        $layout = pagenest_listing_layout_choices();
        $sidebar = pagenest_listing_sidebar_choices();
        listing_check(
            array_keys($layout) === pagenest_listing_layout_keys() &&
                array_keys($sidebar) === pagenest_listing_sidebar_keys(),
            'translated choices retain IDs and order',
        );
        foreach (
            array_combine(pagenest_listing_layout_keys(), [
                'Inherit list style',
                'Standard cards',
                'Compact list',
                'Two-column grid',
                'Three-column grid',
            ])
            as $id => $source
        ) {
            listing_check($layout[$id] === "$locale:pagenest:$source$filter", 'fresh layout label');
        }
        foreach (
            [
                'inherit' => 'Inherit (show sidebar)',
                'show' => 'Show sidebar',
                'hide' => 'Hide sidebar',
            ]
            as $id => $source
        ) {
            listing_check(
                $sidebar[$id] === "$locale:pagenest:$source$filter",
                'fresh sidebar label',
            );
        }
        $calls = 0;
        listing_check(
            pagenest_listing_layout_choices('category layout')['inherit'] === 'category layout' &&
                pagenest_listing_sidebar_choices('category sidebar')['inherit'] ===
                    'category sidebar' &&
                $calls === 6,
            'category labels override defaults without translating unused defaults',
        );
    }
}
echo "Listing IDs, strict validation, zero gettext reads, fresh UI labels and order passed\n";
