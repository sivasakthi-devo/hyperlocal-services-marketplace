package com.college.hyperlocal.app.controller;

import com.college.hyperlocal.app.dto.ApiResponse;
import com.college.hyperlocal.app.dto.UserResponse;
import com.college.hyperlocal.app.service.OwnershipAuthorizationService;
import com.college.hyperlocal.app.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final OwnershipAuthorizationService authorizationService;

    public UserController(
            UserService userService,
            OwnershipAuthorizationService authorizationService) {
        this.userService = userService;
        this.authorizationService = authorizationService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<UserResponse>>> getAllUsers(
            Authentication authentication) {

        authorizationService.require(authorizationService.isAdmin(authentication));

        List<UserResponse> users = userService.findAll()
                .stream()
                .map(user -> new UserResponse(
                        user.getId(),
                        user.getName(),
                        user.getEmail(),
                        user.getRole()))
                .toList();

        return ResponseEntity.ok(
                new ApiResponse<>(true, users, "Users retrieved successfully")
        );
    }

    @GetMapping("/role/{role}")
    public ResponseEntity<ApiResponse<List<UserResponse>>> getUsersByRole(
            @PathVariable String role,
            Authentication authentication) {

        authorizationService.require(authorizationService.isAdmin(authentication));

        List<UserResponse> users = userService.findByRole(role.toUpperCase())
                .stream()
                .map(user -> new UserResponse(
                        user.getId(),
                        user.getName(),
                        user.getEmail(),
                        user.getRole()))
                .toList();

        return ResponseEntity.ok(
                new ApiResponse<>(true, users, "Users retrieved successfully")
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<UserResponse>> getUserById(
            @PathVariable Long id,
            Authentication authentication) {

        authorizationService.require(authorizationService.isUserOwner(id, authentication));

        return userService.findById(id)
                .map(user -> ResponseEntity.ok(
                        new ApiResponse<>(
                                true,
                                new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole()),
                                "User retrieved successfully"
                        )
                ))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteUser(
            @PathVariable Long id,
            Authentication authentication) {

        authorizationService.require(authorizationService.isAdmin(authentication));

        if (!userService.findById(id).isPresent()) {
            return ResponseEntity.notFound().build();
        }

        userService.deleteById(id);
        return ResponseEntity.ok(
                new ApiResponse<>(true, null, "User deleted successfully")
        );
    }
}
