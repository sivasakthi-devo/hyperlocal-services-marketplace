package com.college.hyperlocal.app.controller;

import com.college.hyperlocal.app.dto.ProviderProfileResponse;
import com.college.hyperlocal.app.model.entity.ProviderProfile;
import com.college.hyperlocal.app.service.ProviderProfileService;
import com.college.hyperlocal.app.service.OwnershipAuthorizationService;
import com.college.hyperlocal.app.service.UserService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/providers")
public class ProviderProfileController {

    private final ProviderProfileService providerProfileService;
    private final UserService userService;
    private final OwnershipAuthorizationService authorizationService;

    public ProviderProfileController(
            ProviderProfileService providerProfileService,
            UserService userService,
            OwnershipAuthorizationService authorizationService) {

        this.providerProfileService = providerProfileService;
        this.userService = userService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<List<ProviderProfileResponse>> getAllProviders(
            Authentication authentication) {

        List<ProviderProfileResponse> response =
                providerProfileService.getAllProfiles()
                        .stream()
                        .map(profile -> toResponse(profile,
                                authorizationService.mayViewProviderContact(
                                        profile, authentication)))
                        .toList();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProviderProfileResponse> getProviderById(
            @PathVariable Long id,
            Authentication authentication) {

        return providerProfileService.findById(id)
                .map(profile ->
                        ResponseEntity.ok(toResponse(profile,
                                authorizationService.mayViewProviderContact(
                                        profile, authentication)))
                )
                .orElseGet(() ->
                        ResponseEntity.notFound().build()
                );
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<ProviderProfileResponse> getProviderByUserId(
            @PathVariable Long userId,
            Authentication authentication) {

        authorizationService.require(
                authorizationService.canAccessProviderByUserId(
                        userId, authentication));

        return providerProfileService.findByUserId(userId)
                .map(profile ->
                        ResponseEntity.ok(toResponse(profile, true))
                )
                .orElseGet(() ->
                        ResponseEntity.notFound().build()
                );
    }

    @PostMapping("/user/{userId}")
    public ResponseEntity<ProviderProfileResponse> createProviderProfile(
            @PathVariable Long userId,
            @RequestBody ProviderProfile profile,
            Authentication authentication) {

        authorizationService.require(
                authorizationService.isProviderUserOwner(
                        userId, authentication));

        if (providerProfileService.existsByUserId(userId)) {
            return ResponseEntity
                    .status(HttpStatus.CONFLICT)
                    .build();
        }

        return userService.findById(userId)
                .map(user -> {

                    profile.setUser(user);

                    ProviderProfile savedProfile =
                            providerProfileService.saveProfile(profile);

                    return ResponseEntity
                            .status(HttpStatus.CREATED)
                            .body(toResponse(savedProfile, true));
                })
                .orElseGet(() ->
                        ResponseEntity.notFound().build()
                );
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProviderProfileResponse> updateProviderProfile(
            @PathVariable Long id,
            @RequestBody ProviderProfile profile,
            Authentication authentication) {

        return providerProfileService.findById(id)
                .map(existingProfile -> {
                    authorizationService.require(
                            authorizationService.isProviderOwner(
                                    id, authentication));

                    existingProfile.setPhone(profile.getPhone());
                    existingProfile.setBio(profile.getBio());
                    existingProfile.setLocation(profile.getLocation());
                    existingProfile.setAvailable(profile.getAvailable());

                    ProviderProfile updatedProfile =
                            providerProfileService.saveProfile(existingProfile);

                    return ResponseEntity.ok(
                            toResponse(updatedProfile, true)
                    );
                })
                .orElseGet(() ->
                        ResponseEntity.notFound().build()
                );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProviderProfile(
            @PathVariable Long id,
            Authentication authentication) {

        var profile = providerProfileService.findById(id);
        if (profile.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        authorizationService.require(
                authorizationService.isProviderOwner(id, authentication));

        providerProfileService.deleteProfile(id);

        return ResponseEntity.noContent().build();
    }

    private ProviderProfileResponse toResponse(
            ProviderProfile profile,
            boolean mayViewContact) {

        return new ProviderProfileResponse(
                profile.getId(),
                profile.getUser().getId(),
                profile.getUser().getName(),
                mayViewContact ? profile.getUser().getEmail() : null,
                mayViewContact ? profile.getPhone() : null,
                profile.getBio(),
                profile.getLocation(),
                profile.getAvailable(),
                profile.getRating()
        );
    }
}