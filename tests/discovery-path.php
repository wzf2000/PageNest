<?php
/** Reuse the offline harness. A form must render and validate the same set of options. */
require __DIR__ . '/verify-theme.php';
$calls = 0;
$extra = true;
add_filter('pagenest_search_kinds', static function ($kinds) use (&$calls, &$extra) {
    $calls++;
    return $extra ? $kinds + ['tool' => 'Tool'] : $kinds;
});
add_filter('pagenest_search_series', static fn() => ['阅读方法']);
$_GET = ['pn_kind' => 'tool', 'pn_series' => '阅读方法', 'pn_sort' => 'modified'];
ob_start();
get_search_form();
$first = ob_get_clean();
check('one scope lookup per form', $calls === 1);
check(
    'extension and filters selected',
    str_contains($first, 'value="tool" selected') &&
        str_contains($first, 'value="modified" selected') &&
        str_contains($first, 'name="pn_series" value="阅读方法"'),
);
$extra = false;
ob_start();
get_search_form();
$second = ob_get_clean();
check(
    'scope options stay local to the form',
    $calls === 2 &&
        !str_contains($second, 'value="tool"') &&
        str_contains($second, 'value="all" selected'),
);
check(
    'native query still resolves its own scopes',
    pagenest_search_kind() === 'all' && $calls === 3,
);
echo "Search form filters and per-form scope lookups passed\n";
