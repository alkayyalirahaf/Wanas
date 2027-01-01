<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Admin\AdminAuthController;
use App\Http\Controllers\Api\Admin\AdminDashboardController;
use App\Http\Controllers\Api\Admin\SpecialistVerificationController;
use App\Http\Controllers\Api\Admin\FacilitatorApplicationController;
use App\Http\Controllers\Api\Admin\ReportController;
use App\Http\Controllers\Api\User\ReportController as UserReportController;
use App\Http\Controllers\Api\Admin\UserManagementController;
use App\Http\Controllers\Api\Admin\GroupManagementController;
use App\Http\Controllers\Api\Admin\EventManagementController;
use App\Http\Controllers\Api\Admin\PaymentManagementController;
use App\Http\Controllers\Api\Auth\RegisterController;
use App\Http\Controllers\Api\Auth\LoginController;
use App\Http\Controllers\Api\Auth\AuthController;
use App\Http\Controllers\Api\Specialist\SpecialistProfileController;
use App\Http\Controllers\Api\Specialist\SpecialistDocumentController;
use App\Http\Controllers\Api\Specialist\SpecialistSlotController;
use App\Http\Controllers\Api\Specialist\BookingController;
use App\Http\Controllers\Api\Specialist\SpecialistEventController;
use App\Http\Controllers\Api\Specialist\SpecialistEarningsController;
use App\Http\Controllers\Api\User\ProfileController;
use App\Http\Controllers\Api\User\FacilitatorApplicationController as MemberFacilitatorApplicationController;
use App\Http\Controllers\Api\User\BookingController as UserBookingController;
use App\Http\Controllers\Api\StripeWebhookController;
use App\Http\Controllers\Api\User\GroupController;
use App\Http\Controllers\Api\Facilitator\GroupRequestsController;
use App\Http\Controllers\Api\Facilitator\GroupController as FacilitatorGroupController;
use App\Http\Controllers\Api\User\EventController;
use App\Http\Controllers\Api\Facilitator\EventController as FacilitatorEventController;
use App\Http\Controllers\Api\User\AIAssistantController;
use App\Http\Controllers\Api\User\SpecialistController;
use App\Http\Controllers\Api\User\ReviewController;
use App\Http\Controllers\Api\User\NotificationController;
use App\Http\Controllers\Api\User\OnlineMeetingController;
use App\Http\Controllers\Api\Specialist\SpecialistReviewController;
use App\Http\Controllers\Api\Facilitator\GroupReviewController;
use App\Http\Controllers\Api\Admin\ReviewManagementController;
use App\Http\Middleware\EnsureAccountNotBlocked;

//admin
Route::post('/admin/login', [AdminAuthController::class, 'login']);

Route::middleware(['auth:sanctum', 'admin'])->group(function () {

    Route::get('/admin/me', function (Request $request) {
        return response()->json([
            'admin' => $request->user(),
        ]);
    });

    Route::post('/admin/logout', [AdminAuthController::class, 'logout']);
    Route::get('/admin/stats', [AdminDashboardController::class, 'index']);

    //specialist
    Route::get('/admin/specialist-verifications', [SpecialistVerificationController::class, 'index']);
    Route::get('/admin/verification-documents/{document}', [SpecialistVerificationController::class, 'showDocument']);
    Route::patch('/admin/specialist-verifications/{specialist}/approve', [SpecialistVerificationController::class, 'approve']);
    Route::patch('/admin/specialist-verifications/{specialist}/reject', [SpecialistVerificationController::class, 'reject']);

    //Facilitor 
    Route::get('/admin/facilitator-applications', [FacilitatorApplicationController::class, 'index']);
    Route::patch('/admin/facilitator-applications/{application}/approve', [FacilitatorApplicationController::class, 'approve']);
    Route::patch('/admin/facilitator-applications/{application}/reject', [FacilitatorApplicationController::class, 'reject']);

    //Reorts 
    Route::get('/admin/reports', [ReportController::class, 'index']);
    Route::get('/admin/reports/{report}', [ReportController::class, 'show']);
    Route::patch('/admin/reports/{report}/status', [ReportController::class, 'updateStatus']);

    // User Management
    Route::get('/admin/users', [UserManagementController::class, 'index']);
    Route::get('/admin/users/{user}', [UserManagementController::class, 'show']);

    Route::patch('/admin/users/{user}/block', [UserManagementController::class, 'block']);
    Route::patch('/admin/users/{user}/unblock', [UserManagementController::class, 'unblock']);

    Route::delete('/admin/users/{user}', [UserManagementController::class, 'destroy']);
    Route::patch('/admin/users/{user}/restore', [UserManagementController::class, 'restore']);

    // Group Management
    Route::get('/admin/groups', [GroupManagementController::class, 'index']);
    Route::get('/admin/groups/{group}', [GroupManagementController::class, 'show']);

    Route::patch('/admin/groups/{group}/archive', [GroupManagementController::class, 'archive']);
    Route::patch('/admin/groups/{group}/activate', [GroupManagementController::class, 'activate']);

    Route::delete('/admin/groups/{group}', [GroupManagementController::class, 'destroy']);
    Route::patch('/admin/groups/{group}/restore', [GroupManagementController::class, 'restore']);


    // Event Management
    Route::get('/admin/events', [EventManagementController::class, 'index']);
    Route::get('/admin/events/{event}', [EventManagementController::class, 'show']);

    Route::delete('/admin/events/{event}', [EventManagementController::class, 'destroy']);
    Route::patch('/admin/events/{event}/restore', [EventManagementController::class, 'restore']);

    // Payment Management
    Route::get('/admin/payments', [PaymentManagementController::class, 'index']);
    Route::get('/admin/payments/{payment}', [PaymentManagementController::class, 'show']);

    // Review moderation
    Route::get('/admin/reviews', [ReviewManagementController::class, 'index']);
    Route::patch('/admin/reviews/{review}/hide', [ReviewManagementController::class, 'hide']);
    Route::patch('/admin/reviews/{review}/restore', [ReviewManagementController::class, 'restore']);
});



//users 
Route::
    post('/register', [RegisterController::class, 'register']);
Route::post('/login', [LoginController::class, 'login']);

// Public, read-only browsing for the landing page.
Route::get('/specialists', [SpecialistController::class, 'index']);
Route::get('/specialists/{id}', [SpecialistController::class, 'show']);
Route::get('/events', [EventController::class, 'index']);
Route::get('/event-groups', [EventController::class, 'groups']);
Route::get('/events/{id}', [EventController::class, 'show']);
Route::get('/groups', [GroupController::class, 'index']);
Route::get('/groups/{id}', [GroupController::class, 'show']);
Route::get('/groups/{id}/events', [GroupController::class, 'events']);

// Public review listings for specialists and both public/private groups.
Route::get('/specialists/{specialist}/reviews', [SpecialistReviewController::class, 'publicIndex']);
Route::get('/groups/{group}/reviews', [GroupReviewController::class, 'publicIndex']);


// Specialist
Route::middleware(['auth:sanctum', 'specialist'])->group(function () {

    // Profile and Documents
    Route::get('/specialist/profile', [SpecialistProfileController::class, 'show']);
    Route::put('/specialist/profile', [SpecialistProfileController::class, 'update']);
    Route::post('/specialist/documents', [SpecialistDocumentController::class, 'store']);

    // Protected Specialist Operations
    Route::middleware('verified')->group(function () {

        // Specialist Slots
        Route::post('/specialist/slots', [SpecialistSlotController::class, 'store']);
        Route::get('/specialist/slots', [SpecialistSlotController::class, 'index']);
        Route::put('/specialist/slots/{id}', [SpecialistSlotController::class, 'update']);
        Route::delete('/specialist/slots/{id}', [SpecialistSlotController::class, 'destroy']);

        // Specialist Events
        Route::post('/specialist/events', [SpecialistEventController::class, 'store']);
        Route::get('/specialist/events', [SpecialistEventController::class, 'index']);
        Route::get('/specialist/events/{id}', [SpecialistEventController::class, 'show']);
        Route::put('/specialist/events/{id}', [SpecialistEventController::class, 'update']);
        Route::delete('/specialist/events/{id}', [SpecialistEventController::class, 'destroy']);
    });

    // Specialist Bookings
    Route::get('/specialist/bookings', [BookingController::class, 'index']);
    Route::get('/specialist/bookings/{id}', [BookingController::class, 'show']);
    Route::put('/specialist/bookings/{id}/cancel', [BookingController::class, 'cancel']);

    // Specialist earnings are calculated from successful payments on their own bookings.
    Route::get('/specialist/earnings/summary', [SpecialistEarningsController::class, 'summary']);
    Route::get('/specialist/earnings', [SpecialistEarningsController::class, 'index']);

    Route::get('/specialist/reviews', [SpecialistReviewController::class, 'index']);
});


//user
Route::middleware('auth:sanctum')->group(function () {

    Route::get('/me', [AuthController::class, 'me']);

    // In-app notifications: all queries are scoped to the authenticated recipient.
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'read'])->whereNumber('notification');
    Route::get('/my-facilitator-application', [MemberFacilitatorApplicationController::class, 'showMine']);

    Route::post('/facilitator-applications', [MemberFacilitatorApplicationController::class, 'store'])
        ->middleware('member');

    //profilecontroller

    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'updatePassword']);


    //bookingcontroller

    Route::get('/my-bookings', [UserBookingController::class, 'index'])
        ->middleware('member');
    Route::post('/bookings', [UserBookingController::class, 'store']);
    Route::post('/bookings/{booking}/cancel', [UserBookingController::class, 'cancel']);

    // Reviews: eligibility and ownership are enforced by the controller/service.
    Route::get('/my-reviews', [ReviewController::class, 'index']);
    Route::middleware(EnsureAccountNotBlocked::class)->group(function () {
        Route::get('/bookings/{booking}/meeting', [OnlineMeetingController::class, 'show'])->whereNumber('booking');
        Route::post('/bookings/{booking}/meeting/join', [OnlineMeetingController::class, 'join'])->whereNumber('booking');
        Route::post('/bookings/{booking}/meeting/end', [OnlineMeetingController::class, 'end'])->whereNumber('booking');
        Route::post('/reports', [UserReportController::class, 'store']);
        Route::post('/bookings/{booking}/review', [ReviewController::class, 'storeSpecialist']);
        Route::post('/groups/{group}/reviews', [ReviewController::class, 'storeGroup']);
        Route::patch('/reviews/{review}', [ReviewController::class, 'update']);
        Route::delete('/reviews/{review}', [ReviewController::class, 'destroy']);
    });




    //Groups
    Route::get('/my-groups', [GroupController::class, 'myGroups']);
    Route::get('/groups/{id}/membership', [GroupController::class, 'membership']);
    Route::post('/groups/{id}/join', [GroupController::class, 'join'])
        ->middleware('member');
    Route::patch('/groups/{id}/leave', [GroupController::class, 'leaveGroup']);


    //events 
    Route::post('/events/{id}/register', [EventController::class, 'register']);
    Route::delete('/events/{id}/unregister', [EventController::class, 'unregister']);
    Route::get('/my-events', [EventController::class, 'myEvents']);


    // AI Assistant
    Route::get('/ai-assistant/sessions', [AIAssistantController::class, 'index']);
    Route::get('/ai-assistant/sessions/{sessionId}', [AIAssistantController::class, 'show']);
    Route::post('/ai-assistant/chat', [AIAssistantController::class, 'send']);

    Route::post('/logout', [AuthController::class, 'logout']);


    // Email Verification
    Route::post('/email/verification-notification', function (Request $request) {

        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email is already verified.',
            ], 200);
        }

        $user->sendEmailVerificationNotification();

        return response()->json([
            'message' => 'Verification link sent successfully.',
        ], 200);

    })->middleware('throttle:6,1');


});

// Specialists
    Route::get('/specialists/{id}/slots', [SpecialistController::class, 'slots']);

// Facilitator
Route::middleware(['auth:sanctum', 'facilitator'])
    ->prefix('facilitator')
    ->group(function () {

        // GroupsReq
        Route::get('/requests', [GroupRequestsController::class, 'joinRequests']);
        Route::get('/requests/{id}', [GroupRequestsController::class, 'showRequest']);
        Route::patch('/requests/{id}/approve', [GroupRequestsController::class, 'approveRequest']);
        Route::patch('/requests/{id}/reject', [GroupRequestsController::class, 'rejectRequest']);

        //Groups
        Route::get('/groups', [FacilitatorGroupController::class, 'index']);
        Route::get('/groups/{id}', [FacilitatorGroupController::class, 'show']);
        Route::post('/groups', [FacilitatorGroupController::class, 'store']);
        Route::patch('/groups/{id}', [FacilitatorGroupController::class, 'update']);
        Route::patch('/groups/{id}/archive', [FacilitatorGroupController::class, 'archive']);
        Route::patch('/groups/{id}/restore', [FacilitatorGroupController::class, 'restore']);

        Route::get('/groups/{group}/reviews', [GroupReviewController::class, 'index']);

        // events
        Route::get('/events', [FacilitatorEventController::class, 'index']);
        Route::post('/events', [FacilitatorEventController::class, 'store']);
        Route::get('/events/{id}', [FacilitatorEventController::class, 'show']);
        Route::patch('/events/{id}', [FacilitatorEventController::class, 'update']);
        Route::patch('/events/{id}/cancel', [FacilitatorEventController::class, 'cancel']);
    });


Route::post('/stripe/webhook', [StripeWebhookController::class, 'handle']);
