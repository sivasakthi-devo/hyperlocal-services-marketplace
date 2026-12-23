package com.college.hyperlocal.app.controller;

import com.college.hyperlocal.app.dto.BookingResponse;
import com.college.hyperlocal.app.model.entity.Booking;
import com.college.hyperlocal.app.model.entity.ProviderProfile;
import com.college.hyperlocal.app.model.entity.ServiceRequest;
import com.college.hyperlocal.app.service.BookingService;
import com.college.hyperlocal.app.service.OwnershipAuthorizationService;
import com.college.hyperlocal.app.service.ProviderProfileService;
import com.college.hyperlocal.app.service.ServiceRequestService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private static final Set<String> ALLOWED_STATUSES =
            Set.of("CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED");

    private final BookingService bookingService;
    private final ServiceRequestService serviceRequestService;
    private final ProviderProfileService providerProfileService;
    private final OwnershipAuthorizationService authorizationService;

    public BookingController(
            BookingService bookingService,
            ServiceRequestService serviceRequestService,
            ProviderProfileService providerProfileService,
            OwnershipAuthorizationService authorizationService) {

        this.bookingService = bookingService;
        this.serviceRequestService = serviceRequestService;
        this.providerProfileService = providerProfileService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<BookingResponse>> getAllBookings(
            Authentication authentication) {

        List<BookingResponse> response =
                bookingService.getAllBookings()
                        .stream()
                        .filter(booking -> authorizationService
                                .canAccessBooking(booking, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<BookingResponse> getBookingById(
            @PathVariable Long id,
            Authentication authentication) {

        var booking = bookingService.findById(id);
        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessBooking(
                        booking.get(), authentication));
        return ResponseEntity.ok(toResponse(booking.get()));
    }

    @GetMapping("/request/{serviceRequestId}")
    public ResponseEntity<BookingResponse> getBookingByRequest(
            @PathVariable Long serviceRequestId,
            Authentication authentication) {

        var booking = bookingService.findByServiceRequestId(serviceRequestId);
        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessBooking(
                        booking.get(), authentication));
        return ResponseEntity.ok(toResponse(booking.get()));
    }

    @GetMapping("/provider/{providerId}")
    public ResponseEntity<List<BookingResponse>> getBookingsByProvider(
            @PathVariable Long providerId,
            Authentication authentication) {

        authorizationService.require(
                authorizationService.isProviderOwner(
                        providerId, authentication));

        List<BookingResponse> response =
                bookingService.findByProviderId(providerId)
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<BookingResponse>> getBookingsByStatus(
            @PathVariable String status,
            Authentication authentication) {

        List<BookingResponse> response =
                bookingService.findByStatus(status)
                        .stream()
                        .filter(booking -> authorizationService
                                .canAccessBooking(booking, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @Transactional
    @PostMapping("/request/{serviceRequestId}/provider/{providerId}")
    public ResponseEntity<BookingResponse> createBooking(
            @PathVariable Long serviceRequestId,
            @PathVariable Long providerId,
            Authentication authentication) {

        var serviceRequest =
                serviceRequestService.findById(serviceRequestId);

        var provider =
                providerProfileService.findById(providerId);

        if (serviceRequest.isEmpty() || provider.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        ServiceRequest request = serviceRequest.get();
        ProviderProfile providerProfile = provider.get();
        authorizationService.require(
                authorizationService.canCreateBooking(
                        request, providerProfile, authentication));

        if (bookingService.existsByServiceRequestId(serviceRequestId)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        if (!Boolean.TRUE.equals(providerProfile.getAvailable())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        Booking booking = new Booking(
                request,
                providerProfile,
                "CONFIRMED"
        );

        Booking savedBooking =
                bookingService.saveBooking(booking);

        request.setStatus("CONFIRMED");
        serviceRequestService.saveRequest(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(toResponse(savedBooking));
    }

    @Transactional
    @PutMapping("/{id}/status")
    public ResponseEntity<BookingResponse> updateBookingStatus(
            @PathVariable Long id,
            @RequestParam String status,
            Authentication authentication) {

        String normalizedStatus = status == null
                ? ""
                : status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(normalizedStatus)) {
            throw new IllegalArgumentException(
                    "Status must be one of: CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED");
        }

        return bookingService.findById(id)
                .map(booking -> {
                    authorizationService.require(
                            authorizationService.canUpdateBookingStatus(
                                    booking, authentication));

                    booking.setStatus(normalizedStatus);

                    Booking updatedBooking =
                            bookingService.saveBooking(booking);

                    ServiceRequest serviceRequest = booking.getServiceRequest();
                    if (serviceRequest != null) {
                        serviceRequest.setStatus(normalizedStatus);
                        serviceRequestService.saveRequest(serviceRequest);
                    }

                    return ResponseEntity.ok(
                            toResponse(updatedBooking));
                })
                .orElseGet(() ->
                        ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteBooking(
            @PathVariable Long id,
            Authentication authentication) {

        var booking = bookingService.findById(id);
        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.isAdmin(authentication));

        bookingService.deleteBooking(id);

        return ResponseEntity.noContent().build();
    }

    private BookingResponse toResponse(Booking booking) {

        return new BookingResponse(
                booking.getId(),
                booking.getServiceRequest().getId(),
                booking.getProvider().getId(),
                booking.getProvider().getUser().getName(),
                booking.getProvider().getLocation(),
                booking.getStatus(),
                booking.getCreatedAt()
        );
    }
}