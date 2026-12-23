package com.college.hyperlocal.app.controller;

import com.college.hyperlocal.app.dto.ServiceRequestResponse;
import com.college.hyperlocal.app.model.entity.ServiceCategory;
import com.college.hyperlocal.app.model.entity.ServiceRequest;
import com.college.hyperlocal.app.model.entity.User;
import com.college.hyperlocal.app.service.ServiceCategoryService;
import com.college.hyperlocal.app.service.ServiceRequestService;
import com.college.hyperlocal.app.service.UserService;
import com.college.hyperlocal.app.service.OwnershipAuthorizationService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/service-requests")
public class ServiceRequestController {

    private final ServiceRequestService serviceRequestService;
    private final UserService userService;
    private final ServiceCategoryService serviceCategoryService;
    private final OwnershipAuthorizationService authorizationService;

    public ServiceRequestController(
            ServiceRequestService serviceRequestService,
            UserService userService,
            ServiceCategoryService serviceCategoryService,
            OwnershipAuthorizationService authorizationService) {

        this.serviceRequestService = serviceRequestService;
        this.userService = userService;
        this.serviceCategoryService = serviceCategoryService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<ServiceRequestResponse>> getAllRequests(
            Authentication authentication) {

        List<ServiceRequestResponse> response =
                serviceRequestService.getAllRequests()
                        .stream()
                        .filter(request -> authorizationService
                                .canAccessRequest(request, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ServiceRequestResponse> getRequestById(
            @PathVariable Long id,
            Authentication authentication) {

        var request = serviceRequestService.findById(id);
        if (request.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canAccessRequest(
                        request.get(), authentication));
        return ResponseEntity.ok(toResponse(request.get()));
    }

    @GetMapping("/customer/{customerId}")
    public ResponseEntity<List<ServiceRequestResponse>> getRequestsByCustomer(
            @PathVariable Long customerId,
            Authentication authentication) {

        authorizationService.require(
                authorizationService.canAccessCustomerOwnedResources(
                        customerId, authentication));

        List<ServiceRequestResponse> response =
                serviceRequestService.findByCustomerId(customerId)
                        .stream()
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/category/{categoryId}")
    public ResponseEntity<List<ServiceRequestResponse>> getRequestsByCategory(
            @PathVariable Long categoryId,
            Authentication authentication) {

        List<ServiceRequestResponse> response =
                serviceRequestService.findByCategoryId(categoryId)
                        .stream()
                        .filter(request -> authorizationService
                                .canAccessRequest(request, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<ServiceRequestResponse>> getRequestsByStatus(
            @PathVariable String status,
            Authentication authentication) {

        List<ServiceRequestResponse> response =
                serviceRequestService.findByStatus(status)
                        .stream()
                        .filter(request -> authorizationService
                                .canAccessRequest(request, authentication))
                        .map(this::toResponse)
                        .toList();

        return ResponseEntity.ok(response);
    }

    @PostMapping("/customer/{customerId}/category/{categoryId}")
    public ResponseEntity<ServiceRequestResponse> createRequest(
            @PathVariable Long customerId,
            @PathVariable Long categoryId,
            @RequestBody ServiceRequest request,
            Authentication authentication) {

        authorizationService.require(
                authorizationService.isCustomerOwner(
                        customerId, authentication));

        var customer = userService.findById(customerId);
        var category = serviceCategoryService.findById(categoryId);

        if (customer.isEmpty() || category.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        User customerUser = customer.get();
        ServiceCategory serviceCategory = category.get();

        request.setCustomer(customerUser);
        request.setCategory(serviceCategory);
        request.setStatus("PENDING");

        ServiceRequest savedRequest =
                serviceRequestService.saveRequest(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(toResponse(savedRequest));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<ServiceRequestResponse> updateStatus(
            @PathVariable Long id,
            @RequestParam String status,
            Authentication authentication) {

        return serviceRequestService.findById(id)
                .map(existingRequest -> {
                    authorizationService.require(
                            authorizationService.canUpdateRequestStatus(
                                    existingRequest, status, authentication));

                    existingRequest.setStatus(status);

                    ServiceRequest updatedRequest =
                            serviceRequestService.saveRequest(
                                    existingRequest);

                    return ResponseEntity.ok(
                            toResponse(updatedRequest));
                })
                .orElseGet(() ->
                        ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRequest(
            @PathVariable Long id,
            Authentication authentication) {

        var request = serviceRequestService.findById(id);
        if (request.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.canDeleteRequest(
                        request.get(), authentication));

        serviceRequestService.deleteRequest(id);

        return ResponseEntity.noContent().build();
    }

    private ServiceRequestResponse toResponse(
            ServiceRequest request) {

        return new ServiceRequestResponse(
                request.getId(),
                request.getCustomer().getId(),
                request.getCustomer().getName(),
                request.getCategory().getId(),
                request.getCategory().getName(),
                request.getIssueDescription(),
                request.getLocation(),
                request.getStatus(),
                request.getCreatedAt()
        );
    }
}