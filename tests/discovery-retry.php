<?php
/** Exercise the theme forms and translations without a database or a network. */
require __DIR__ . '/verify-theme.php';

function did_action($hook)
{
    return $hook === 'pagenest_header_actions' && $GLOBALS['retry_header_done'] ? 1 : 0;
}
function doing_action($hook)
{
    return false;
}
add_action('pagenest_header_actions', static function () {
    $GLOBALS['retry_header_done'] = true;
});
$wp_query = new class ([]) extends WP_Query {
    public int $post_count = 0,
        $found_posts = 0;
    public bool $main = true,
        $paged = false;
    public function is_main_query()
    {
        return $this->main;
    }
    public function is_paged()
    {
        return $this->paged;
    }
    public function get($key, $default = '')
    {
        return $this->query_vars[$key] ?? $default;
    }
};
$fixture_search = true;
$fixture_search_results = false;
$mods = ['pagenest_listing_search_sidebar' => 'hide'];
$retry_header_done = true;
add_filter('pagenest_search_series', static fn() => ['阅读方法']);
add_filter('pagenest_search_kinds', static fn($kinds) => $kinds + ['tool' => 'Tool']);
function retry_form(array $params, array $overrides = []): string
{
    global $wp_query, $fixture_queries;
    $_GET = $params;
    $wp_query->query_vars = [];
    do_action('pre_get_posts', $wp_query);
    $wp_query->query_vars = $overrides + $wp_query->query_vars;
    $count = count($fixture_queries);
    ob_start();
    get_search_form();
    $form = ob_get_clean();
    check('retry never starts a query', count($fixture_queries) === $count);
    return $form;
}
foreach (
    [
        [[], [], false],
        [['pn_sort' => 'modified'], [], false],
        [['pn_kind' => 'all', 'pn_series' => '', 'pn_category' => '0'], [], false],
        [['pn_kind' => 'unknown'], [], false],
        [['pn_kind' => ['page'], 'pn_category' => ['5'], 'pn_series' => ['x']], [], false],
        [['pn_kind' => 'post'], [], true],
        [['pn_kind' => 'page'], [], true],
        [['pn_kind' => 'tool'], ['post_type' => 'page'], true],
        [['pn_kind' => 'tool'], [], false],
        [['pn_category' => '9'], [], true],
        [['pn_category' => '9'], ['category__in' => []], false],
        [['pn_series' => '阅读方法'], [], false],
        [
            ['pn_series' => '阅读方法'],
            ['meta_query' => [['key' => 'other', 'value' => '阅读方法']]],
            false,
        ],
        [
            ['pn_series' => '阅读方法'],
            [
                'meta_query' => [
                    'relation' => 'OR',
                    ['key' => '_pagenest_series', 'value' => '阅读方法'],
                ],
            ],
            true,
        ],
    ]
    as [$params, $options, $expected]
) {
    $form = retry_form($params, $options);
    check(
        'only an applied scope enables retry: ' . json_encode($params),
        str_contains($form, 'pagenest-search-retry') === $expected,
    );
}
$filter = ['pn_kind' => 'page', 'pn_sort' => 'modified', 'pn_category' => '9'];
foreach (
    ['main' => false, 'paged' => true, 'post_count' => 1, 'found_posts' => 2]
    as $property => $value
) {
    $old = $wp_query->$property;
    $wp_query->$property = $value;
    check('reject ' . $property, !str_contains(retry_form($filter), 'pagenest-search-retry'));
    $wp_query->$property = $old;
}
$fixture_404 = true;
check('reject 404', !str_contains(retry_form($filter), 'pagenest-search-retry'));
$fixture_404 = false;
$fixture_search = false;
check('reject non-search', !str_contains(retry_form($filter), 'pagenest-search-retry'));
$fixture_search = true;
retry_form($filter);
foreach (['', '   '] as $empty) {
    check('empty keywords', pagenest_search_retry_url($empty, 'page', '0', '') === '');
}
foreach (['0', 'C++ & ? # %26 / 中文 " &pn_kind=page', str_repeat('阅读笔记', 25)] as $query) {
    $url = pagenest_search_retry_url($query, 'page', '0', '');
    parse_str(parse_url($url, PHP_URL_QUERY), $args);
    check(
        'only the original query survives',
        $args === ['s' => $query] && $url === home_url('/?s=' . rawurlencode($query)),
    );
}
foreach (
    [
        'zh_CN' => '清除筛选，用原关键词再搜',
        'zh_TW' => '清除篩選，用原關鍵字再搜尋',
        'en_US' => 'Clear filters and search again with the original keywords',
    ]
    as $fixture_locale => $label
) {
    $retry_header_done = false;
    $html = render('index.php');
    check(
        'one retry in the main search area',
        substr_count($html, 'pagenest-search-retry') === 1 &&
            str_contains($html, $label) &&
            strpos($html, 'pagenest-search-page') < strpos($html, 'pagenest-search-retry') &&
            strpos($html, 'pagenest-search-retry') < strpos($html, 'pagenest-empty'),
    );
    check(
        'native link with no speculative fetch',
        str_contains($html, 'no-prefetch') &&
            str_contains($html, 'rel="nofollow"') &&
            str_contains($html, 'href="' . home_url('/?s=Synthetic') . '"'),
    );
}
echo "Filtered empty search, query round trips and translated retry links passed\n";
