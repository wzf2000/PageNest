<?php
/** Preserve core icon semantics while delivering native toolbar glyphs inline. */
if (!defined('ABSPATH')) {
    exit();
}

function pagenest_toolbar_icons_src($src, $handle)
{
    if (
        $handle !== 'dashicons' ||
        !is_string($src) ||
        is_admin() ||
        !is_user_logged_in() ||
        !is_admin_bar_showing() ||
        (defined('SCRIPT_DEBUG') && SCRIPT_DEBUG)
    ) {
        return $src;
    }
    $styles = wp_styles();
    $registered = $styles->registered['dashicons'] ?? null;
    $core_path = '/' . WPINC . '/css/dashicons.min.css';
    // Replaced registrations and URLs from earlier filters retain their own behavior.
    if (!$registered || $registered->src !== $core_path) {
        return $src;
    }
    $end = strcspn($src, '?#');
    if (substr($src, 0, $end) !== site_url() . $core_path) {
        return $src;
    }
    $manifest = require __DIR__ . '/assets/toolbar-icons/manifest.php';
    $core_file = ABSPATH . WPINC . '/css/dashicons.min.css';
    if (!is_readable($core_file) || hash_file('sha256', $core_file) !== $manifest['core_sha256']) {
        return $src;
    }
    $asset = '/assets/toolbar-icons/' . $manifest['css'];
    if (!is_readable(__DIR__ . $asset)) {
        return $src;
    }
    return get_template_directory_uri() . $asset . substr($src, $end);
}
add_filter('style_loader_src', 'pagenest_toolbar_icons_src', PHP_INT_MAX, 2);
