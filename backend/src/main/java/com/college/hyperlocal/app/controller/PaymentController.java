package com.college.hyperlocal.app.controller;

import com.college.hyperlocal.app.dto.PaymentResponse;
import com.college.hyperlocal.app.model.entity.Booking;
import com.college.hyperlocal.app.model.entity.Payment;
import com.college.hyperlocal.app.service.BookingService;
import com.college.hyperlocal.app.service.OwnershipAuthorizationService;
import com.college.hyperlocal.app.service.PaymentService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final BookingService bookingService;
    private final OwnershipAuthorizationService authorizationService;

    public PaymentController(
            PaymentService paymentService,
            BookingService bookingService,
            OwnershipAuthorizationService authorizationService) {

        this.paymentService = paymentService;
        this.bookingService = bookingService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<PaymentResponse>> getAllPayments(
            Authentication authentication) {

        List<PaymentResponse> response =
                paymentService.getAllPayments()
                        .stream()
                        .filter(payment -> authorizationService
                                .canAccessPayment(payment, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<PaymentResponse> getPaymentById(
            @PathVariable Long id,
            Authentication authentication) {

        var payment = paymentService.findById(id);
        if (payment.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessPayment(
                        payment.get(), authentication));
        return ResponseEntity.ok(toResponse(payment.get()));
    }

    @GetMapping("/booking/{bookingId}")
    public ResponseEntity<PaymentResponse> getPaymentByBooking(
            @PathVariable Long bookingId,
            Authentication authentication) {

        var booking = bookingService.findById(bookingId);
        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessBooking(
                        booking.get(), authentication));

        return paymentService.findByBookingId(bookingId)
                .map(payment ->
                        ResponseEntity.ok(toResponse(payment)))
                .orElseGet(() ->
                        ResponseEntity.notFound().build());
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<PaymentResponse>> getPaymentsByStatus(
            @PathVariable String status,
            Authentication authentication) {

        List<PaymentResponse> response =
                paymentService.findByStatus(status)
                        .stream()
                        .filter(payment -> authorizationService
                                .canAccessPayment(payment, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @PostMapping("/booking/{bookingId}")
    public ResponseEntity<PaymentResponse> createPayment(
            @PathVariable Long bookingId,
            @RequestBody Payment request,
            Authentication authentication) {

        var booking = bookingService.findById(bookingId);

        if (booking.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Booking bookingEntity = booking.get();
        authorizationService.require(
                authorizationService.isCustomerOwner(
                        bookingEntity.getServiceRequest().getCustomer().getId(),
                        authentication));

        if (paymentService.existsByBookingId(bookingId)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        String bookingStatus = bookingEntity.getStatus();
        if ("CANCELLED".equalsIgnoreCase(bookingStatus)
                || "REJECTED".equalsIgnoreCase(bookingStatus)) {
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }

        if (request.getAmount() == null
                || !Double.isFinite(request.getAmount())
                || request.getAmount() <= 0) {
            throw new IllegalArgumentException("Payment amount must be greater than zero");
        }

        if (request.getPaymentMethod() == null || request.getPaymentMethod().isBlank()) {
            throw new IllegalArgumentException("Payment method is required");
        }

        Payment payment = new Payment();
        payment.setBooking(bookingEntity);
        payment.setAmount(request.getAmount());
        payment.setPaymentMethod(request.getPaymentMethod().trim().toUpperCase(Locale.ROOT));
        payment.setStatus("COMPLETED");
        payment.setPaidAt(LocalDateTime.now());

        Payment savedPayment =
                paymentService.savePayment(payment);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(toResponse(savedPayment));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<PaymentResponse> updatePaymentStatus(
            @PathVariable Long id,
            @RequestParam String status,
            Authentication authentication) {

        return paymentService.findById(id)
                .map(payment -> {
                    authorizationService.require(
                            authorizationService.canManagePayment(
                                    payment, authentication));

                    payment.setStatus(status);

                    Payment updatedPayment =
                            paymentService.savePayment(payment);

                    return ResponseEntity.ok(
                            toResponse(updatedPayment));
                })
                .orElseGet(() ->
                        ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePayment(
            @PathVariable Long id,
            Authentication authentication) {

        var payment = paymentService.findById(id);
        if (payment.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canManagePayment(
                        payment.get(), authentication));

        paymentService.deletePayment(id);

        return ResponseEntity.noContent().build();
    }

    private PaymentResponse toResponse(Payment payment) {

        return new PaymentResponse(
                payment.getId(),
                payment.getBooking().getId(),
                payment.getAmount(),
                payment.getPaymentMethod(),
                payment.getStatus(),
                payment.getPaidAt()
        );
    }
}