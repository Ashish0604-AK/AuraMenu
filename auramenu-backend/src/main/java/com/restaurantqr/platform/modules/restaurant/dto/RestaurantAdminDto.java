package com.restaurantqr.platform.modules.restaurant.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RestaurantAdminDto {

    private Long id;
    private String name;
    private String slug;
    private String address;
    private String city;
    private String country;
    private String phone;
    private String logoUrl;
    private String gstin;
    private String status;
    private String subscriptionPlan;
    private String createdAt;
    private int totalItems;

    private String ownerName;
    private String ownerEmail;
    private String ownerPhone;
}