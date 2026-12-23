package com.college.hyperlocal.app.service;

import com.college.hyperlocal.app.model.entity.Booking;
import com.college.hyperlocal.app.model.entity.Payment;
import com.college.hyperlocal.app.model.entity.ProviderProfile;
import com.college.hyperlocal.app.model.entity.Review;
import com.college.hyperlocal.app.model.entity.ServiceCategory;
import com.college.hyperlocal.app.model.entity.ServiceRequest;
import com.college.hyperlocal.app.model.entity.User;
import com.college.hyperlocal.app.exception.GlobalExceptionHandler;
import com.college.hyperlocal.app.repository.BookingRepository;
import com.college.hyperlocal.app.repository.ProviderProfileRepository;
import com.college.hyperlocal.app.repository.ProviderServiceRepository;
import com.college.hyperlocal.app.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OwnershipAuthorizationServiceTest {

    private UserRepository userRepository;
    private ProviderProfileRepository providerProfileRepository;
    private ProviderServiceRepository providerServiceRepository;
    private BookingRepository bookingRepository;
    private OwnershipAuthorizationService authorizationService;
    private Authentication providerA;
    private Authentication providerB;
    private Authentication customerA;
    private Authentication customerB;
    private Authentication admin;
    private ServiceRequest requestA;
    private Booking bookingA;
    private ProviderProfile profileA;
    private ProviderProfile profileB;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        providerProfileRepository = mock(ProviderProfileRepository.class);
        providerServiceRepository = mock(ProviderServiceRepository.class);
        bookingRepository = mock(BookingRepository.class);

        authorizationService = new OwnershipAuthorizationService(
                userRepository,
                providerProfileRepository,
                providerServiceRepository,
                bookingRepository);

        providerA = authentication("provider-a@example.test", "PROVIDER");
        providerB = authentication("provider-b@example.test", "PROVIDER");
        customerA = authentication("customer-a@example.test", "CUSTOMER");
        customerB = authentication("customer-b@example.test", "CUSTOMER");
        admin = authentication("admin@example.test", "ADMIN");

        User providerUserA = user(1L, "provider-a@example.test", "PROVIDER");
        User providerUserB = user(2L, "provider-b@example.test", "PROVIDER");
        User customerUserA = user(3L, "customer-a@example.test", "CUSTOMER");
        User customerUserB = user(4L, "customer-b@example.test", "CUSTOMER");
        User adminUser = user(5L, "admin@example.test", "ADMIN");
        when(userRepository.findByEmail(providerUserA.getEmail()))
                .thenReturn(Optional.of(providerUserA));
        when(userRepository.findByEmail(providerUserB.getEmail()))
                .thenReturn(Optional.of(providerUserB));
        when(userRepository.findByEmail(customerUserA.getEmail()))
                .thenReturn(Optional.of(customerUserA));
        when(userRepository.findByEmail(customerUserB.getEmail()))
                .thenReturn(Optional.of(customerUserB));
        when(userRepository.findByEmail(adminUser.getEmail()))
                .thenReturn(Optional.of(adminUser));

        profileA = new ProviderProfile();
        profileA.setId(10L);
        profileA.setUser(providerUserA);
        profileB = new ProviderProfile();
        profileB.setId(20L);
        profileB.setUser(providerUserB);
        when(providerProfileRepository.findById(10L))
                .thenReturn(Optional.of(profileA));
        when(providerProfileRepository.findById(20L))
                .thenReturn(Optional.of(profileB));
        when(providerProfileRepository.findByUserId(1L))
                .thenReturn(Optional.of(profileA));
        when(providerProfileRepository.findByUserId(2L))
                .thenReturn(Optional.of(profileB));

        ServiceCategory category = new ServiceCategory();
        category.setId(30L);
        requestA = new ServiceRequest(
                customerUserA, category, "Repair", "Test location", "PENDING");
        requestA.setId(40L);
        bookingA = new Booking(requestA, profileA, "COMPLETED");
        bookingA.setId(50L);
    }

    @Test
    void providerCanManageOwnProfileButNotAnotherProvidersProfile() {
        assertTrue(authorizationService.isProviderOwner(10L, providerA));
        assertFalse(authorizationService.isProviderOwner(20L, providerA));
    }

    @Test
    void customersCanAccessOnlyTheirOwnRequests() {
        assertTrue(authorizationService.canAccessRequest(requestA, customerA));
        assertFalse(authorizationService.canAccessRequest(requestA, customerB));
    }

    @Test
    void bookingAccessFollowsCustomerAndAssignedProviderRelationships() {
        assertTrue(authorizationService.canAccessBooking(bookingA, customerA));
        assertTrue(authorizationService.canAccessBooking(bookingA, providerA));
        assertFalse(authorizationService.canAccessBooking(bookingA, customerB));
        assertFalse(authorizationService.canAccessBooking(bookingA, providerB));
    }

    @Test
    void paymentAccessFollowsItsBookingParties() {
        Payment payment = new Payment(bookingA, 75.0, "CASH", "COMPLETED");
        assertTrue(authorizationService.canAccessPayment(payment, customerA));
        assertTrue(authorizationService.canAccessPayment(payment, providerA));
        assertFalse(authorizationService.canAccessPayment(payment, customerB));
        assertFalse(authorizationService.canAccessPayment(payment, providerB));
        assertTrue(authorizationService.canManagePayment(payment, customerA));
        assertFalse(authorizationService.canManagePayment(payment, providerA));
        assertFalse(authorizationService.canManagePayment(payment, customerB));
    }

    @Test
    void providerCanRejectOnlyOpenRequestsInAnOfferedCategory() {
        when(bookingRepository.findByServiceRequestId(40L))
                .thenReturn(Optional.empty());
        when(providerServiceRepository.existsByProviderIdAndCategoryId(10L, 30L))
                .thenReturn(true);
        when(providerServiceRepository.existsByProviderIdAndCategoryId(20L, 30L))
                .thenReturn(false);

        assertTrue(authorizationService.canUpdateRequestStatus(
                requestA, "REJECTED", providerA));
        assertFalse(authorizationService.canUpdateRequestStatus(
                requestA, "CONFIRMED", providerA));
        assertFalse(authorizationService.canUpdateRequestStatus(
                requestA, "REJECTED", providerB));
        assertFalse(authorizationService.canUpdateRequestStatus(
                requestA, "REJECTED", customerA));
    }

    @Test
    void reviewCreationRequiresTheCustomersCompletedAssignedBooking() {
        assertTrue(authorizationService.canCreateReview(
                bookingA, 3L, 10L, customerA));
        assertFalse(authorizationService.canCreateReview(
                bookingA, 4L, 10L, customerA));
        assertFalse(authorizationService.canCreateReview(
                bookingA, 3L, 20L, customerA));

        bookingA.setStatus("CONFIRMED");
        assertFalse(authorizationService.canCreateReview(
                bookingA, 3L, 10L, customerA));
    }

    @Test
    void onlyTheCustomerOrAdminCanManageAReview() {
        Review review = new Review(bookingA, requestA.getCustomer(),
                profileA, 5, "Good");
        assertTrue(authorizationService.canManageReview(review, customerA));
        assertFalse(authorizationService.canManageReview(review, customerB));
        assertFalse(authorizationService.canManageReview(review, providerA));
        assertTrue(authorizationService.canManageReview(review, admin));
    }

    @Test
    void accessDeniedErrorsReturnForbiddenWithoutExposingDetails() {
        var response = new GlobalExceptionHandler()
                .handleAccessDeniedException(
                        new AccessDeniedException("private internal detail"));

        assertEquals(403, response.getStatusCode().value());
        assertEquals(
                "You are not authorized to access this resource",
                response.getBody().getMessage());
    }

    private static Authentication authentication(String email, String role) {
        return new UsernamePasswordAuthenticationToken(
                email,
                "not-a-secret",
                List.of(new SimpleGrantedAuthority("ROLE_" + role)));
    }

    private static User user(Long id, String email, String role) {
        User user = new User("Synthetic", email, "not-a-secret", role);
        user.setId(id);
        return user;
    }
}
