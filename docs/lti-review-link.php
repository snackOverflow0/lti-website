<?php
// Creates the same one-time review link as the website's admin page.
// Put this in LTI (traveladvisor.pro) and call it in the welcome-home / after-trip email.
// $secret must equal the website's REVIEW_SECRET (Render > lti-website > Environment).
function lti_review_link(string $name, string $email, string $trip, string $month, string $secret,
                         string $base = 'https://luxurytravelinstitute.com', int $days = 120): string {
    $payload = [
        'v' => 1,
        'n' => trim($name),
        'e' => strtolower(trim($email)),
        't' => trim($trip),
        'd' => trim($month),
        'x' => time() + $days * 86400,
        'i' => bin2hex(random_bytes(9)),
    ];
    $b64u = fn(string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
    $p = $b64u(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $sig = $b64u(hash_hmac('sha256', $p, $secret, true));
    return rtrim($base, '/') . '/review/' . $p . '.' . $sig;
}

// Example:
// echo lti_review_link('Amy Yu', 'amy@example.com', 'Rhine Getaway', 'Oct 2026', getenv('REVIEW_SECRET'));
