package com.restaurantqr.platform.modules.order.dto;

import com.restaurantqr.platform.modules.order.entity.Order;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public class OrderResponse {

    public Long          id;
    public String        guestPhone;
    public String        tableNumber;
    public String        status;
    public BigDecimal    totalAmount;
    public LocalDateTime placedAt;
    public String        items;
    public String        notes;
    public Long          restaurantId;

    public static OrderResponse from(Order o) {
        OrderResponse r = new OrderResponse();
        r.id           = o.getId();
        r.guestPhone   = o.getGuestPhone();
        r.tableNumber  = o.getTableNumber();
        r.status       = o.getStatus().name().toLowerCase(); // lowercase for frontend
        r.totalAmount  = o.getTotalAmount();
        r.placedAt     = o.getPlacedAt();
        r.items        = o.getItems();
        r.notes        = o.getNotes();
        r.restaurantId = o.getRestaurantId();
        return r;
    }
}
