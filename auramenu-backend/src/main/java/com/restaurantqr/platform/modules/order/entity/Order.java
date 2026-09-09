package com.restaurantqr.platform.modules.order.entity;

import com.restaurantqr.platform.common.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "orders",
    indexes = {
        @Index(name = "idx_orders_phone_restaurant", columnList = "guest_phone, restaurant_id"),
        @Index(name = "idx_orders_restaurant_status", columnList = "restaurant_id, status"),
        @Index(name = "idx_orders_placed_at",         columnList = "placed_at")
    }
)
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Order extends BaseEntity {

    @Column(name = "restaurant_id", nullable = false)
    private Long restaurantId;

    @Column(name = "guest_phone", nullable = false, length = 20)
    private String guestPhone;

    @Column(name = "table_number", nullable = false, length = 20)
    private String tableNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private OrderStatus status = OrderStatus.PENDING;

    @Column(name = "total_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "placed_at", nullable = false)
    @Builder.Default
    private LocalDateTime placedAt = LocalDateTime.now();

    // Stored as JSON string: [{"name":"Truffle Fries","qty":2,"price":12.50}]
    @Column(name = "items", columnDefinition = "JSON", nullable = false)
    private String items;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    public enum OrderStatus {
        PENDING, PREPARING, DONE, CANCELLED
    }
}
