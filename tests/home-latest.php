<?php
/** Exercise the real home template with the synthetic posts from verify-theme. */
require __DIR__ . '/verify-theme.php';

function latest_fixture(array $settings, int $queries, bool $jump, string $locale = 'zh_CN'): string
{
    global $mods, $fixture_queries, $fixture_locale;
    $mods = $settings;
    $fixture_locale = $locale;
    $fixture_queries = [];
    $html = render('front-page.php');
    check('no extra home query', count($fixture_queries) === $queries);
    check(
        'one latest link only with content',
        substr_count($html, 'href="#pagenest-latest"') === (int) $jump,
    );
    check('one destination per link', substr_count($html, 'id="pagenest-latest"') === (int) $jump);
    check(
        'browse link preserved',
        str_contains($html, 'class="pagenest-button" href="' . pagenest_posts_url() . '"'),
    );
    return $html;
}

$start = count($checks);
$fixture_browsing = true;
$settings = ['pagenest_topics' => [['title' => 'Topic', 'url' => home_url('/topic')]]];
$disabled = latest_fixture(['pagenest_home_latest_enabled' => false] + $settings, 0, false);
check('hidden module not rendered', !str_contains($disabled, 'data-pagenest-home-module="latest"'));
check('topics independent of latest', str_contains($disabled, 'href="#topics"'));
$fixture_browsing = false;
foreach (['zh_CN', 'zh_TW', 'en_US'] as $locale) {
    $empty = latest_fixture([], 1, false, $locale);
    check(
        'keep localized empty message',
        str_contains($empty, esc_html__('No public articles yet.', 'pagenest')),
    );
}
$fixture_browsing = true;
$public = $posts;
$allowed = [1003];
$posts = array_intersect_key($posts, array_flip([1003, 1004, 1005, 1006]));
latest_fixture($settings, 1, false);
$posts = $public;
foreach (
    ['zh_CN' => '最新文章', 'zh_TW' => '最新文章', 'en_US' => 'Latest articles']
    as $locale => $label
) {
    $html = latest_fixture($settings, 1, true, $locale);
    check('use localized section name', str_contains($html, 'href="#pagenest-latest">' . $label));
    check('topics and latest work together', str_contains($html, 'href="#topics"'));
    check(
        'public date order and bounds',
        $fixture_queries[0]['orderby'] === ['date' => 'DESC', 'ID' => 'DESC'] &&
            $fixture_queries[0]['posts_per_page'] === 4 &&
            $fixture_queries[0]['has_password'] === false,
    );
    check('four public cards', substr_count($html, '<article class="pagenest-entry ') === 4);
    check('excludes private, locked, draft and page', !preg_match('~/post-100[3456]"~', $html));
}
$first = latest_fixture(['pagenest_home_latest_order' => 0] + $settings, 1, true);
check(
    'latest can precede topics',
    strpos($first, 'data-pagenest-home-module="latest"') < strpos($first, 'id="topics"'),
);
$last = latest_fixture(
    [
        'pagenest_home_latest_order' => 99,
        'pagenest_home_updated_enabled' => true,
        'pagenest_home_featured_enabled' => true,
        'pagenest_home_featured_0' => 1002,
    ] + $settings,
    2,
    true,
);
preg_match_all('/data-pagenest-home-module="([a-z]+)"/', $last, $matches);
check(
    'custom order stays intact',
    $matches[1] === ['topics', 'authors', 'featured', 'updated', 'latest'],
);
check(
    'latest is distinct from recently updated',
    preg_match(
        '/<section [^>]*data-pagenest-home-module="latest"[^>]*id="pagenest-latest"/',
        $last,
    ),
);
$only = latest_fixture(['pagenest_home_topics_enabled' => false] + $settings, 1, true);
check('latest works without topics', !str_contains($only, 'href="#topics"'));
echo count($checks) - $start . " latest article shortcut checks passed\n";
