<?php
if (!defined('ABSPATH')) {
    exit();
}
/** Extensions may provide post objects or IDs; visibility is checked after filtering. */
function pagenest_related($id)
{
    $id = absint($id);
    $cats = wp_get_post_categories($id);
    $related = $cats
        ? get_posts([
            'post_type' => 'post',
            'post_status' => 'publish',
            'posts_per_page' => 3,
            'post__not_in' => [$id],
            'category__in' => $cats,
            'ignore_sticky_posts' => true,
        ])
        : [];
    $related = apply_filters('pagenest_related_posts', $related, $id);
    $out = [];
    foreach (is_array($related) ? $related : [] as $candidate) {
        $post_id = $candidate instanceof WP_Post ? $candidate->ID : $candidate;
        if (!is_numeric($post_id)) {
            continue;
        }
        $post_id = absint($post_id);
        $post = get_post($post_id);
        if (
            !$post ||
            $post_id === $id ||
            isset($out[$post_id]) ||
            $post->post_type !== 'post' ||
            post_password_required($post) ||
            ($post->post_status !== 'publish' &&
                !($post->post_status === 'private' && current_user_can('read_post', $post_id)))
        ) {
            continue;
        }
        $out[$post_id] = $post;
        if (count($out) === 3) {
            break;
        }
    }
    return array_values($out);
}
function pagenest_side($single = false)
{
    ?><aside class="pagenest-sidebar" aria-label="<?php echo esc_attr(
    $single ? __('Reading navigation', 'pagenest') : __('Article navigation', 'pagenest'),
); ?>"><?php if ($single): ?><div class="pagenest-reading-rail">
        <div class="pagenest-reading-actions" data-pagenest-reading-actions><?php do_action(
            'pagenest_reading_actions',
            get_queried_object_id(),
        ); ?></div>
        <div class="pagenest-reading-panel" data-pagenest-reading-panel hidden></div>
        <details class="pagenest-toc" hidden open>
            <summary><?php echo esc_html__('Table of contents', 'pagenest'); ?></summary>
            <nav aria-label="<?php echo esc_attr__('Table of contents', 'pagenest'); ?>"></nav>
        </details><?php
        $id = get_queried_object_id();
        $related = pagenest_related($id);
        $directory = apply_filters('pagenest_series_directory', [], $id);
        if (is_array($directory) && !empty($directory['url']) && is_string($directory['url'])) { ?>
        <section class="pagenest-widget" data-pagenest-series-directory>
            <h2><?php echo esc_html__('Series contents', 'pagenest'); ?></h2>
            <a href="<?php echo esc_url(pagenest_url($directory['url'])); ?>"><?php echo esc_html(
    is_string($directory['title'] ?? null)
        ? $directory['title']
        : __('Return to contents', 'pagenest'),
); ?></a>
        </section><?php }
        if ($related) { ?><section class="pagenest-widget">
            <h2><?php echo esc_html(
                apply_filters(
                    'pagenest_related_title',
                    __('Related reading', 'pagenest'),
                    $id,
                    $related,
                ),
            ); ?></h2>
            <ul><?php foreach ($related as $p): ?><li><a href="<?php echo esc_url(
    pagenest_url(get_permalink($p)),
); ?>"><?php echo esc_html($p->post_title); ?></a></li><?php endforeach; ?></ul>
        </section><?php }
        ?>
        <?php else:if (
        !is_search() &&
        !is_404()
    ): ?><section class="pagenest-widget"><?php pagenest_search(); ?></section><?php endif; ?>
        <section class="pagenest-widget">
            <h2><?php echo esc_html__('Browse categories', 'pagenest'); ?></h2>
            <div class="pagenest-categories"><?php foreach (
                get_categories([
                    'number' => 8,
                    'orderby' => 'count',
                    'order' => 'DESC',
                    'hide_empty' => true,
                ])
                as $cat
            ): ?><a href="<?php echo esc_url(
    pagenest_url(get_category_link($cat)),
); ?>"><?php echo esc_html($cat->name); ?></a><?php endforeach; ?></div>
        </section>
        <section class="pagenest-widget">
            <h2><?php echo esc_html__('Popular articles', 'pagenest'); ?></h2>
            <p class="pagenest-hint"><?php echo esc_html__('By total views', 'pagenest'); ?></p>
            <ol class="pagenest-popular"><?php
            $popular = new WP_Query([
                'post_type' => 'post',
                'post_status' => 'publish',
                'posts_per_page' => 5,
                'meta_key' => 'views',
                'orderby' => 'meta_value_num',
                'order' => 'DESC',
                'ignore_sticky_posts' => true,
                'no_found_rows' => true,
            ]);
            foreach ($popular->posts as $p): ?><li><a href="<?php echo esc_url(
    pagenest_url(get_permalink($p)),
); ?>"><?php echo esc_html($p->post_title); ?></a><span><?php echo esc_html(
    sprintf(
        _n('%s view', '%s views', (int) get_post_meta($p->ID, 'views', true), 'pagenest'),
        number_format_i18n((int) get_post_meta($p->ID, 'views', true)),
    ),
); ?></span></li><?php endforeach;
            ?></ol>
        </section><?php endif; ?><section class="pagenest-widget pagenest-community">
            <h2><?php echo esc_html__('Community and more', 'pagenest'); ?></h2>
            <?php if ($description = pagenest_setting('pagenest_community_description')): ?>
            <p><?php echo nl2br(esc_html($description)); ?></p>
            <?php endif; ?>
            <?php foreach (['community', 'archive'] as $link):
                $label = pagenest_setting(
                    $link === 'archive'
                        ? 'pagenest_community_archive_label'
                        : 'pagenest_community_link_label',
                );
                $url = pagenest_setting('pagenest_' . $link . '_link_url');
                if ($label !== '' && esc_url($url) !== ''): ?>
            <p><a href="<?php echo esc_url($url); ?>"><?php echo esc_html($label); ?></a></p>
            <?php endif;
            endforeach; ?>
        </section><?php if ($single): ?>
    </div><?php endif; ?>
</aside><?php
}
function pagenest_archives()
{
    $posts = get_posts([
        'post_type' => 'post',
        'post_status' => 'publish',
        'numberposts' => -1,
        'orderby' => 'date',
        'order' => 'DESC',
        'suppress_filters' => false,
    ]);
    // post_date is local to the site. Keep fragment IDs independent of the display locale.
    // Record section starts only, retaining the exact order returned by post filters.
    $sections = [];
    $years = [];
    $previous = null;
    $last_month = null;
    $month_count = 0;
    foreach ($posts as $index => $p) {
        $key = substr($p->post_date ?? get_the_date('Y-m-d', $p), 0, 7);
        if ($key === $previous) {
            continue;
        }
        $previous = $key;
        $year = substr($key, 0, 4);
        $sections[$index] = [
            'label' => get_the_date(__('F Y', 'pagenest'), $p),
            'id' => '',
        ];
        if (!preg_match('/^[0-9]{4}-(0[1-9]|1[0-2])$/D', $key) || isset($years[$year][$key])) {
            continue;
        }
        $sections[$index]['id'] = 'pagenest-archive-' . $key;
        // Link only the first addressable section of each month in the filtered list.
        if ($last_month !== null) {
            $sections[$index]['prev'] = $last_month;
            $sections[$last_month]['next'] = $index;
        }
        $last_month = $index;
        $years[$year][$key] = $index;
        $month_count++;
    }
    echo '<p>' .
        esc_html(
            sprintf(
                _n(
                    '%s public article, ordered by publication date.',
                    '%s public articles, ordered by publication date.',
                    count($posts),
                    'pagenest',
                ),
                number_format_i18n(count($posts)),
            ),
        ) .
        '</p>';
    $show_index = $month_count >= 6;
    if ($show_index) {
        echo '<details class="pagenest-archive-jump"><summary id="pagenest-archive-index">' .
            esc_html__('Jump to month', 'pagenest') .
            '</summary><nav aria-labelledby="pagenest-archive-index">';
        foreach ($years as $year => $months) {
            echo '<div class="pagenest-archive-year"><strong>' . esc_html($year) . '</strong><div>';
            foreach ($months as $index) {
                $section = $sections[$index];
                // Translators: PHP date format for a short month label, within a year group.
                $label = get_the_date(__('M', 'pagenest'), $posts[$index]);
                echo '<a href="#' .
                    esc_attr($section['id']) .
                    '" aria-label="' .
                    esc_attr($section['label']) .
                    '">' .
                    esc_html($label) .
                    '</a>';
            }
            echo '</div></div>';
        }
        echo '</nav></details>';
    }
    echo '<div class="pagenest-archive-tags">';
    wp_tag_cloud([
        'number' => 18,
        'orderby' => 'count',
        'order' => 'DESC',
        'smallest' => 13,
        'largest' => 13,
        'unit' => 'px',
    ]);
    echo '</div>';
    $started = false;
    foreach ($posts as $index => $p) {
        if (isset($sections[$index])) {
            if ($started) {
                echo '</ul></section>';
            }
            $section = $sections[$index];
            echo '<section class="pagenest-archive-month"><h2';
            if ($section['id'] !== '') {
                echo ' id="' . esc_attr($section['id']) . '" tabindex="-1"';
            }
            echo '>' . esc_html($section['label']) . '</h2>';
            if ($show_index && $section['id'] !== '') {
                echo '<nav class="pagenest-archive-switch" aria-labelledby="' .
                    esc_attr($section['id']) .
                    '">';
                foreach (['prev', 'index', 'next'] as $position) {
                    if ($position === 'index') {
                        echo '<a href="#pagenest-archive-index">' .
                            esc_html__('Return to contents', 'pagenest') .
                            '</a>';
                    } elseif (isset($section[$position])) {
                        $neighbor = $sections[$section[$position]];
                        echo '<a class="pagenest-month-' .
                            $position .
                            '" href="#' .
                            esc_attr($neighbor['id']) .
                            '">' .
                            esc_html($neighbor['label']) .
                            '</a>';
                    }
                }
                echo '</nav>';
            }
            echo '<ul>';
            $started = true;
        }
        echo '<li><time datetime="' .
            esc_attr(get_the_date('Y-m-d', $p)) .
            '">' .
            esc_html(get_the_date('m/d', $p)) .
            '</time><a href="' .
            esc_url(pagenest_url(get_permalink($p))) .
            '">' .
            esc_html($p->post_title) .
            '</a></li>';
    }
    if ($started) {
        echo '</ul></section>';
    }
}
function pagenest_comment($comment, $args, $depth)
{
    $GLOBALS['comment'] = $comment;
    $name = get_comment_author($comment);
    $is_author =
        (int) $comment->user_id > 0 &&
        (int) $comment->user_id === (int) get_post_field('post_author', $comment->comment_post_ID);
    ?>
<li <?php comment_class(
    'pagenest-discussion-item',
    $comment,
); ?> id="comment-<?php comment_ID(); ?>">
    <article id="div-comment-<?php comment_ID(); ?>" class="pagenest-comment-card">
        <header class="pagenest-comment-heading"><span class="pagenest-comment-avatar"
                aria-hidden="true"><span><?php echo esc_html(
                    mb_substr($name, 0, 1),
                ); ?></span><?php echo get_avatar($comment, 36, '', '', ['loading' => 'lazy']); ?></span>
            <div class="pagenest-comment-identity">
                <div class="pagenest-comment-name"><?php
                echo get_comment_author_link($comment);
                if (
                    $is_author
                ): ?><span class="pagenest-comment-author-badge"><?php echo esc_html__(
    'Author',
    'pagenest',
); ?></span><?php endif;
                ?></div><a class="pagenest-comment-time"
                    href="<?php echo esc_url(get_comment_link($comment)); ?>"><time
                        datetime="<?php echo esc_attr(
                            get_comment_date(DATE_W3C, $comment),
                        ); ?>"><?php echo esc_html(get_comment_date(__('F j, Y', 'pagenest'), $comment) . ' ' . get_comment_time('H:i')); ?></time></a>
            </div>
        </header>
        <?php if (
            $comment->comment_parent &&
            ($parent = get_comment($comment->comment_parent))
        ): ?><p class="pagenest-comment-context"><?php echo esc_html(
    sprintf(__('Reply to %s', 'pagenest'), get_comment_author($parent)),
); ?></p><?php endif; ?>
        <?php if (
            '0' === $comment->comment_approved
        ): ?><p class="pagenest-comment-pending"><?php echo esc_html__(
    'Your comment is awaiting moderation.',
    'pagenest',
); ?></p><?php endif; ?>
        <div class="pagenest-comment-text"><?php comment_text($comment); ?></div>
        <div class="pagenest-comment-actions"><?php
        comment_reply_link(
            array_merge($args, [
                'add_below' => 'div-comment',
                'depth' => $depth,
                'max_depth' => $args['max_depth'],
                'reply_text' => __('Reply', 'pagenest'),
                'login_text' => __('Log in to reply', 'pagenest'),
            ]),
            $comment,
        );
        edit_comment_link(__('Edit', 'pagenest'), '<span>', '</span>');?></div>
    </article>
    <?php
}
