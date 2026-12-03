<?php
/** Preserve core icon semantics while delivering native toolbar glyphs inline. */
if (!defined('ABSPATH')) {
    exit();
}

function pagenest_toolbar_icons_usable_url($url)
{
    return is_string($url) && $url !== '' && !preg_match('/[\x00-\x20\x7f"<>\\\\]/', $url);
}

function pagenest_toolbar_icons_font_sources($manifest)
{
    $woff = get_template_directory_uri() . '/assets/toolbar-icons/' . $manifest['woff'];
    $ttf = includes_url('fonts/dashicons.ttf');
    if (!pagenest_toolbar_icons_usable_url($woff) || !pagenest_toolbar_icons_usable_url($ttf)) {
        return null;
    }
    return [$woff, $ttf];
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
    $base = '/assets/toolbar-icons/';
    $standalone = pagenest_toolbar_icons_font_sources($manifest) === null;
    $asset = $base . ($standalone ? $manifest['standalone_css'] : $manifest['css']);
    if (!is_readable(__DIR__ . $asset)) {
        return $src;
    }
    return get_template_directory_uri() . $asset . substr($src, $end);
}
add_filter('style_loader_src', 'pagenest_toolbar_icons_src', PHP_INT_MAX, 2);

function pagenest_toolbar_icons_font_fallback($tag, $handle, $href, $media)
{
    if ($handle !== 'dashicons' || $tag === '') {
        return $tag;
    }
    $manifest = require __DIR__ . '/assets/toolbar-icons/manifest.php';
    $assets = get_template_directory_uri() . '/assets/toolbar-icons/';
    if (substr($href, 0, strcspn($href, '?#')) !== $assets . $manifest['css']) {
        return $tag;
    }
    $sources = pagenest_toolbar_icons_font_sources($manifest);
    if ($sources === null) {
        return $tag;
    }
    [$woff, $ttf] = $sources;
    // A retained tab may first open a submenu after rollback removed the theme font.
    // Only prefer the core WOFF2 whose complete glyph set was checked at build time.
    $fonts = 'url("' . $woff . '") format("woff"),url("' . $ttf . '") format("truetype")';
    $file = ABSPATH . WPINC . '/fonts/dashicons.woff2';
    if (
        is_file($file) &&
        is_readable($file) &&
        hash_file('sha256', $file) === ($manifest['core_woff2_sha256'] ?? null)
    ) {
        $woff2 = includes_url('fonts/dashicons.woff2');
        if (pagenest_toolbar_icons_usable_url($woff2)) {
            $fonts = 'url("' . $woff2 . '") format("woff2"),' . $fonts;
        }
    }
    $rule =
        '@font-face{font-family:dashicons;src:' .
        $fonts .
        ';font-weight:400;font-style:normal;unicode-range:' .
        $manifest['full_unicode_range'] .
        '}';
    return '<style id="pagenest-toolbar-font" media="' .
        esc_attr($media) .
        '">' .
        $rule .
        "</style>\n" .
        $tag;
}
add_filter('style_loader_tag', 'pagenest_toolbar_icons_font_fallback', PHP_INT_MAX, 4);
