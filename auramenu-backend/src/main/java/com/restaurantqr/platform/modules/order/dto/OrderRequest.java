package com.restaurantqr.platform.modules.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;

public class OrderRequest {

    @NotBlank
    public String guestPhone;

    @NotBlank
    public String restaurantSlug;

    @NotBlank
    public String tableNumber;

    @NotNull
    public List<OrderItemDto> items;

    @NotNull
    public BigDecimal totalAmount;

    public String notes;

    public static class OrderItemDto {
        public String name;
        public int    qty;
        public double price;
        public String note;
    }
}
