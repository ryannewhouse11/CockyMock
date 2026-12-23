package com.cockymock;

import com.cockymock.access.Access;
import com.cockymock.access.SessionFilter;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
    @Bean
    SecurityFilterChain security(HttpSecurity http, Environment env, ObjectProvider<Access> access) throws Exception {
        boolean demo = env.matchesProfiles("demo");
        boolean hosted = env.matchesProfiles("hosted");
        if (hosted) {
            http.headers(h -> h.contentSecurityPolicy(c -> c.policyDirectives(
                    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")));
            var csrf = new CookieCsrfTokenRepository();
            csrf.setCookieName("__Host-cm-csrf");
            csrf.setCookieCustomizer(c -> c.secure(true).httpOnly(true).path("/").sameSite("Strict"));
            http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .csrf(s -> s.csrfTokenRepository(csrf))
                .addFilterBefore(new SessionFilter(access.getObject()), AnonymousAuthenticationFilter.class);
        }
        if (demo) {
            // This route only mutates the disposable in-memory exercise.
            http.csrf(csrf -> csrf.ignoringRequestMatchers("/api/members/**"));
        }
        http.authorizeHttpRequests(auth -> {
            auth.requestMatchers(HttpMethod.GET, "/", "/api/health", "/api/v1/health").permitAll();
            auth.dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ERROR).permitAll();
            if (hosted) {
                auth.requestMatchers(HttpMethod.GET, "/index.html", "/assets/**", "/calendar/*", "/api/v1/auth/csrf").permitAll();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/request", "/api/v1/auth/redeem").permitAll();
                auth.requestMatchers("/api/v1/auth/me", "/api/v1/auth/logout", "/api/v1/auth/profile",
                        "/api/v1/workspace/**").authenticated();
            }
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
