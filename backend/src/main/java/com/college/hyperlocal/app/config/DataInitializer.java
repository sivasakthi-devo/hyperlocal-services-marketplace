package com.college.hyperlocal.app.config;

import com.college.hyperlocal.app.model.entity.User;
import com.college.hyperlocal.app.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Locale;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    public DataInitializer(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.email:}") String adminEmail,
            @Value("${app.admin.password:}") String adminPassword) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail == null ? "" : adminEmail.trim().toLowerCase(Locale.ROOT);
        this.adminPassword = adminPassword == null ? "" : adminPassword;
    }

    @Override
    public void run(String... args) {
        if (adminEmail.isEmpty() || adminPassword.isBlank()) {
            if (userRepository.findByRole("ADMIN").isEmpty()) {
                log.warn("No ADMIN account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables to seed one.");
            }
            return;
        }

        if (adminPassword.length() < 8) {
            log.warn("ADMIN_PASSWORD must be at least 8 characters. Skipping ADMIN initialization.");
            return;
        }

        if (userRepository.findByEmail(adminEmail).isEmpty()) {
            User admin = new User(
                    "System Admin",
                    adminEmail,
                    passwordEncoder.encode(adminPassword),
                    "ADMIN"
            );
            userRepository.save(admin);
            log.info("Initialized default ADMIN user: {}", adminEmail);
        }
    }
}
