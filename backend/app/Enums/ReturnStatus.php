<?php

namespace App\Enums;

enum ReturnStatus: string
{
    case PendingReview = 'Pending Review';
    case InspectionPassed = 'Inspection Passed';
    case ApprovedAndRefunded = 'Approved & Refunded';
    case Rejected = 'Rejected';
}
