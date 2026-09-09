package com.restaurantqr.platform.modules.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Data Transfer Object for user registration.
 * Used for public self-registration endpoint.
 * Does NOT include role or tenant fields to prevent privilege escalation.
 * Role is server-controlled (always STAFF for public registration).
 */
public class UserRegistrationDto {

    @NotBlank
    @Size(min = 2, max = 100)
    public String name;

    @NotBlank
    @Email
    public String email;

    @NotBlank
    @Size(min = 8, max = 64)
    public String password;

    public String phone;

    // ── Restaurant fields (filled only when registering as owner) ──
    public String restaurantName;
    public String restaurantPhone;
    public String address;
    public String city;
    public String country;
    public String subscriptionPlan; // "BASIC", "PROFESSIONAL", "ENTERPRISE"
    public String restaurantSlug;
    public String logoUrl;

    // ── Existing Getters/Setters ───────────────────────────────────
    // public String getName() { return name; }
    // public void setName(String name) { this.name = name; }

    // public String getEmail() { return email; }
    // public void setEmail(String email) { this.email = email; }

    // public String getPassword() { return password; }
    // public void setPassword(String password) { this.password = password; }

    // public String getPhone() { return phone; }
    // public void setPhone(String phone) { this.phone = phone; }

    // // ── New Getters/Setters ────────────────────────────────────────
    // public String getRestaurantName() { return restaurantName; }
    // public void setRestaurantName(String restaurantName) { this.restaurantName = restaurantName; }

    // public String getRestaurantPhone() { return restaurantPhone; }
    // public void setRestaurantPhone(String restaurantPhone) { this.restaurantPhone = restaurantPhone; }

    // public String getAddress() { return address; }
    // public void setAddress(String address) { this.address = address; }

    // public String getCity() { return city; }
    // public void setCity(String city) { this.city = city; }

    // public String getCountry() { return country; }
    // public void setCountry(String country) { this.country = country; }

    // public String getSubscriptionPlan() { return subscriptionPlan; }
    // public void setSubscriptionPlan(String subscriptionPlan) { this.subscriptionPlan = subscriptionPlan; }

    // public String getRestaurantSlug() { return restaurantSlug; }
    // public void setRestaurantSlug(String restaurantSlug) { this.restaurantSlug = restaurantSlug; }

    // public String getLogoUrl() { return logoUrl; }
    // public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }

}