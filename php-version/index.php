
<?php

// ========================================
// LOST AT SEA - CONFIGURATION
// ========================================

$eye_text         = "OOPS · 404";
$title_text       = "Famicodes Lost at Sea";
$description_text = "The page drifted away. Give it a shake\nand bring it back to shore.";
$cta_text         = "Take me home";

$background_color = "#101416";

$eye_color         = "#6fe6d6";
$title_color       = "#f4f5f6";
$description_color = "#e4e9ec";

$cta_background_color = "#f1f2f4";
$cta_text_color       = "#121314";

// ========================================
// JAVASCRIPT CONFIGURATION
// ========================================

$config = [
    'eyeText'              => $eye_text,
    'titleText'            => $title_text,
    'descriptionText'     => $description_text,
    'ctaText'              => $cta_text,
    'backgroundColor'     => $background_color,
    'eyeColor'             => $eye_color,
    'titleColor'           => $title_color,
    'descriptionColor'     => $description_color,
    'ctaBackgroundColor'  => $cta_background_color,
    'ctaTextColor'         => $cta_text_color,
];

$json_config = json_encode(
    $config,
    JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP
);

?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <title><?= htmlspecialchars($title_text, ENT_QUOTES, 'UTF-8') ?></title>

    <link rel="stylesheet" href="assets/main.css?a=<?php echo date("is") ?>">
    <link
    rel="icon"
    href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E🌊%3C/text%3E%3C/svg%3E"
    >
    <style>
        html, body, #root {
            background: <?= htmlspecialchars($background_color, ENT_QUOTES, 'UTF-8') ?>;
        }
    </style>

    <script>
        window.LOST_AT_SEA_CONFIG = <?= $json_config ?>;
    </script>

    <script type="module" src="assets/main.js?a=<?php echo date("is") ?>"></script>
</head>

<body>
    <div id="root"></div>
</body>
</html>
