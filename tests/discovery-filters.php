<?php
/** Stand-alone offline contracts. The retry harness supplies the theme, query and header action. */
require __DIR__ . '/discovery-retry.php';

$fixture_locale = 'zh_CN';
$wp_query->post_count = $wp_query->found_posts = 2;
$wp_query->paged = true;
$keyword = 'C++ & 100% ? / # "原词" &pn_kind=tool';
$series = '阅读 & 写作 + #1';
$terms = [
    (object) ['term_id' => 7, 'name' => '相同名称'],
    (object) ['term_id' => 9, 'name' => '相同名称'],
];
$all = ['pn_kind' => 'post', 'pn_category' => '9', 'pn_series' => $series, 'pn_sort' => 'modified'];
$_GET = $all + [
    's' => $keyword,
    'paged' => '3',
    'redirect_to' => 'https://example.invalid/',
    'x' => 'extra',
];
$wp_query->query_vars = [];
do_action('pre_get_posts', $wp_query);
$wp_query->set('meta_query', [
    'relation' => 'OR',
    ['key' => '_pagenest_series', 'value' => $series],
]);
$kinds = pagenest_search_kinds();
$total = count($fixture_queries);

$linksFor = static function ($text, $kind, $category, $selected, $sort, $retry = false) use (
    $terms,
    $series,
    $kinds,
) {
    return pagenest_search_filter_links(
        $text,
        pagenest_search_scopes($text, $kind, $category, $selected),
        $kinds,
        $terms,
        [$series],
        $sort,
        $retry,
    );
};
$links = $linksFor($keyword, 'post', '9', $series, 'modified');
check('all applied choices are individually removable', array_keys($links) === array_keys($all));
check('no duplicate targets', count(array_unique(array_column($links, 'url'))) === 4);
foreach ($links as $key => $link) {
    $expected = ['s' => $keyword] + $all;
    unset($expected[$key]);
    check(
        'one local URL without extra or repeated parameters',
        $link['url'] === '/?' . http_build_query($expected, '', '&', PHP_QUERY_RFC3986),
    );
    parse_str(parse_url($link['url'], PHP_URL_QUERY), $params);
    check('only this field disappears, other values round trip', $params === $expected);
}
check('sort alone is not a scope', !$linksFor($keyword, 'all', '0', '', 'modified'));
check('unknown content type', !$linksFor($keyword, 'other', '0', '', 'modified'));
check('mismatched kind', !$linksFor($keyword, 'page', '0', '', 'modified'));
check('mismatched category', !$linksFor($keyword, 'all', '7', '', 'modified'));
check('mismatched series', !$linksFor($keyword, 'all', '0', 'retired', 'modified'));
check('no keyword', !$linksFor('  ', 'post', '9', $series, 'modified'));
$retry_header_done = false;
check('header form unaffected', !$linksFor($keyword, 'post', '9', $series, 'modified'));
$retry_header_done = true;
$wp_query->main = false;
check('secondary query unaffected', !$linksFor($keyword, 'post', '9', $series, 'modified'));
$wp_query->main = true;
$fixture_404 = true;
check('404 recovery stays separate', !$linksFor($keyword, 'post', '9', $series, 'modified'));
$fixture_404 = false;
$wp_query->set('category__in', [404]);
$wp_query->set('meta_query', [['key' => '_pagenest_series', 'value' => 'obsolete']]);
$wp_query->set('orderby', 'relevance');
$one = $linksFor('0', 'post', '404', 'obsolete', 'modified');
check(
    'retired choices and ignored sort are not carried into the next URL',
    array_column($one, 'url') === ['/?s=0'],
);
$wp_query->set('post_type', 'page');
check('tools require the tool restriction', !$linksFor($keyword, 'tool', '0', '', ''));
$wp_query->set('post__in', [1006]);
check('active tool restriction', isset($linksFor($keyword, 'tool', '0', '', '')['pn_kind']));
$wp_query->post_count = $wp_query->found_posts = 0;
$wp_query->paged = false;
check(
    'empty single scope does not duplicate the retry URL',
    !$linksFor($keyword, 'page', '0', '', '', true),
);
$wp_query->set('category__in', [9]);
check(
    'empty combined search keeps the individual links',
    count($linksFor($keyword, 'page', '9', '', '', true)) === 2,
);
check('no extra queries', count($fixture_queries) === $total);

$wp_query->post_count = $wp_query->found_posts = 1;
$fixture_search_results = true;
$retry_header_done = false;
$unsafe = '读取 "><span> & #';
$_GET = ['pn_kind' => 'post', 'pn_series' => $unsafe];
do_action('pre_get_posts', $wp_query);
$wp_query->set('meta_query', [
    ['key' => '_pagenest_series', 'value' => sanitize_text_field($unsafe)],
]);
add_filter('pagenest_search_series', static fn() => [sanitize_text_field($unsafe)]);
$html = render('index.php');
check(
    'only the results area gets links',
    substr_count($html, 'pagenest-search-active') === 1 &&
        strpos($html, 'pagenest-search-active') > strpos($html, 'pagenest-search-page'),
);
check(
    'escaped series and ordinary no-prefetch anchors',
    str_contains($html, '<bdi>' . esc_html(sanitize_text_field($unsafe)) . '</bdi>') &&
        substr_count($html, 'pagenest-search-remove no-prefetch') === 2,
);
echo "Active filter visibility, link isolation, round trips, escaping and query counts passed\n";
