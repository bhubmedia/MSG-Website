<?php
/*
 * Meridian School - scheduled blog feed for Campus-life.html
 * Returns only posts whose publish_at time (IST) has already passed.
 * Posts are stored in blog-data/blogs.json (not publicly readable).
 * To add/reschedule posts, edit blog-data/blogs.json (publish_at = ISO time with +05:30).
 */
date_default_timezone_set('Asia/Kolkata');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=60');
header('X-Content-Type-Options: nosniff');

$file = __DIR__ . '/blog-data/blogs.json';
$all = is_file($file) ? json_decode(file_get_contents($file), true) : [];
if (!is_array($all)) { $all = []; }

$now = time();
$out = [];
foreach ($all as $p) {
    $ts = strtotime($p['publish_at'] ?? '');
    if ($ts === false || $ts > $now) { continue; }
    $out[] = [
        'id'       => $p['id'],
        'slug'     => $p['slug'],
        'title'    => $p['title'],
        'campus'   => $p['campus'],
        'category' => $p['category'],
        'excerpt'  => $p['excerpt'],
        'meta_title'       => $p['meta_title'] ?? '',
        'meta_description' => $p['meta_description'] ?? '',
        'url_slug'         => $p['url_slug'] ?? '',
        'image'    => $p['image'],
        'alt'      => $p['alt'],
        'html'     => $p['html'],
        'ts'       => $ts,
        'date'     => strtoupper(date('F j, Y', $ts)),
    ];
}
usort($out, function ($a, $b) {
    return $b['ts'] <=> $a['ts'] ?: $a['id'] <=> $b['id'];
});
echo json_encode(['posts' => $out], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);