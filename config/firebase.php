<?php

return [
    'driver' => env('FIREBASE_RTDB_DRIVER', 'firebase'),
    'credentials_path' => env('FIREBASE_CREDENTIALS', 'PRD.json'),
    'database_url' => rtrim((string) env('FIREBASE_DATABASE_URL', 'https://sistem-nilai-7e68e-default-rtdb.firebaseio.com'), '/'),
];
