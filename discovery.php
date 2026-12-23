<?php
/** Search presentation; the optional Companion supplies live results and additional scopes. */
defined('ABSPATH') || exit();
function pagenest_search_kinds(): array
{
    return apply_filters('pagenest_search_kinds', [
        'all' => __('All content', 'pagenest'),
        'post' => __('Articles', 'pagenest'),
        'page' => __('Pages', 'pagenest'),
    ]);
}
function pagenest_search_kind(?array $kinds = null): string
{
    $kind =
        isset($_GET['pn_kind']) && is_string($_GET['pn_kind'])
            ? sanitize_key(wp_unslash($_GET['pn_kind']))
            : 'all';
    return array_key_exists($kind, $kinds ?? pagenest_search_kinds()) ? $kind : 'all';
}
function pagenest_discovery_links(): void
{
    $topics = get_theme_mod('pagenest_topics', []);
    if (!is_array($topics)) {
        return;
    }
    echo '<nav class="pagenest-discovery-links" aria-label="' .
        esc_attr__('Explore topics', 'pagenest') .
        '">';
    foreach (array_slice($topics, 0, 6) as $topic) {
        if (
            !is_array($topic) ||
            empty($topic['title']) ||
            empty($topic['url']) ||
            !esc_url($topic['url'])
        ) {
            continue;
        }
        echo '<a href="' . esc_url($topic['url']) . '">' . esc_html($topic['title']) . '</a>';
    }
    echo '</nav>';
}
// Native WordPress search remains usable without JavaScript or Companion.
add_action('pre_get_posts', static function ($query): void {
    if (is_admin() || !$query->is_main_query() || !$query->is_search()) {
        return;
    }
    $kind = pagenest_search_kind();
    $query->set('post_status', 'publish');
    $query->set('has_password', false);
    $query->set(
        'orderby',
        pagenest_search_param('pn_sort') === 'modified'
            ? ['modified' => 'DESC', 'ID' => 'DESC']
            : 'relevance',
    );
    if (absint(pagenest_search_param('pn_category'))) {
        $query->set('category__in', [absint(pagenest_search_param('pn_category'))]);
    }
    $query->set('post_type', in_array($kind, ['post', 'page'], true) ? $kind : ['post', 'page']);
});
add_action('wp_enqueue_scripts', static function (): void {
    $manifest = require __DIR__ . '/assets/manifest.php';
    wp_enqueue_style(
        'pagenest-discovery',
        get_theme_file_uri('assets/' . $manifest['discovery_css']),
        ['pagenest'],
        null,
    );
    wp_enqueue_script(
        'pagenest-discovery',
        get_theme_file_uri('assets/' . $manifest['discovery_js']),
        [],
        null,
        true,
    );
});

function pagenest_search_param(string $key): string
{
    return isset($_GET[$key]) && is_string($_GET[$key])
        ? mb_substr(sanitize_text_field(wp_unslash($_GET[$key])), 0, 100)
        : '';
}

/** Use the completed main query. Calling have_posts() here would fire loop hooks early. */
function pagenest_search_results_form(string $query): bool
{
    global $wp_query;
    // The header popover precedes this action, the page form follows it.
    return isset($wp_query) &&
        !is_admin() &&
        is_search() &&
        !is_404() &&
        $wp_query->is_main_query() &&
        trim($query) !== '' &&
        did_action('pagenest_header_actions') &&
        !doing_action('pagenest_header_actions');
}

function pagenest_search_scopes(
    string $query,
    string $kind,
    string $category,
    string $series,
): array {
    global $wp_query;
    if (!pagenest_search_results_form($query)) {
        return [];
    }
    // Optional scopes may be unavailable even when their parameters are still in a URL.
    $scopes = [];
    $type = $wp_query->get('post_type');
    if (
        ($kind === 'post' && $type === 'post') ||
        (in_array($kind, ['page', 'tool'], true) && $type === 'page')
    ) {
        $scopes['pn_kind'] = $kind;
    }
    $category_id = absint($category);
    if ($category_id && in_array($category_id, (array) $wp_query->get('category__in'), true)) {
        $scopes['pn_category'] = $category;
    }
    if ($series !== '') {
        $meta = array_column((array) $wp_query->get('meta_query'), 'value', 'key');
        if (($meta['_pagenest_series'] ?? null) === $series) {
            $scopes['pn_series'] = $series;
        }
    }
    return $scopes;
}

function pagenest_search_retry_url(
    string $query,
    string $kind,
    string $category,
    string $series,
): string {
    global $wp_query;
    if (
        !isset($wp_query) ||
        !is_search() ||
        is_404() ||
        $wp_query->post_count !== 0 ||
        $wp_query->found_posts !== 0 ||
        $wp_query->is_paged() ||
        !pagenest_search_scopes($query, $kind, $category, $series)
    ) {
        return '';
    }
    return home_url('/?s=' . rawurlencode($query));
}

/** Only carry forward scopes that are still available in this form. */
function pagenest_search_filter_links(
    string $query,
    array $scopes,
    array $kinds,
    array $categories,
    array $series,
    string $sort,
    bool $has_retry,
): array {
    global $wp_query;
    if (!$scopes || (!$wp_query->post_count && !$has_retry)) {
        return [];
    }
    $labels = [];
    if (isset($scopes['pn_kind'])) {
        $kind = $scopes['pn_kind'];
        if (isset($kinds[$kind]) && ($kind !== 'tool' || $wp_query->get('post__in'))) {
            $labels['pn_kind'] = [__('Content type', 'pagenest'), $kinds[$kind]];
        }
    }
    if (isset($scopes['pn_category'])) {
        foreach ($categories as $term) {
            if ((string) $term->term_id === $scopes['pn_category']) {
                $labels['pn_category'] = [__('Category', 'pagenest'), $term->name];
                break;
            }
        }
    }
    if (isset($scopes['pn_series']) && in_array($scopes['pn_series'], $series, true)) {
        $labels['pn_series'] = [__('Series', 'pagenest'), $scopes['pn_series']];
    }
    // A sort order alone does not restrict the search.
    if (!$labels) {
        return [];
    }
    if (pagenest_search_modified_order($sort)) {
        $scopes['pn_sort'] = $sort;
        $labels['pn_sort'] = [__('Sort', 'pagenest'), __('Recently updated', 'pagenest')];
    }
    if ($has_retry && count($labels) === 1) {
        // The existing retry already leads to this exact search.
        return [];
    }
    $params = ['s' => $query] + array_intersect_key($scopes, $labels);
    $links = [];
    foreach ($labels as $key => [$field, $value]) {
        $remaining = $params;
        unset($remaining[$key]);
        $links[$key] = [
            'url' => pagenest_search_filter_url($remaining),
            'field' => $field,
            'value' => $value,
        ];
    }
    return $links;
}

function pagenest_search_modified_order(string $sort): bool
{
    global $wp_query;
    $order = $wp_query->get('orderby');
    return $sort === 'modified' && is_array($order) && ($order['modified'] ?? '') === 'DESC';
}

/** Rebuild from the home path and applied fields only. Never reuse the incoming URL. */
function pagenest_search_filter_url(array $params): string
{
    $path = '/' . ltrim((string) parse_url(home_url('/'), PHP_URL_PATH), '/\\');
    return $path . '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
}

/** Offer up to three categories represented by public cards in this result set. */
function pagenest_search_category_links(
    string $query,
    array $categories,
    array $scopes,
    array $series,
    string $sort,
): array {
    global $wp_query;
    if (
        !$categories ||
        !pagenest_search_results_form($query) ||
        is_archive() ||
        $query !== $wp_query->get('s') ||
        mb_strlen($query) > 100 ||
        preg_match('/[\x00-\x1f\x7f]/', $query) ||
        $wp_query->post_count < 2 ||
        $wp_query->get('post_status') !== 'publish' ||
        $wp_query->get('has_password') !== false ||
        !in_array('post', (array) $wp_query->get('post_type'), true) ||
        $wp_query->get('category__in') ||
        !$wp_query->get('cache_results', true) ||
        !$wp_query->get('update_post_term_cache', true) ||
        (isset($scopes['pn_series']) && !in_array($scopes['pn_series'], $series, true))
    ) {
        return [];
    }
    $ids = [];
    foreach (array_slice($wp_query->posts, 0, 12) as $post) {
        if (
            $post instanceof WP_Post &&
            $post->post_type === 'post' &&
            $post->post_status === 'publish' &&
            $post->post_password === '' &&
            $post->ID > 0
        ) {
            $ids[] = $post->ID;
        }
    }
    if (count($ids) < 2) {
        return [];
    }
    // Skip cold entries. The same filtered first category must also appear on the card.
    $cached = wp_cache_get_multiple($ids, 'category_relationships');
    $available = array_column($categories, 'name', 'term_id');
    $names = array_count_values(array_filter($available, 'is_string'));
    $params = ['s' => $query];
    if (($scopes['pn_kind'] ?? '') === 'post') {
        $params['pn_kind'] = 'post';
    }
    if (isset($scopes['pn_series'])) {
        $params['pn_series'] = $scopes['pn_series'];
    }
    if (pagenest_search_modified_order($sort)) {
        $params['pn_sort'] = 'modified';
    }
    $links = [];
    foreach ($ids as $id) {
        if (empty($cached[$id]) || !is_array($cached[$id])) {
            continue;
        }
        $first = $cached[$id][0] ?? null;
        if (count($cached[$id]) === 1 && is_int($first) && isset($links[$first])) {
            continue;
        }
        $term = get_the_category($id)[0] ?? null;
        $key = (int) ($term->term_id ?? 0);
        $label = $available[$key] ?? '';
        if (
            $key < 1 ||
            isset($links[$key]) ||
            !in_array($key, $cached[$id], true) ||
            !is_string($label) ||
            $label === '' ||
            $label !== ($term->name ?? null) ||
            $names[$label] !== 1
        ) {
            continue;
        }
        $links[$key] = [
            'name' => $label,
            'url' => pagenest_search_filter_url($params + ['pn_category' => $key]),
        ];
        if (count($links) === 3) {
            break;
        }
    }
    return count($links) > 1 ? $links : [];
}

/** Escaping happens before adding the one supported highlight element. */
function pagenest_search_highlight(string $text): string
{
    $query = get_search_query(false);
    if ($query === '') {
        return esc_html($text);
    }
    $parts = preg_split(
        '/(' . preg_quote($query, '/') . ')/iu',
        $text,
        -1,
        PREG_SPLIT_DELIM_CAPTURE,
    );
    if ($parts === false) {
        return esc_html($text);
    }
    $out = '';
    foreach ($parts as $i => $part) {
        $out .= $i % 2 ? '<mark>' . esc_html($part) . '</mark>' : esc_html($part);
    }
    return $out;
}
function pagenest_search_result_details($post): string
{
    $query = get_search_query(false);
    $text = '';
    foreach ([$post->post_excerpt ?? '', $post->post_content] as $saved) {
        // Inspect saved text only. Shortcode output can contain private or dynamic data.
        if (
            preg_match(
                '/\[\/?[a-zA-Z][^\]]*\]/',
                preg_replace('/\[(?:[a-zA-Z][0-9]*\s*,\s*)+[a-zA-Z][0-9]*\s*\]/', '', $saved),
            )
        ) {
            continue;
        }
        $saved = preg_replace('#<(script|style)\b[^>]*>.*?</\1\s*>#is', '', $saved);
        $text = trim(
            preg_replace(
                '/\s+/u',
                ' ',
                html_entity_decode(wp_strip_all_tags($saved), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            ),
        );
        if ($text !== '') {
            break;
        }
    }
    $position = mb_stripos($text, $query);
    $start = $position === false ? 0 : max(0, $position - 50);
    $excerpt = ($start ? '…' : '') . mb_substr($text, $start, 180);
    return (string) apply_filters('pagenest_search_excerpt', $excerpt, $post, $query);
}
