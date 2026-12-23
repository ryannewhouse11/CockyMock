package com.cockymock.access;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.WebUtils;

public class SessionFilter extends OncePerRequestFilter {
    private final Access access;

    public SessionFilter(Access access) { this.access = access; }

    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        var cookie = WebUtils.getCookie(request, Access.COOKIE);
        if (cookie != null && request.getRequestURI().startsWith("/api/v1/")) {
            var user = access.session(cookie.getValue());
            if (user != null) SecurityContextHolder.getContext().setAuthentication(
                    UsernamePasswordAuthenticationToken.authenticated(user, null, List.of()));
        }
        chain.doFilter(request, response);
    }
}
