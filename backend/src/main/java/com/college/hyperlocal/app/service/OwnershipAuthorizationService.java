package com.college.hyperlocal.app.service;

import com.college.hyperlocal.app.model.entity.Booking;
import com.college.hyperlocal.app.model.entity.Payment;
import com.college.hyperlocal.app.model.entity.ProviderProfile;
import com.college.hyperlocal.app.model.entity.Review;
import com.college.hyperlocal.app.model.entity.ServiceRequest;
import com.college.hyperlocal.app.repository.BookingRepository;
import com.college.hyperlocal.app.repository.ProviderProfileRepository;
import com.college.hyperlocal.app.repository.ProviderServiceRepository;
import com.college.hyperlocal.app.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

@Service
public class OwnershipAuthorizationService {

    private final UserRepository userRepository;
    private final ProviderProfileRepository providerProfileRepository;
    private final ProviderServiceRepository providerServiceRepository;
    private final BookingRepository bookingRepository;

    public OwnershipAuthorizationService(
            UserRepository userRepository,
            ProviderProfileRepository providerProfileRepository,
            ProviderServiceRepository providerServiceRepository,
            BookingRepository bookingRepository) {
        this.userRepository = userRepository;
        this.providerProfileRepository = providerProfileRepository;
        this.providerServiceRepository = providerServiceRepository;
        this.bookingRepository = bookingRepository;
    }

    public boolean isAdmin(Authentication authentication) {
        return hasRole(authentication, "ADMIN");
    }

    public boolean isCustomerOwner(Long customerId, Authentication authentication) {
        return isAdmin(authentication) ||
                hasRole(authentication, "CUSTOMER") &&
                        currentUserId(authentication).equals(customerId);
    }

    public boolean isProviderOwner(Long providerId, Authentication authentication) {
        if (isAdmin(authentication)) {
            return true;
        }

        if (!hasRole(authentication, "PROVIDER")) {
            return false;
        }

        Long userId = currentUserId(authentication);
        return providerProfileRepository.findById(providerId)
                .map(profile -> profile.getUser().getId().equals(userId))
                .orElse(false);
    }

    public boolean isUserOwner(Long userId, Authentication authentication) {
        return isAdmin(authentication) ||
                currentUserId(authentication).equals(userId);
    }

    public boolean isProviderUserOwner(Long userId, Authentication authentication) {
        return isAdmin(authentication) ||
                hasRole(authentication, "PROVIDER") &&
                        currentUserId(authentication).equals(userId);
    }

    public boolean mayViewProviderContact(
            ProviderProfile profile,
            Authentication authentication) {
        return isAdmin(authentication) ||
                hasRole(authentication, "PROVIDER") &&
                        authentication.getName().equalsIgnoreCase(
                                profile.getUser().getEmail());
    }

    public boolean canAccessBooking(Booking booking, Authentication authentication) {
        return isAdmin(authentication) ||
                isCustomerOwner(
                        booking.getServiceRequest().getCustomer().getId(),
                        authentication) ||
                isProviderOwner(booking.getProvider().getId(), authentication);
    }

    public boolean canAccessRequest(
            ServiceRequest request,
            Authentication authentication) {
        if (isAdmin(authentication) ||
                isCustomerOwner(request.getCustomer().getId(), authentication)) {
            return true;
        }

        var booking = bookingRepository.findByServiceRequestId(request.getId());
        if (booking.isPresent()) {
            return isProviderOwner(
                    booking.get().getProvider().getId(), authentication);
        }

        return isOpenProviderLead(request, authentication);
    }

    public boolean canAccessPayment(
            Payment payment,
            Authentication authentication) {
        return canAccessBooking(payment.getBooking(), authentication);
    }

    public boolean canManagePayment(
            Payment payment,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isCustomerOwner(
                        payment.getBooking().getServiceRequest().getCustomer().getId(),
                        authentication);
    }

    public boolean canAccessReview(
            Review review,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isCustomerOwner(review.getCustomer().getId(), authentication) ||
                isProviderOwner(review.getProvider().getId(), authentication);
    }

    public boolean canManageReview(
            Review review,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isCustomerOwner(review.getCustomer().getId(), authentication);
    }

    public boolean canCreateReview(
            Booking booking,
            Long requestedCustomerId,
            Long requestedProviderId,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isCustomerOwner(requestedCustomerId, authentication) &&
                        booking.getServiceRequest().getCustomer().getId()
                                .equals(requestedCustomerId) &&
                        booking.getProvider().getId().equals(requestedProviderId) &&
                        "COMPLETED".equalsIgnoreCase(booking.getStatus());
    }

    public boolean canDeleteRequest(
            ServiceRequest request,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isCustomerOwner(request.getCustomer().getId(), authentication) &&
                        "PENDING".equalsIgnoreCase(request.getStatus()) &&
                        bookingRepository.findByServiceRequestId(request.getId()).isEmpty();
    }

    public boolean canUpdateRequestStatus(
            ServiceRequest request,
            String requestedStatus,
            Authentication authentication) {
        if (isAdmin(authentication)) {
            return true;
        }

        var booking = bookingRepository.findByServiceRequestId(request.getId());
        if (booking.isPresent()) {
            return isProviderOwner(
                    booking.get().getProvider().getId(), authentication);
        }

        return "PENDING".equalsIgnoreCase(request.getStatus()) &&
                "REJECTED".equalsIgnoreCase(requestedStatus) &&
                isProviderLeadForCategory(
                        request.getCategory().getId(), authentication);
    }

    public boolean canCreateBooking(
            ServiceRequest request,
            ProviderProfile provider,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isProviderOwner(provider.getId(), authentication) &&
                        "PENDING".equalsIgnoreCase(request.getStatus()) &&
                        bookingRepository.findByServiceRequestId(request.getId()).isEmpty() &&
                        providerServiceRepository.existsByProviderIdAndCategoryId(
                                provider.getId(), request.getCategory().getId());
    }

    public boolean canUpdateBookingStatus(
            Booking booking,
            Authentication authentication) {
        return isAdmin(authentication) ||
                isProviderOwner(booking.getProvider().getId(), authentication);
    }

    public boolean canAccessCustomerOwnedResources(
            Long customerId,
            Authentication authentication) {
        return isCustomerOwner(customerId, authentication);
    }

    public boolean canAccessProviderByUserId(
            Long userId,
            Authentication authentication) {
        return isUserOwner(userId, authentication);
    }

    public boolean isProviderLeadForCategory(
            Long categoryId,
            Authentication authentication) {
        if (!hasRole(authentication, "PROVIDER")) {
            return false;
        }

        Long userId = currentUserId(authentication);
        return providerProfileRepository.findByUserId(userId)
                .map(profile -> providerServiceRepository
                        .existsByProviderIdAndCategoryId(
                                profile.getId(), categoryId))
                .orElse(false);
    }

    public void require(boolean allowed) {
        if (!allowed) {
            throw new AccessDeniedException("You are not authorized to access this resource");
        }
    }

    private boolean isOpenProviderLead(
            ServiceRequest request,
            Authentication authentication) {
        return "PROVIDER".equals(role(authentication)) &&
                "PENDING".equalsIgnoreCase(request.getStatus()) &&
                providerProfileRepository.findByUserId(currentUserId(authentication))
                        .map(profile -> providerServiceRepository
                                .existsByProviderIdAndCategoryId(
                                        profile.getId(),
                                        request.getCategory().getId()))
                        .orElse(false);
    }

    private Long currentUserId(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return -1L;
        }

        return userRepository.findByEmail(authentication.getName())
                .map(user -> user.getId())
                .orElse(-1L);
    }

    private boolean hasRole(Authentication authentication, String expectedRole) {
        return authentication != null &&
                authentication.getAuthorities().stream()
                        .anyMatch(authority -> authority.getAuthority()
                                .equals("ROLE_" + expectedRole));
    }

    private String role(Authentication authentication) {
        if (authentication == null) {
            return "";
        }

        return authentication.getAuthorities().stream()
                .map(authority -> authority.getAuthority())
                .filter(authority -> authority.startsWith("ROLE_"))
                .map(authority -> authority.substring("ROLE_".length()))
                .findFirst()
                .orElse("");
    }
}
