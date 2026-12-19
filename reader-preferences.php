<?php
if (!defined('ABSPATH')) {
    exit();
}
/** Visitor preferences are local to the browser, separate from theme settings. */
function pagenest_reader_preferences_controls()
{
    if (!is_singular('post') || post_password_required()) {
        return;
    }
    static $instance = 0;
    $instance++;
    $groups = [
        'size' => [
            __('Font size', 'pagenest'),
            ['default' => __('Default', 'pagenest'), '18' => '18', '20' => '20', '22' => '22'],
        ],
        'width' => [
            __('Article width', 'pagenest'),
            [
                'default' => __('Default', 'pagenest'),
                'compact' => __('Compact', 'pagenest'),
                'wide' => __('Wide', 'pagenest'),
            ],
        ],
        'palette' => [
            __('Reading palette', 'pagenest'),
            [
                'default' => __('Default', 'pagenest'),
                'paper' => __('Warm paper', 'pagenest'),
                'dark' => __('Dark', 'pagenest'),
            ],
        ],
    ];
    echo '<details class="pagenest-reader-preferences" data-pagenest-reader-preferences hidden><summary>' .
        esc_html__('Reading settings', 'pagenest') .
        '</summary><div class="pagenest-reader-options">';
    foreach ($groups as $key => [$label, $options]) {
        echo '<fieldset class="pagenest-reader-group"><legend>' .
            esc_html($label) .
            '</legend><div class="pagenest-reader-choices pagenest-reader-choices-' .
            esc_attr($key) .
            '">';
        foreach ($options as $value => $text) {
            echo '<label class="pagenest-reader-choice"><input type="radio" name="pagenest-reader-' .
                esc_attr($key . '-' . $instance) .
                '" data-reader-preference="' .
                esc_attr($key) .
                '" value="' .
                esc_attr($value) .
                '"' .
                ($value === 'default' ? ' checked' : '') .
                '>';
            if ($key === 'palette') {
                echo '<span aria-hidden="true" class="pagenest-palette-preview" data-preview="' .
                    esc_attr($value) .
                    '"></span>';
            }
            echo '<span>' . esc_html($text) . '</span></label>';
        }
        echo '</div></fieldset>';
    }
    echo '<div class="pagenest-reader-footer"><button type="button" data-reader-reset>' .
        esc_html__('Restore defaults', 'pagenest') .
        '</button><p><span class="pagenest-reader-hint">' .
        esc_html__('Device reading preferences are kept in this browser.', 'pagenest') .
        '</span><span class="pagenest-reader-status" role="status" aria-live="polite"></span></p></div></div></details>';
}
add_action('pagenest_reading_actions', 'pagenest_reader_preferences_controls', 20);
add_action('wp_enqueue_scripts', static function () {
    if (!is_singular('post') || post_password_required()) {
        return;
    }
    $manifest = require __DIR__ . '/assets/manifest.php';
    wp_enqueue_style(
        'pagenest-reader-preferences',
        get_theme_file_uri('assets/' . $manifest['reader_preferences_css']),
        ['pagenest-content'],
        null,
    );
    wp_enqueue_script(
        'pagenest-reader-preferences',
        get_theme_file_uri('assets/' . $manifest['reader_preferences_js']),
        [],
        null,
        true,
    );
});

/** Only inspect stored static blocks. Never render shortcodes or query other posts for assets. */
function pagenest_has_native_code(array $blocks): bool
{
    foreach ($blocks as $block) {
        $type = $block['blockName'];
        if (
            in_array(
                $type,
                ['core/group', 'core/columns', 'core/column', 'core/quote', 'core/details'],
                true,
            )
        ) {
            if (pagenest_has_native_code($block['innerBlocks'])) {
                return true;
            }
            continue;
        }
        if (!in_array($type, ['core/code', 'core/html', 'core/freeform', null], true)) {
            continue;
        }
        $html = $block['innerHTML'];
        if (stripos($html, '<pre') === false || !preg_match('~</code>\s*</pre>~i', $html)) {
            continue;
        }
        $tags = WP_HTML_Processor::create_fragment($html);
        while ($tags && $tags->next_tag('PRE')) {
            // Unknown wrappers may own the code (teaching panels, tools, templates).
            if (
                $tags->get_current_depth() !== 3 ||
                $tags->get_attribute('contenteditable') !== null ||
                $tags->get_attribute('data-mbb-teaching') !== null ||
                preg_match(
                    '/(?:^|\s)(?:wp-block-mbb-|mbb-|pagenest-)/i',
                    (string) $tags->get_attribute('class'),
                )
            ) {
                continue;
            }
            if (
                $tags->next_tag(['tag_closers' => 'visit']) &&
                $tags->matches_breadcrumbs(['PRE', 'CODE']) &&
                !$tags->has_class('mbb-tex') &&
                $tags->get_attribute('data-mbb-code-lines') === null &&
                $tags->get_attribute('contenteditable') === null &&
                $tags->next_token() &&
                $tags->get_token_type() === '#text' &&
                trim($tags->get_modifiable_text()) !== ''
            ) {
                return true;
            }
        }
    }
    return false;
}

function pagenest_enqueue_native_code(): void
{
    if (!is_singular('post') || is_admin() || is_preview() || is_feed() || is_embed()) {
        return;
    }
    $post = get_queried_object();
    if (
        !($post instanceof WP_Post) ||
        $post->post_type !== 'post' ||
        $post->post_status !== 'publish' ||
        $post->post_password !== '' ||
        post_password_required($post) ||
        !is_string($post->post_content) ||
        stripos($post->post_content, '<pre') === false ||
        stripos($post->post_content, '<code') === false ||
        str_contains($post->post_content, '<!--nextpage-->') ||
        !method_exists('WP_HTML_Processor', 'get_current_depth') ||
        (function_exists('mbb_managed') && mbb_managed($post->ID)) ||
        !pagenest_has_native_code(parse_blocks($post->post_content))
    ) {
        return;
    }
    $assets = require __DIR__ . '/assets/manifest.php';
    if (!isset($assets['native_code_css'], $assets['native_code_js'])) {
        return;
    }
    wp_enqueue_style(
        'pagenest-native-code',
        get_theme_file_uri('assets/' . $assets['native_code_css']),
        ['pagenest-content'],
        null,
    );
    wp_enqueue_script(
        'pagenest-native-code',
        get_theme_file_uri('assets/' . $assets['native_code_js']),
        [],
        null,
        true,
    );
    // Translate on the external tag without an inline script or a global payload.
    add_filter('wp_script_attributes', static function ($attributes) {
        if (($attributes['id'] ?? '') === 'pagenest-native-code-js') {
            $attributes['data-pagenest-wrap-code'] = __('Wrap lines', 'pagenest');
        }
        return $attributes;
    });
}
add_action('wp_enqueue_scripts', 'pagenest_enqueue_native_code', 20);
