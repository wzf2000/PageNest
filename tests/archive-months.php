<?php
/** Archive regression checks using site-local synthetic dates and the bundled translations. */
define('ABSPATH', __DIR__);
require __DIR__ . '/i18n-stubs.php';
require __DIR__ . '/../reading.php';

function archive_check($ok, $message)
{
    if (!$ok) {
        throw new RuntimeException($message);
    }
}
function get_posts($args)
{
    $GLOBALS['queries'][] = $args;
    return $GLOBALS['entries'];
}
function get_the_date($format, $post)
{
    return (new DateTimeImmutable($post->post_date))->format($format);
}
function get_permalink($post)
{
    return '/entry-' . $post->ID . '/';
}
function pagenest_url($url)
{
    return $url;
}
function esc_html($value)
{
    return htmlspecialchars((string) $value, ENT_QUOTES);
}
function esc_attr($value)
{
    return esc_html($value);
}
function esc_url($url)
{
    return esc_html($url);
}
function number_format_i18n($value)
{
    return number_format($value);
}
function wp_print_inline_script_tag($script, $attributes)
{
    echo '<script id="' . esc_attr($attributes['id']) . '">' . $script . '</script>';
}
function wp_tag_cloud($args)
{
    echo '<a href="/topic/">Topic</a>';
}
function archive_fixture($months, $locale = 'zh_CN')
{
    global $fixture_locale, $entries, $queries;
    $fixture_locale = $locale;
    $queries = [];
    $entries = [];
    foreach ($months as $index => $month) {
        $entries[] = (object) [
            'ID' => $index,
            'post_date' => $month . '-01 00:05:00',
            'post_date_gmt' => (new DateTimeImmutable($month . '-01 00:05:00 +0800'))
                ->setTimezone(new DateTimeZone('UTC'))
                ->format('Y-m-d H:i:s'),
            'post_title' => 'Notes <example> & reading ' . $index,
        ];
    }
    ob_start();
    pagenest_archives();
    $html = ob_get_clean();
    archive_check(
        $queries === [
            [
                'post_type' => 'post',
                'post_status' => 'publish',
                'numberposts' => -1,
                'orderby' => 'date',
                'order' => 'DESC',
                'suppress_filters' => false,
            ],
        ],
        'The existing filtered publication query must run exactly once',
    );
    archive_check(substr_count($html, '</li>') === count($months), 'Every result retained');
    archive_check(!str_contains($html, '<example>'), 'Escaped title');
    return $html;
}

$dates = ['2026-10', '2026-10', '2026-01', '2025-12', '2024-05', '2024-01', '2018-03'];
$empty = archive_fixture([]);
archive_check(!str_contains($empty, '<section') && !str_contains($empty, '<details'), 'Empty');
$short = archive_fixture(array_slice($dates, 0, 6));
archive_check(
    !str_contains($short, '<details') && !str_contains($short, 'pagenest-archive-switch'),
    'Five distinct months need neither an index nor section links',
);
$long = archive_fixture($dates);
archive_check(substr_count($long, '<summary') === 1 && str_contains($long, '按年月直达'), 'Index');
archive_check(substr_count($long, '<strong>') === 4, 'Year groups');
archive_check(
    substr_count($long, 'id="pagenest-archive-return"') === 1 &&
        substr_count($long, ' data-archive-post="') === count($dates) &&
        !str_contains($short, 'data-archive-post') &&
        !str_contains($short, '<script') &&
        !str_contains($empty, '<script'),
    'Only indexed archives have row identifiers and a single return handler',
);
$index_html = strstr($long, '</details>', true);
$months = array_values(array_unique($dates));
archive_check(
    substr_count($long, 'class="pagenest-archive-switch"') === count($months),
    'One group per target',
);
foreach ($months as $i => $month) {
    $id = 'pagenest-archive-' . $month;
    archive_check(substr_count($index_html, 'href="#' . $id . '"') === 1, 'Link ' . $month);
    archive_check(substr_count($long, 'id="' . $id . '" tabindex="-1"') === 1, 'Target ' . $month);
    archive_check(
        preg_match(
            '~<nav class="pagenest-archive-switch" aria-labelledby="' . $id . '">(.*?)</nav>~s',
            $long,
            $group,
        ) === 1,
        'The heading labels its section links',
    );
    preg_match_all('~href="#pagenest-archive-([^"]+)"~', $group[1], $links);
    $expected = array_filter([$months[$i - 1] ?? null, 'index', $months[$i + 1] ?? null]);
    archive_check(
        $links[1] === array_values($expected),
        'Adjacent non-empty months including gaps and endpoints ' . $month,
    );
}
archive_check(str_contains($long, 'aria-label="2026年1月">1月</a>'), 'Local month at UTC boundary');
$filtered = archive_fixture([...$dates, '2026-01']);
archive_check(substr_count($filtered, 'id="pagenest-archive-2026-01"') === 1, 'No duplicate IDs');
archive_check(
    substr_count($filtered, 'class="pagenest-archive-switch"') === count($months),
    'Repeated months add no extra link group',
);
archive_check(
    str_contains($filtered, 'href="#pagenest-archive-2024-05">2024年5月</a>'),
    'A neighbor is labeled with the destination year and month',
);
preg_match_all('~/entry-(\d+)/~', $filtered, $ids);
archive_check($ids[1] === array_map('strval', range(0, count($dates))), 'Filter order preserved');
$traditional = archive_fixture($dates, 'zh_TW');
archive_check(
    str_contains($traditional, '按年月直達') && str_contains($traditional, '返回目錄'),
    'Traditional Chinese',
);
$english = archive_fixture($dates, 'en_US');
archive_check(
    str_contains($english, 'Jump to month') &&
        str_contains($english, 'Return to contents') &&
        str_contains($english, 'href="#pagenest-archive-2018-03" aria-label="March 2018">Mar</a>'),
    'Localized month labels and stable IDs',
);
if (($argv[1] ?? '') === '--html') {
    // Keep ample articles after each destination for real fragment scrolling in both viewports.
    echo archive_fixture(
        array_merge(...array_map(fn($month) => array_fill(0, 10, $month), $months)),
    );
} else {
    echo "Archive index, adjacent months, single query, local dates, filter order, thresholds and locales passed\n";
}
