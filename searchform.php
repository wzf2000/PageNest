<?php
$id = wp_unique_id('pagenest-search-');
$endpoint = apply_filters('pagenest_search_endpoint', '');
$series = apply_filters('pagenest_search_series', []);
$kinds = pagenest_search_kinds();
$kind = pagenest_search_kind($kinds);
$selected_category = pagenest_search_param('pn_category');
$selected_sort = pagenest_search_param('pn_sort');
$selected_series = pagenest_search_param('pn_series');
$advanced = absint($selected_category) || $selected_sort === 'modified' || $selected_series !== '';
$query = get_search_query(false);
$categories = get_categories(['hide_empty' => true]);
$retry_url = pagenest_search_retry_url($query, $kind, $selected_category, $selected_series);
$scopes = pagenest_search_scopes($query, $kind, $selected_category, $selected_series);
$narrow = pagenest_search_category_links($query, $categories, $scopes, $series, $selected_sort);
$links = pagenest_search_filter_links(
    $query,
    $scopes,
    $kinds,
    $categories,
    $series,
    $selected_sort,
    $retry_url !== '',
);
?>
<form class="pagenest-search<?php echo $series
    ? ' pagenest-search-has-series'
    : ''; ?>" role="search" method="get" action="<?php echo esc_url(home_url('/')); ?>" <?php if (
    $endpoint
): ?>data-pagenest-search-endpoint="<?php echo esc_url($endpoint); ?>" <?php endif; ?>>
    <div class="pagenest-search-query"><label for="<?php echo esc_attr(
        $id,
    ); ?>"><?php echo esc_html__('Search this site', 'pagenest'); ?></label>
        <div class="pagenest-search-input-row"><input id="<?php echo esc_attr(
            $id,
        ); ?>" type="search" name="s" value="<?php echo esc_attr(
    $query,
); ?>" placeholder="<?php echo esc_attr__(
    'Title, keywords…',
    'pagenest',
); ?>" maxlength="100" autocomplete="off"><button type="submit"><?php echo esc_html__(
    'Search',
    'pagenest',
); ?></button></div>
    </div>
    <div class="pagenest-search-toolbar">
        <div class="pagenest-search-filters">
            <div class="pagenest-search-field"><label for="<?php echo esc_attr(
                $id,
            ); ?>-kind"><?php echo esc_html__(
    'Content type',
    'pagenest',
); ?></label><select id="<?php echo esc_attr($id); ?>-kind" name="pn_kind"><?php foreach (
    $kinds
    as $value => $label
): ?><option value="<?php echo esc_attr($value); ?>" <?php selected(
    $kind,
    $value,
); ?>><?php echo esc_html($label); ?></option><?php endforeach; ?></select></div>
        </div>
        <details class="pagenest-search-advanced" <?php if (
            $advanced &&
            !$links
        ): ?>open<?php endif; ?>>
            <summary><?php echo esc_html__('More filters', 'pagenest'); ?></summary>
            <div class="pagenest-search-filters">
                <div class="pagenest-search-field">
                    <label for="<?php echo esc_attr($id); ?>-category"><?php echo esc_html__(
    'Category',
    'pagenest',
); ?></label>
                    <select id="<?php echo esc_attr($id); ?>-category" name="pn_category">
                        <option value="0"><?php echo esc_html__(
                            'All categories',
                            'pagenest',
                        ); ?></option><?php foreach (
    $categories
    as $category
): ?><option value="<?php echo esc_attr($category->term_id); ?>" <?php selected(
    $selected_category,
    $category->term_id,
); ?>><?php echo esc_html($category->name); ?></option><?php endforeach; ?>
                    </select>
                </div>
                <div class="pagenest-search-field">
                    <label for="<?php echo esc_attr($id); ?>-sort"><?php echo esc_html__(
    'Sort',
    'pagenest',
); ?></label>
                    <select id="<?php echo esc_attr($id); ?>-sort" name="pn_sort">
                        <option value="relevance"><?php echo esc_html__(
                            'Relevance',
                            'pagenest',
                        ); ?></option>
                        <option value="modified" <?php selected(
                            $selected_sort,
                            'modified',
                        ); ?>><?php echo esc_html__('Recently updated', 'pagenest'); ?></option>
                    </select>
                </div>
                <?php if (
                    $series
                ): ?><div class="pagenest-search-field"><label for="<?php echo esc_attr(
    $id,
); ?>-series"><?php echo esc_html__('Series', 'pagenest'); ?></label><input id="<?php echo esc_attr(
    $id,
); ?>-series" name="pn_series" value="<?php echo esc_attr(
    $selected_series,
); ?>" maxlength="100" list="<?php echo esc_attr(
    $id,
); ?>-series-list"><datalist id="<?php echo esc_attr($id); ?>-series-list"><?php foreach (
    $series
    as $value
): ?><option value="<?php echo esc_attr(
    $value,
); ?>"><?php endforeach; ?></datalist></div><?php endif; ?>
            </div>
            <?php pagenest_discovery_links(); ?>
        </details>
    </div>
    <p class="pagenest-search-status" role="status" aria-live="polite"></p>
    <ul class="pagenest-search-suggestions" aria-label="<?php echo esc_attr__(
        'Search suggestions',
        'pagenest',
    ); ?>" hidden></ul>
</form>
<?php if ($links): ?>
<div class="pagenest-search-active">
    <?php foreach ($links as $key => $link):
        $action = __('Close', 'pagenest') . ' ' . $link['field'] . ' ' . $link['value']; ?>
    <a class="pagenest-search-remove no-prefetch" rel="nofollow" href="<?php echo esc_url(
        $link['url'],
    ); ?>" aria-label="<?php echo esc_attr($action); ?>" title="<?php echo esc_attr($action); ?>">
        <?php if ($key === 'pn_category' || $key === 'pn_series'): ?><small><?php echo esc_html(
    $link['field'],
); ?></small><?php endif; ?>
        <bdi><?php echo esc_html($link['value']); ?></bdi>
        <span aria-hidden="true">×</span>
    </a>
    <?php
    endforeach; ?>
</div>
<?php endif; ?>
<?php if ($narrow): ?>
<div class="pagenest-search-narrow">
    <span><?php echo esc_html__('Filter by category', 'pagenest'); ?></span>
    <?php foreach ($narrow as $choice): ?>
    <a class="no-prefetch" rel="nofollow" referrerpolicy="no-referrer" href="<?php echo esc_url(
        $choice['url'],
    ); ?>" aria-label="<?php echo esc_attr(
    sprintf(__('Search only in %s', 'pagenest'), $choice['name']),
); ?>" title="<?php echo esc_attr($choice['name']); ?>"><bdi><?php echo esc_html(
    $choice['name'],
); ?></bdi></a>
    <?php endforeach; ?>
</div>
<?php endif; ?>
<?php if ($retry_url !== ''): ?>
<a class="pagenest-search-retry no-prefetch" rel="nofollow" href="<?php echo esc_url(
    $retry_url,
); ?>"><?php echo esc_html__(
    'Clear filters and search again with the original keywords',
    'pagenest',
); ?></a>
<?php endif; ?>
