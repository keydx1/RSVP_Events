<?php

return [
    /*
    | Monthly organizer access price in centavos. 20000 = ₱200.00. The database
    | setting payment.organizer_fee is used when this is left empty; both are
    | server-side only.
    */
    'monthly_fee' => (int) env('ORGANIZER_MONTHLY_FEE', 20000),
];
