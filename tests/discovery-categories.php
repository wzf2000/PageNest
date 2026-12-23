<?php
/** Exercise the category shortcuts with synthetic WordPress objects and a read-only cache. */
define('ABSPATH', __DIR__);
require __DIR__ . '/i18n-stubs.php';
function add_action(...$args) {}
function is_admin()
{
    return false;
}
function is_search()
{
    return $GLOBALS['search'];
}
function is_404()
{
    return $GLOBALS['error'];
}
function is_archive()
{
    return $GLOBALS['archive'] ?? false;
}
function did_action($name)
{
    return $name === 'pagenest_header_actions' && $GLOBALS['after_header'];
}
function doing_action($name)
{
    return false;
}
function absint($number)
{
    return abs((int) $number);
}
function home_url($path)
{
    return 'https://example.invalid/blog' . $path;
}
function wp_cache_get_multiple($ids, $group)
{
    verify_categories($group === 'category_relationships', 'unexpected cache group');
    $GLOBALS['batches'][] = $ids;
    return array_intersect_key($GLOBALS['cache'], array_flip($ids));
}
function get_the_category($id)
{
    $GLOBALS['reads'][] = $id;
    return $GLOBALS['visible'][$id] ?? [];
}
function verify_categories($ok, $label)
{
    if (!$ok) {
        throw new RuntimeException($label);
    }
}
class WP_Post
{
    public function __construct(
        public int $ID,
        public string $post_type = 'post',
        public string $post_status = 'publish',
        public string $post_password = '',
    ) {}
}
$wp_query = new class {
    public bool $main = true;
    public int $post_count = 9;
    public array $posts = [];
    public array $args = [];
    public function is_main_query()
    {
        return $this->main;
    }
    public function get($name, $fallback = '')
    {
        return $this->args[$name] ?? $fallback;
    }
};
require dirname(__DIR__) . '/discovery.php';
$after_header = $search = true;
$error = false;
$terms = [];
foreach (
    [9 => '读书笔记', 13 => '学术研究', 28 => 'C++ & 笔记', 33 => '长文', 41 => '不可显示']
    as $id => $label
) {
    $terms[$id] = (object) ['term_id' => $id, 'name' => $label, 'taxonomy' => 'category'];
}
$wp_query->posts = [
    new WP_Post(1, 'post', 'private'),
    new WP_Post(2, 'post', 'draft'),
    new WP_Post(3, 'post', 'publish', 'protected'),
    new WP_Post(4, 'page'),
    new WP_Post(5),
    new WP_Post(6),
    new WP_Post(7),
    new WP_Post(8),
    new WP_Post(9),
];
$visible = $cache = $batches = $reads = [];
foreach (
    [1 => 41, 2 => 41, 3 => 41, 4 => 41, 5 => 9, 6 => 9, 7 => 13, 8 => 28, 9 => 33]
    as $id => $term
) {
    $cache[$id] = [$term];
    $visible[$id] = [$terms[$term]];
}
$keyword = '中文 C++ & # 50% "?s=other" / +';
$series = '研究 & 写作';
$_GET = [
    's' => $keyword,
    'pn_kind' => 'post',
    'pn_series' => $series,
    'pn_sort' => 'modified',
    'paged' => '4',
    'extra' => 'https://outside.invalid',
];
$normal = [
    's' => $keyword,
    'post_type' => 'post',
    'post_status' => 'publish',
    'has_password' => false,
    'orderby' => ['modified' => 'DESC', 'ID' => 'DESC'],
    'meta_query' => ['relation' => 'OR', ['key' => '_pagenest_series', 'value' => $series]],
];
$wp_query->args = $normal;
$run = static function ($q = null) use (&$terms, $keyword, $series) {
    $q = $q ?? $keyword;
    $scopes = pagenest_search_scopes($q, 'post', '0', $series);
    return pagenest_search_category_links($q, array_values($terms), $scopes, [$series], 'modified');
};
$items = $run();
verify_categories(
    array_keys($items) === [9, 13, 28],
    'distinct first public categories only, at most three',
);
verify_categories($batches === [[5, 6, 7, 8, 9]], 'one batched cache read for public posts only');
verify_categories(!array_intersect([1, 2, 3, 4], $reads), 'restricted posts never read');
verify_categories($reads === [5, 7, 8], 'skip duplicate single-category cards');
foreach ($items as $id => $item) {
    $parts = parse_url($item['url']);
    verify_categories(
        array_keys($parts) === ['path', 'query'] && $parts['path'] === '/blog/',
        'same origin first page, subdirectory safe',
    );
    parse_str($parts['query'], $fields);
    verify_categories(
        $fields === [
            's' => $keyword,
            'pn_kind' => 'post',
            'pn_series' => $series,
            'pn_sort' => 'modified',
            'pn_category' => (string) $id,
        ] && substr_count($parts['query'], '&') === 4,
        'encoded original query, only active filters, no duplicates',
    );
}
$batches = [];
foreach (
    [
        ['cache_results' => false],
        ['update_post_term_cache' => false],
        ['post_type' => 'page'],
        ['has_password' => true],
        ['post_status' => 'any'],
        ['category__in' => [9]],
        ['s' => 'unrelated'],
    ]
    as $override
) {
    $wp_query->args = $override + $normal;
    verify_categories(!$run(), 'do not suggest for ' . json_encode($override));
}
$wp_query->args = $normal;
foreach (['after_header', 'search'] as $flag) {
    $GLOBALS[$flag] = false;
    verify_categories(!$run(), 'requires ' . $flag);
    $GLOBALS[$flag] = true;
}
$wp_query->main = false;
verify_categories(!$run(), 'secondary query');
$wp_query->main = true;
$error = true;
verify_categories(!$run(), '404 recovery');
$error = false;
$archive = true;
verify_categories(!$run(), 'mixed archive is not a plain search');
$archive = false;
foreach ([str_repeat('字', 101), "control\ncharacter"] as $invalid) {
    $wp_query->args['s'] = $invalid;
    verify_categories(!$run($invalid), 'non-form query');
}
$wp_query->args = $normal;
verify_categories(!$run('   ') && !$batches, 'irrelevant requests stay out of the cache');
$wp_query->args =
    ['post_type' => ['post', 'page'], 'orderby' => 'relevance', 'meta_query' => []] + $normal;
$minimal = pagenest_search_category_links($keyword, array_values($terms), [], [], 'modified');
verify_categories(
    $minimal[9]['url'] === '/blog/?s=' . rawurlencode($keyword) . '&pn_category=9',
    'default and stale fields omitted',
);
$terms[50] = (object) ['term_id' => 50, 'name' => '学术研究', 'taxonomy' => 'category'];
$visible[8] = [];
verify_categories(array_keys($run()) === [9, 33], 'ambiguous or filtered category omitted');
$cache[5] = [$terms[9]];
$cache[6] = [null];
verify_categories(!$run(), 'unexpected cache payloads do not provide categories');
$reads = [];
$cache = [];
verify_categories(!$run() && !$reads, 'cold cache never causes per-post lookups');
$wp_query->posts = array_map(static fn($id) => new WP_Post($id), range(100, 199));
$run();
verify_categories(count(end($batches)) === 12, 'bounded work on unusually long pages');
echo "Category search visibility, ordering, cache and native links passed\n";
