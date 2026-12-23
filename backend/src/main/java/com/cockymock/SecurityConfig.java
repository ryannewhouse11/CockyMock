package com.cockymock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
    @Bean
    SecurityFilterChain security(HttpSecurity http, Environment env) throws Exception {
        boolean demo = env.matchesProfiles("demo");
        if (demo) {
            // This route only mutates the disposable in-memory exercise.
            http.csrf(csrf -> csrf.ignoringRequestMatchers("/api/members/**"));
        }
        http.authorizeHttpRequests(auth -> {
            auth.requestMatchers(HttpMethod.GET, "/", "/api/health", "/api/v1/health").permitAll();
            auth.dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll();
            if (demo) {
                auth.requestMatchers("/api/members/**").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/teams/*/members",
                        "/api/v1/teams/*/members/*", "/api/v1/users/*/teams").permitAll();
            }
            auth.anyRequest().denyAll();
        });
        return http.build();
    }
}
