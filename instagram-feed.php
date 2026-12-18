<?php
/**
 * Meridian School: latest Instagram posts for the campus pages.
 *
 *   GET instagram-feed.php?campus=banjara      (also: madhapur, kukatpally)
 *
 * Returns the 4 newest posts of that campus's Instagram account as JSON, in the shape that
 * js/instagram-feed.js reads:
 *   { "campus": "...", "fetched_at": 1730000000, "posts": [ { "permalink", "mediaType", "mediaUrl",
 *     "thumbnailUrl", "caption", "timestamp" } ] }
 *
 * Two kinds of access token are accepted in ig-data/config.php (the script tells them apart itself):
 *
 *  A) Meta Business Suite "System User" token (starts with "EAA")  <- recommended for Meridian
 *     Generated in Business Settings > Users > System users, with the Instagram account and its
 *     Facebook Page assigned. Set it to never expire. Uses graph.facebook.com. The Instagram account
 *     ID is found automatically from the username below (or set 'ig_user_id' in config.php).
 *
 *  B) Instagram Login token (starts with "IG")
 *     Generated per account in the Meta app dashboard. Lasts 60 days; this script renews it
 *     automatically when fewer than 10 days are left. Uses graph.instagram.com.
 *
 * Results are cached for 15 minutes in ig-data/, so a new post appears within ~15 minutes and
 * Instagram is called at most 4 times an hour per campus. If Instagram is unreachable, the last good
 * result is served for up to 7 days; after that the page keeps its fixed photos.
 *
 * Requirements: PHP 7.0+, and the ig-data/ folder must be writable by the web server.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex');

const IG_FIELDS         = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
const IG_LIMIT          = 4;
const CACHE_TTL         = 900;      // 15 minutes
const STALE_MAX         = 604800;   // serve the last good copy for up to 7 days if Instagram fails
const REFRESH_WHEN_LEFT = 864000;   // renew an Instagram Login token when fewer than 10 days remain
const REFRESH_MIN_GAP   = 86400;    // try renewing at most once a day
const HTTP_TIMEOUT      = 8;        // seconds

// Instagram username of each campus, used to find the right account behind a Business Suite token.
const USERNAMES = [
    'banjara'    => 'meridianschoolbanjara',
    'madhapur'   => 'meridianschoolmadhapur',
    'kukatpally' => 'meridianschool_kukatpally',
];

$dataDir = __DIR__ . '/ig-data';
$config  = is_file($dataDir . '/config.php') ? require $dataDir . '/config.php' : [];
if (!is_array($config)) { $config = []; }

$campus = isset($_GET['campus']) ? strtolower((string) $_GET['campus']) : '';
if (!preg_match('/^[a-z]{2,20}$/', $campus) || !array_key_exists($campus, $config)) {
    respond(400, ['error' => 'Unknown campus.', 'posts' => []], 60);
}

$cacheFile = $dataDir . '/cache-' . $campus . '.json';
$stateFile = $dataDir . '/token-' . $campus . '.json';
$now       = time();

// 1. Fresh cache: answer straight away.
$cache = read_json($cacheFile);
if (is_fresh($cache, $now)) {
    respond(200, $cache, CACHE_TTL - ($now - (int) $cache['fetched_at']));
}

// 2. Only one request per campus talks to Instagram at a time.
$lock = @fopen($dataDir . '/lock-' . $campus, 'c');
if ($lock) { flock($lock, LOCK_EX); }
$cache = read_json($cacheFile);
if (is_fresh($cache, $now)) {
    respond(200, $cache, CACHE_TTL - ($now - (int) $cache['fetched_at']));
}

// 3. Work out which token / API to use.
$entry    = $config[$campus];
$token    = trim(is_array($entry) ? (string) ($entry['token'] ?? '') : (string) $entry);
$igUserId = is_array($entry) ? trim((string) ($entry['ig_user_id'] ?? '')) : '';
if ($token === '') {
    stale_or_fail($cache, $now, 'Instagram is not connected for this campus yet (no token in ig-data/config.php).');
}

if (strpos($token, 'EAA') === 0) {
    // A) Business Suite / Facebook token -> graph.facebook.com/{ig-user-id}/media
    if ($igUserId === '') {
        list($igUserId, $why) = find_ig_user_id($token, USERNAMES[$campus] ?? '', $stateFile);
        if ($igUserId === '') { stale_or_fail($cache, $now, $why); }
    }
    $url = 'https://graph.facebook.com/' . rawurlencode($igUserId) . '/media?' . http_build_query([
        'fields' => IG_FIELDS, 'limit' => IG_LIMIT, 'access_token' => $token,
    ]);
} else {
    // B) Instagram Login token -> graph.instagram.com/me/media (renewed automatically)
    $token = current_ig_token($token, $stateFile, $now);
    $url = 'https://graph.instagram.com/me/media?' . http_build_query([
        'fields' => IG_FIELDS, 'limit' => IG_LIMIT, 'access_token' => $token,
    ]);
}

// 4. Ask Instagram for the newest posts.
list($status, $body) = http_get($url);
$json = json_decode((string) $body, true);
if ($status !== 200 || !is_array($json) || !isset($json['data']) || !is_array($json['data'])) {
    stale_or_fail($cache, $now, 'Instagram did not return posts: ' . api_error($json, $status));
}

$posts = [];
foreach ($json['data'] as $m) {
    if (count($posts) >= IG_LIMIT) { break; }
    $permalink = isset($m['permalink']) ? (string) $m['permalink'] : '';
    if (strpos($permalink, 'https://') !== 0) { continue; }
    $posts[] = [
        'permalink'    => $permalink,
        'mediaType'    => isset($m['media_type']) ? (string) $m['media_type'] : 'IMAGE',
        'mediaUrl'     => isset($m['media_url']) ? (string) $m['media_url'] : '',
        'thumbnailUrl' => isset($m['thumbnail_url']) ? (string) $m['thumbnail_url'] : '',
        'caption'      => short_text(isset($m['caption']) ? (string) $m['caption'] : '', 300),
        'timestamp'    => isset($m['timestamp']) ? (string) $m['timestamp'] : '',
    ];
}

$out = ['campus' => $campus, 'fetched_at' => $now, 'posts' => $posts];
write_json($cacheFile, $out);
respond(200, $out, CACHE_TTL);


// ---------------------------------------------------------------- helpers

function is_fresh($cache, int $now): bool
{
    return is_array($cache) && isset($cache['fetched_at']) && ($now - (int) $cache['fetched_at']) < CACHE_TTL;
}

function respond(int $code, array $data, int $maxAge): void
{
    http_response_code($code);
    header('Cache-Control: public, max-age=' . max(0, $maxAge));
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function stale_or_fail($cache, int $now, string $message): void
{
    if (is_array($cache) && isset($cache['fetched_at']) && ($now - (int) $cache['fetched_at']) < STALE_MAX) {
        $cache['stale'] = true;
        $cache['note']  = $message;
        respond(200, $cache, 300);
    }
    respond(503, ['error' => $message, 'posts' => []], 60);
}

/** Readable reason from a Graph API error, without ever including the token. */
function api_error($json, int $status): string
{
    if (is_array($json) && isset($json['error']['message'])) {
        return short_text((string) $json['error']['message'], 200) . (isset($json['error']['code']) ? ' (code ' . (int) $json['error']['code'] . ')' : '');
    }
    return $status === 0 ? 'could not reach Instagram from the server' : 'HTTP ' . $status;
}

function read_json(string $file)
{
    if (!is_file($file)) { return null; }
    $data = json_decode((string) @file_get_contents($file), true);
    return is_array($data) ? $data : null;
}

function write_json(string $file, array $data): void
{
    $tmp = $file . '.' . getmypid() . '.tmp';
    if (@file_put_contents($tmp, json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)) !== false) {
        @rename($tmp, $file);
    }
}

function short_text(string $s, int $max): string
{
    $s = trim(preg_replace('/\s+/u', ' ', $s) ?? $s);
    if (function_exists('mb_strlen') && function_exists('mb_substr')) {
        return mb_strlen($s) > $max ? mb_substr($s, 0, $max - 1) . '…' : $s;
    }
    return strlen($s) > $max ? substr($s, 0, $max - 3) . '...' : $s;
}

/**
 * Business Suite token: find the Instagram account ID through the Facebook Pages the token can see.
 * The ID is remembered in ig-data/token-<campus>.json so this lookup runs only once.
 * Returns [id, reason-if-not-found].
 */
function find_ig_user_id(string $token, string $username, string $stateFile): array
{
    $seed  = hash('sha256', $token);
    $state = read_json($stateFile);
    if (is_array($state) && ($state['seed'] ?? '') === $seed && !empty($state['ig_user_id'])) {
        return [(string) $state['ig_user_id'], ''];
    }

    list($code, $body) = http_get('https://graph.facebook.com/me/accounts?' . http_build_query([
        'fields'       => 'name,instagram_business_account{id,username}',
        'limit'        => 100,
        'access_token' => $token,
    ]));
    $json = json_decode((string) $body, true);
    if ($code !== 200 || !is_array($json) || !isset($json['data'])) {
        return ['', 'Could not list the Facebook Pages for this token: ' . api_error($json, $code)];
    }

    $found = [];
    foreach ($json['data'] as $page) {
        if (!empty($page['instagram_business_account']['id'])) {
            $found[] = [
                'id'       => (string) $page['instagram_business_account']['id'],
                'username' => strtolower((string) ($page['instagram_business_account']['username'] ?? '')),
            ];
        }
    }
    $id = '';
    foreach ($found as $f) { if ($username !== '' && $f['username'] === strtolower($username)) { $id = $f['id']; } }
    if ($id === '' && count($found) === 1) { $id = $found[0]['id']; }
    if ($id === '') {
        $names = array_map(function ($f) { return '@' . $f['username']; }, $found);
        return ['', $found
            ? 'Token works, but @' . $username . ' is not among its Instagram accounts (' . implode(', ', $names) . '). Assign that account and its Facebook Page to the system user.'
            : 'Token works, but no Instagram account is linked to the Facebook Pages it can see. Link @' . $username . ' to its Facebook Page and assign the Page to the system user.'];
    }
    write_json($stateFile, ['seed' => $seed, 'ig_user_id' => $id]);
    return [$id, ''];
}

/**
 * Instagram Login token: returns the token to use, renewing it when needed. Renewed tokens are kept
 * in ig-data/token-<campus>.json. Pasting a new token in config.php always takes over.
 */
function current_ig_token(string $configToken, string $stateFile, int $now): string
{
    $state = read_json($stateFile);
    if (!is_array($state) || ($state['seed'] ?? '') !== hash('sha256', $configToken) || empty($state['token'])) {
        $state = ['seed' => hash('sha256', $configToken), 'token' => $configToken, 'expires_at' => 0, 'refreshed_at' => 0];
    }

    $left = (int) $state['expires_at'] - $now;
    $due  = ((int) $state['expires_at'] === 0) || $left < REFRESH_WHEN_LEFT;
    if ($due && ($now - (int) $state['refreshed_at']) >= REFRESH_MIN_GAP) {
        $state['refreshed_at'] = $now;   // count the attempt even if it fails, so we do not retry on every visit
        list($code, $body) = http_get('https://graph.instagram.com/refresh_access_token?' . http_build_query([
            'grant_type'   => 'ig_refresh_token',
            'access_token' => $state['token'],
        ]));
        $r = json_decode((string) $body, true);
        if ($code === 200 && is_array($r) && !empty($r['access_token'])) {
            $state['token']      = (string) $r['access_token'];
            $state['expires_at'] = $now + (int) ($r['expires_in'] ?? 5184000);
        }
        write_json($stateFile, $state);
    }
    return (string) $state['token'];
}

/** Minimal HTTPS GET. Returns [statusCode, body]. Never echoes the URL, because it holds the token. */
function http_get(string $url): array
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => HTTP_TIMEOUT,
            CURLOPT_CONNECTTIMEOUT => HTTP_TIMEOUT,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_USERAGENT      => 'MeridianSchoolWebsite/1.0',
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return [$code, $body === false ? '' : (string) $body];
    }
    $ctx  = stream_context_create(['http' => ['timeout' => HTTP_TIMEOUT, 'ignore_errors' => true, 'header' => "User-Agent: MeridianSchoolWebsite/1.0\r\n"]]);
    $body = @file_get_contents($url, false, $ctx);
    $code = 0;
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $mm)) { $code = (int) $mm[1]; }
    return [$code, $body === false ? '' : (string) $body];
}
