<?php
/*
 * Instagram access tokens for the campus pages. KEEP THIS FILE PRIVATE (never share it or email it).
 *
 * Paste each campus's token between the quotes. Either kind works:
 *   - Meta Business Suite System User token (starts with "EAA")  <- recommended, can be set to never expire
 *   - Instagram Login token (starts with "IG"), renewed automatically by the website
 *
 * Leave a campus empty and its page keeps the fixed photos.
 *
 * Optional: if the account cannot be found automatically, you can write it like this instead:
 *   'madhapur' => ['token' => 'EAA...', 'ig_user_id' => '17841400000000000'],
 */
return [
    'banjara'    => '',   // @meridianschoolbanjara
    'madhapur'   => '',   // @meridianschoolmadhapur   <- start here
    'kukatpally' => '',   // @meridianschool_kukatpally
];
