package com.college.hyperlocal.app.controller;

import com.college.hyperlocal.app.dto.ReviewResponse;
import com.college.hyperlocal.app.model.entity.Booking;
import com.college.hyperlocal.app.model.entity.ProviderProfile;
import com.college.hyperlocal.app.model.entity.Review;
import com.college.hyperlocal.app.service.BookingService;
import com.college.hyperlocal.app.service.OwnershipAuthorizationService;
import com.college.hyperlocal.app.service.ProviderProfileService;
import com.college.hyperlocal.app.service.ReviewService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private final ReviewService reviewService;
    private final BookingService bookingService;
    private final ProviderProfileService providerProfileService;
    private final OwnershipAuthorizationService authorizationService;

    public ReviewController(
            ReviewService reviewService,
            BookingService bookingService,
            ProviderProfileService providerProfileService,
            OwnershipAuthorizationService authorizationService) {

        this.reviewService = reviewService;
        this.bookingService = bookingService;
        this.providerProfileService = providerProfileService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<ReviewResponse>> getAllReviews(
            Authentication authentication) {

        List<ReviewResponse> response =
                reviewService.getAllReviews()
                        .stream()
                        .filter(review -> authorizationService
                                .canAccessReview(review, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ReviewResponse> getReviewById(
            @PathVariable Long id,
            Authentication authentication) {

        var review = reviewService.findById(id);
        if (review.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessReview(
                        review.get(), authentication));
        return ResponseEntity.ok(toResponse(review.get()));
    }

    @GetMapping("/booking/{bookingId}")
    public ResponseEntity<ReviewResponse> getReviewByBooking(
            @PathVariable Long bookingId,
            Authentication authentication) {

        var booking = bookingService.findById(bookingId);
        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessBooking(
                        booking.get(), authentication));

        return reviewService.findByBookingId(bookingId)
                .map(review -> ResponseEntity.ok(toResponse(review)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/provider/{providerId}")
    public ResponseEntity<List<ReviewResponse>> getReviewsByProvider(
            @PathVariable Long providerId) {

        List<ReviewResponse> response =
                reviewService.findByProviderId(providerId)
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/customer/{customerId}")
    public ResponseEntity<List<ReviewResponse>> getReviewsByCustomer(
            @PathVariable Long customerId,
            Authentication authentication) {

        authorizationService.require(
                authorizationService.canAccessCustomerOwnedResources(
                        customerId, authentication));

        List<ReviewResponse> response =
                reviewService.findByCustomerId(customerId)
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @Transactional
    @PostMapping("/booking/{bookingId}/customer/{customerId}/provider/{providerId}")
    public ResponseEntity<ReviewResponse> createReview(
            @PathVariable Long bookingId,
            @PathVariable Long customerId,
            @PathVariable Long providerId,
            @RequestBody Review request,
            Authentication authentication) {

        var booking = bookingService.findById(bookingId);
        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canCreateReview(
                        booking.get(), customerId, providerId, authentication));

        if (reviewService.existsByBookingId(bookingId)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        if (request.getRating() == null ||
                request.getRating() < 1 ||
                request.getRating() > 5) {

            return ResponseEntity.badRequest().build();
        }

        Booking bookingEntity = booking.get();

        Review review = new Review();
        review.setBooking(bookingEntity);
        review.setCustomer(bookingEntity.getServiceRequest().getCustomer());
        review.setProvider(bookingEntity.getProvider());
        review.setRating(request.getRating());
        review.setComment(request.getComment());

        Review savedReview = reviewService.saveReview(review);
        recalculateProviderRating(bookingEntity.getProvider().getId());

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(toResponse(savedReview));
    }

    @Transactional
    @PutMapping("/{id}")
    public ResponseEntity<ReviewResponse> updateReview(
            @PathVariable Long id,
            @RequestBody Review request,
            Authentication authentication) {

        var existingReview = reviewService.findById(id);
        if (existingReview.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canManageReview(
                        existingReview.get(), authentication));
        if (request.getRating() == null ||
                request.getRating() < 1 ||
                request.getRating() > 5) {
            return ResponseEntity.badRequest().build();
        }

        Review review = existingReview.get();
        review.setRating(request.getRating());
        review.setComment(request.getComment());
        Review savedReview = reviewService.saveReview(review);
        recalculateProviderRating(savedReview.getProvider().getId());
        return ResponseEntity.ok(toResponse(savedReview));
    }

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteReview(
            @PathVariable Long id,
            Authentication authentication) {

        var review = reviewService.findById(id);
        if (review.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canManageReview(
                        review.get(), authentication));

        Long providerId = review.get().getProvider().getId();
        reviewService.deleteReview(id);
        recalculateProviderRating(providerId);

        return ResponseEntity.noContent().build();
    }

    private void recalculateProviderRating(Long providerId) {
        List<Review> providerReviews = reviewService.findByProviderId(providerId);
        double average = providerReviews.stream()
                .mapToInt(Review::getRating)
                .average()
                .orElse(0.0);
        double rounded = Math.round(average * 100.0) / 100.0;

        providerProfileService.findById(providerId).ifPresent(profile -> {
            profile.setRating(rounded);
            providerProfileService.saveProfile(profile);
        });
    }

    private ReviewResponse toResponse(Review review) {

        return new ReviewResponse(
                review.getId(),
                review.getBooking().getId(),
                review.getCustomer().getId(),
                review.getCustomer().getName(),
                review.getProvider().getId(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt()
        );
    }
}