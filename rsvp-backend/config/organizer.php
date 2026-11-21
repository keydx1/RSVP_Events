<?php

return [
    /*
    | Monthly organizer access price in centavos. 100 = ₱1.00, the demo price
    | from the plan. The database setting payment.organizer_fee is used when
    | this is left empty; both are server-side only.
    */
    'monthly_fee' => (int) env('ORGANIZER_MONTHLY_FEE', 100),
];
