<?php
if (!defined('ABSPATH')) {
    exit();
}
require_once __DIR__ . '/i18n.php';
require_once __DIR__ . '/inc.php';
require_once __DIR__ . '/product.php';
require_once __DIR__ . '/design.php';
require_once __DIR__ . '/reading.php';
require_once __DIR__ . '/account-navigation.php';
require_once __DIR__ . '/reading-tools.php';
require_once __DIR__ . '/appearance.php';
require_once __DIR__ . '/fonts.php';
require_once __DIR__ . '/toolbar-icons.php';
require_once __DIR__ . '/discovery.php';
require_once __DIR__ . '/browsing.php';
require_once __DIR__ . '/home-sections.php';
require_once __DIR__ . '/reader-preferences.php';
require_once __DIR__ . '/presentation.php';
require_once __DIR__ . '/regions.php';
add_action('after_setup_theme', static function () {
    load_theme_textdomain('pagenest', get_template_directory() . '/languages');
    add_theme_support('title-tag');
    add_theme_support('automatic-feed-links');
    add_theme_support('post-thumbnails');
    add_theme_support('custom-logo', [
        'height' => 36,
        'width' => 36,
        'flex-height' => true,
        'flex-width' => true,
    ]);
    add_theme_support('html5', [
        'search-form',
        'comment-form',
        'comment-list',
        'gallery',
        'caption',
        'style',
        'script',
    ]);
    add_theme_support('pagenest-independent-layout');
    add_theme_support('pagenest-reading-slots');
    add_theme_support('pagenest-account-actions');
    add_editor_style('assets/content.css');
    add_editor_style('assets/appearance.css');
    register_nav_menu('pagenest_primary', __('Site navigation', 'pagenest'));
    register_nav_menu('pagenest_footer', __('Footer navigation', 'pagenest'));
});
add_filter('body_class', static function ($classes) {
    $classes[] = 'pagenest-site';
    return $classes;
});
// WordPress 6.9+ supplies the actual resolved template. Older versions, child
// themes and custom templates keep the full set. Extensions can opt back in
// with __return_true or enqueue the registered handles as dependencies.
add_action('wp_before_include_template', static function ($template) {
    if (
        is_singular('post') ||
        is_child_theme() ||
        is_preview() ||
        is_customize_preview() ||
        !in_array(
            $template,
            [
                __DIR__ . '/index.php',
                __DIR__ . '/front-page.php',
                __DIR__ . '/singular.php',
                __DIR__ . '/page-archives.php',
            ],
            true,
        )
    ) {
        return;
    }
    // The header script manages the native toolbar and the post reading grid.
    if (!is_user_logged_in() && !is_admin_bar_showing()) {
        add_filter('pagenest_enqueue_header_reading', '__return_false', 0);
    }
    // Search cards and 404 recovery render no article body. A mixed taxonomy
    // query can show rich descriptions, and a page region can contain code.
    if (
        $template === __DIR__ . '/index.php' &&
        (is_search() || is_404()) &&
        !is_singular() &&
        !is_archive() &&
        !get_theme_mod('pagenest_region_after_header_source') &&
        !get_theme_mod('pagenest_region_before_footer_source')
    ) {
        add_filter('pagenest_enqueue_content_assets', '__return_false', 0);
    }
});
add_action('wp_enqueue_scripts', static function () {
    if (is_singular() && comments_open() && get_option('thread_comments')) {
        wp_enqueue_script('comment-reply');
    }
    $manifest = require __DIR__ . '/assets/manifest.php';
    wp_enqueue_style('pagenest', get_theme_file_uri('assets/' . $manifest['css']), [], null);
    $style = wp_register_style(
        'pagenest-content',
        get_theme_file_uri('assets/' . $manifest['content']),
        ['pagenest'],
        null,
    );
    $script = wp_register_script(
        'pagenest-content',
        get_theme_file_uri('assets/' . $manifest['content_js']),
        [],
        null,
        true,
    );
    if (!$style || !$script || apply_filters('pagenest_enqueue_content_assets', true)) {
        wp_enqueue_style('pagenest-content');
        wp_enqueue_script('pagenest-content');
    }
    wp_enqueue_script('pagenest', get_theme_file_uri('assets/' . $manifest['js']), [], null, true);
    $image = wp_get_attachment_image_url(
        (int) get_theme_mod('pagenest_hero_attachment', 0),
        'full',
    );
    if ($image) {
        wp_add_inline_style(
            'pagenest',
            ':root{--pagenest-hero-image:url("' . esc_url_raw($image) . '")}',
        );
    }
});
add_action(
    'wp_head',
    static function () {
        if (wp_script_is('pagenest', 'enqueued')) {
            pagenest_initialize_navigation();
        }
    },
    2,
);
// Fetch navigation while the page arrives. Only hint the theme's unversioned script URL.
add_filter('wp_preload_resources', static function ($resources) {
    $script = wp_scripts()->registered['pagenest'] ?? null;
    if ($script?->src && $script->ver === null && wp_script_is('pagenest', 'enqueued')) {
        $resources[] = [
            'href' => apply_filters('script_loader_src', $script->src, 'pagenest'),
            'as' => 'script',
        ];
    }
    return $resources;
});
// Keep header controls usable if a later footer payload is interrupted.
add_action(
    'wp_footer',
    static function () {
        // The dialog adapter is shared even without the reading header.
        foreach (
            ['pagenest', 'pagenest-presentation', 'pagenest-overlays', 'pagenest-header-reading']
            as $handle
        ) {
            if (wp_script_is($handle, 'enqueued') && !wp_script_is($handle, 'done')) {
                wp_scripts()->do_items([$handle]);
            }
        }
    },
    2,
);
// Prevent logged-in variants being reused as an anonymous page.
add_action('template_redirect', static function () {
    if (is_user_logged_in()) {
        if (!defined('DONOTCACHEPAGE')) {
            define('DONOTCACHEPAGE', true);
        }
        nocache_headers();
    }
});

add_action('wp_enqueue_scripts', static function () {
    if (is_singular()) {
        $manifest = require __DIR__ . '/assets/manifest.php';
        wp_enqueue_script(
            'pagenest-reading',
            get_theme_file_uri('assets/' . $manifest['reading']),
            [],
            null,
            true,
        );
    }
});
// Use the horizontal widget wherever it fits, compact only in narrow forms.
add_filter(
    'comment_form_submit_button',
    static function ($html) {
        return preg_replace_callback(
            '/<span\b[^>]*\bclass="[^"]*cf-turnstile-comments[^"]*"[^>]*><\/span>/i',
            static function ($m) {
                $widget = preg_replace('/\bdata-size="[^"]*"/', 'data-size="normal"', $m[0]);
                return $widget .
                    '<script>(function(){var el=document.currentScript.previousElementSibling;if(el&&el.parentElement.clientWidth<300)el.dataset.size="compact";})();</script>';
            },
            $html,
        );
    },
    110,
);

require_once __DIR__ . '/customizer.php';

require_once __DIR__ . '/login.php';

add_action('admin_enqueue_scripts', static function ($screen) {
    if (!in_array($screen, ['post.php', 'post-new.php'], true)) {
        return;
    }
    $manifest = require __DIR__ . '/assets/manifest.php';
    wp_enqueue_style(
        'pagenest-content-preview',
        get_theme_file_uri('assets/' . $manifest['content']),
        [],
        null,
    );
    wp_enqueue_script(
        'pagenest-content-preview',
        get_theme_file_uri('assets/' . $manifest['content_js']),
        [],
        null,
        true,
    );
});
